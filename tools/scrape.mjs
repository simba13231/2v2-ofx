#!/usr/bin/env node
// Pulls the shipped artifacts of a browser game so the netcode and asset
// surface can be read offline: HTML, JS bundles, sourcemaps, CSS, JSON.
//
// Usage:  node tools/scrape.mjs [startUrl] [outDir]
// Bounds: MAX_FILES / MAX_BYTES per artifact — a hostile or looping site
// must not fill the disk. Every fetched URL is keyed once (dedupe set).

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const START_URL = process.argv[2] ?? 'https://2v2.io';
const OUT_DIR = path.resolve(process.argv[3] ?? './capture');
const MAX_FILES = 400;
const MAX_BYTES = 25 * 1024 * 1024;
const ALLOWED_HOSTS = new Set([new URL(START_URL).host, 'files.2v2.io']);

const seen = new Set();
const assets = new Map(); // url -> {type, size}
let fetched = 0;

const INTEREST = [
  ['websocket', /\bWebSocket\b/g],
  ['socket.io', /socket\.io/g],
  ['ws-endpoint', /wss?:\/\/[^"'\s)]+/g],
  ['http-endpoint', /https?:\/\/(?:api|cdn|files|game|socket)[^"'\s)]*/g],
  ['auth-token', /(?:token|jwt|auth|session)[A-Za-z]*\s*[:=]\s*["'][^"']{8,}/g],
  ['storage-key', /localStorage\.(?:get|set|remove)Item\(\s*["'][^"']+/g],
  ['wasm', /\.wasm\b/g],
  ['sourcemap', /sourceMappingURL=([^\s*]+)/g],
  ['obfuscation', /\batob\(|\beval\(|Function\(\s*["']/g],
  ['worker', /new\s+Worker\(/g],
];

function keyFor(url) {
  return createHash('sha1').update(url).digest('hex').slice(0, 12);
}

function safeName(url) {
  const u = new URL(url);
  const base = (u.pathname === '/' ? 'index.html' : u.pathname).replace(/[^\w.\-\/]/g, '_');
  return base.replace(/^\/+/, '').replace(/\//g, '_');
}

async function grab(ref, kind) {
  let u;
  try { u = new URL(ref, START_URL); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  if (!ALLOWED_HOSTS.has(u.host)) return null;
  const url = u.href;
  if (seen.has(url) || fetched >= MAX_FILES) return null;
  seen.add(url);

  let res;
  try {
    res = await fetch(u, {
      headers: {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        accept: '*/*',
      },
      redirect: 'follow',
    });
  } catch (err) {
    console.error('[fail]', url, String(err).slice(0, 120));
    return null;
  }
  if (!res.ok) { console.error('[http ' + res.status + ']', url); return null; }

  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > MAX_BYTES) { console.error('[too big]', url, declared); return null; }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) { console.error('[too big]', url, buf.length); return null; }

  const name = keyFor(url) + '__' + safeName(url);
  await writeFile(path.join(OUT_DIR, name), buf);
  fetched++;
  assets.set(url, { file: name, type: kind ?? res.headers.get('content-type') ?? '?', size: buf.length });
  console.log('[ok ' + String(buf.length).padStart(8) + ']', name);

  // sourcemap next to the artifact
  if (/\.m?js(\?|$)/.test(u.pathname)) {
    const text = buf.toString('utf8');
    const m = text.match(/\/\/[#@]\s*sourceMappingURL=(\S+)/);
    if (m) {
      const mapUrl = new URL(m[1], u).href;
      await grab(mapUrl, 'sourcemap');
    }
  }
  return { url: u.href, buf, text: buf.toString('utf8') };
}

function refsFromHtml(html) {
  const out = [];
  const scriptSrc = /<script[^>]+src=["']([^"']+)["']/gi;
  const linkHref = /<link[^>]+href=["']([^"']+\.(?:css|json|js))["']/gi;
  const inline = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  const preload = /<link[^>]+rel=["'](?:preload|modulepreload)["'][^>]+href=["']([^"']+)["']/gi;
  for (const re of [scriptSrc, linkHref, preload]) {
    let m;
    while ((m = re.exec(html)) && out.length < MAX_FILES) out.push(m[1]);
  }
  const inlineBodies = [];
  let m;
  while ((m = inline.exec(html))) inlineBodies.push(m[1]);
  return { refs: out, inlineBodies };
}

// Follows import()/webpack chunk maps and static imports one level deep —
// enough to reach lazy-loaded gameplay code without crawling forever.
function chunkRefs(jsText) {
  const out = [];
  const re = /["']([^"']*?(?:chunk|bundle|main|game|play|net|socket)[^"']*?\.js)["']/gi;
  let m;
  while ((m = re.exec(jsText)) && out.length < 120) out.push(m[1]);
  return out;
}

function scan(url, text, report) {
  for (const [label, re] of INTEREST) {
    re.lastIndex = 0;
    let m;
    let hits = 0;
    while ((m = re.exec(text)) && hits < 12) {
      report.push(`  [${label}] ${url} :: ${m[0].slice(0, 200)}`);
      hits++;
    }
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const report = [];
  const root = await grab(START_URL, 'html');
  if (!root) { console.error('root fetch failed'); process.exit(1); }

  const { refs, inlineBodies } = refsFromHtml(root.text);
  report.push('# inline scripts');
  inlineBodies.forEach((body, i) => scan(START_URL + '#inline' + i, body, report));
  report.push('# referenced assets');
  report.push(...refs.map(r => '  ' + r));

  const jsTexts = [];
  for (const ref of refs) {
    const got = await grab(ref);
    if (got && /\.m?js(\?|$)/.test(got.url)) jsTexts.push(got);
  }

  for (const got of jsTexts) {
    scan(got.url, got.text, report);
    for (const chunk of chunkRefs(got.text)) {
      const c = await grab(new URL(chunk, got.url).href);
      if (c) { jsTexts.push(c); scan(c.url, c.text, report); }
    }
  }

  const manifest = [...assets.entries()].map(([url, meta]) => ({ url, ...meta }));
  await writeFile(path.join(OUT_DIR, 'report.txt'), report.join('\n'), 'utf8');
  await writeFile(path.join(OUT_DIR, 'assets.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log('\n' + manifest.length + ' artifacts ->', OUT_DIR);
  console.log('report:', path.join(OUT_DIR, 'report.txt'));
}

main().catch(err => { console.error(err); process.exit(1); });
