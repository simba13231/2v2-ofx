#!/usr/bin/env node
// Pulls a Unity WebGL build and unpacks it: the hashed loader/framework/wasm/data
// names are re-read from the captured index.html every run, so a build update
// never silently leaves stale artifacts behind.
//
// Usage:  node tools/pull-build.mjs [--base https://2v2.io/Build]
// Output: build/raw/<name>.br  and  build/unpacked/<name>
import { mkdir, writeFile, readFile, readdir, stat } from 'node:fs/promises';
import { brotliDecompressSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURE = path.join(ROOT, 'capture');
const RAW = path.join(ROOT, 'build', 'raw');
const OUT = path.join(ROOT, 'build', 'unpacked');
const BASE = (() => {
  const i = process.argv.indexOf('--base');
  return i !== -1 ? process.argv[i + 1] : 'https://2v2.io/Build';
})();
const MAX_BYTES = 120 * 1024 * 1024;

async function findShell() {
  const files = await readdir(CAPTURE).catch(() => []);
  const shell = files.find(f => f.endsWith('index.html'));
  if (!shell) throw new Error('run tools/scrape.mjs first — no captured index.html in capture/');
  return readFile(path.join(CAPTURE, shell), 'utf8');
}

// Unity emits exactly these four roles; the hashes change every deploy.
function parseNames(html) {
  const grab = (re) => { const m = html.match(re); return m ? m[1] : null; };
  const names = {
    loader: grab(/([0-9a-f]{32})\.loader\.js/),
    data: grab(/([0-9a-f]{32})\.data\.br/),
    framework: grab(/([0-9a-f]{32})\.framework\.js\.br/),
    wasm: grab(/([0-9a-f]{32})\.wasm\.br/),
  };
  const missing = Object.entries(names).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error('shell missing build roles: ' + missing.join(', '));
  return names;
}

async function pull(url, dest) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0', accept: '*/*' } });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error('artifact over ceiling: ' + url);
  await writeFile(dest, buf);
  return buf;
}

async function main() {
  await mkdir(RAW, { recursive: true });
  await mkdir(OUT, { recursive: true });
  const html = await findShell();
  const names = parseNames(html);
  const plan = [
    { role: 'loader', file: names.loader + '.loader.js', compressed: false },
    { role: 'data', file: names.data + '.data.br', compressed: true },
    { role: 'framework', file: names.framework + '.framework.js.br', compressed: true },
    { role: 'wasm', file: names.wasm + '.wasm.br', compressed: true },
  ];
  const manifest = { base: BASE, pulledAt: new Date().toISOString(), names, artifacts: [] };
  for (const item of plan) {
    const url = BASE + '/' + item.file;
    const rawPath = path.join(RAW, item.file);
    const outName = item.file.replace(/\.br$/, '');
    const outPath = path.join(OUT, outName);
    const raw = await pull(url, rawPath);
    // The CDN serves .br with Content-Encoding: br, so fetch() hands back more often
    // than not already-inflated bytes. Sniff the payload instead of trusting the name.
    // Try brotli; a payload that fails to inflate is already plain.
    let body = raw;
    if (item.compressed) {
      try { body = brotliDecompressSync(raw); } catch { body = raw; }
    }
    if (body.length === 0) throw new Error('empty artifact: ' + url);
    await writeFile(outPath, body);
    manifest.artifacts.push({ role: item.role, url, rawBytes: raw.length, bytes: body.length, file: outName });
    console.log('[ok]', item.role.padEnd(9), String(body.length).padStart(9), 'bytes ->', outName);
  }
  await writeFile(path.join(ROOT, 'build', 'version.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log('\nbuild/', 'ready — manifest at build/version.json');
}

main().catch(err => { console.error(err.message ?? err); process.exit(1); });