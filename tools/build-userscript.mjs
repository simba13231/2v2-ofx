#!/usr/bin/env node
// Concatenates the ui modules into a Violentmonkey userscript whose header
// carries @updateURL/@downloadURL, so Violentmonkey can auto-update straight
// from the repo's dist branch.
//
//   node tools/build-userscript.mjs          -> dist/ofx-2v2.user.js
//   node tools/build-userscript.mjs --print  -> also echo the install URL
//
// Version is derived from git history (0.<minor>.<commit-count>) so every push
// produces a strictly greater version and Violentmonkey always takes the update.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODULES = ['menu.js', 'esp.js', 'gfx.js', 'net.js', 'boot.js'];

async function readConfig() {
  const raw = await readFile(path.join(ROOT, 'tools', 'userscript.config.json'), 'utf8');
  const cfg = JSON.parse(raw);
  cfg.owner = String(cfg.owner || '').trim();
  cfg.repo = String(cfg.repo || '').trim();
  cfg.branch = String(cfg.branch || 'dist').trim();
  cfg.filename = String(cfg.filename || 'ofx-2v2.user.js').trim();
  cfg.minor = Number.isFinite(cfg.minor) ? cfg.minor : 1;
  // CI overrides so the committed config never has to know the fork's name.
  if (process.env.OFX_UPDATE_OWNER) cfg.owner = process.env.OFX_UPDATE_OWNER;
  if (process.env.OFX_UPDATE_REPO) cfg.repo = process.env.OFX_UPDATE_REPO;
  return cfg;
}

function commitCount() {
  try {
    const out = execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const n = Number(out);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function rawUrl(cfg) {
  return 'https://raw.githubusercontent.com/' + cfg.owner + '/' + cfg.repo + '/' + cfg.branch + '/' + cfg.filename;
}

function header(cfg, version) {
  const lines = [
    '// ==UserScript==',
    '// @name         2v2.io \u2014 ofx',
    '// @namespace    ofx.bench',
    '// @version      ' + version,
    '// @description  cheat menu + ESP overlay for 2v2.io',
    '// @author       ofx',
    '// @match        *://2v2.io/*',
    '// @match        *://*.2v2.io/*',
    '// @run-at       document-start',
    '// @grant        none',
    '// @noframes',
  ];
  if (cfg.owner) {
    // Both keys must point at the built file: @updateURL is what Violentmonkey
    // polls, @downloadURL is what it installs from.
    lines.push('// @updateURL    ' + rawUrl(cfg));
    lines.push('// @downloadURL  ' + rawUrl(cfg));
  }
  lines.push('// ==/UserScript==', '');
  return lines.join('\n');
}

async function main() {
  const cfg = await readConfig();
  const version = '0.' + cfg.minor + '.' + commitCount();
  const parts = [];
  for (const name of MODULES) {
    const body = await readFile(path.join(ROOT, 'ui', name), 'utf8');
    if (!/\/\* ofx/.test(body)) throw new Error('unexpected module shape: ' + name);
    parts.push('/* ---- ' + name + ' ---- */\n' + body.trim());
  }
  const bundle = header(cfg, version) + parts.join('\n\n') + '\n';
  const out = path.join(ROOT, 'dist', cfg.filename);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, bundle, 'utf8');
  console.log('built  ' + out);
  console.log('bytes  ' + bundle.length);
  console.log('semver ' + version);
  if (cfg.owner) {
    console.log('install ' + rawUrl(cfg));
  } else {
    console.warn('warn   tools/userscript.config.json has no owner \u2014 emitting a build with NO @updateURL.');
    console.warn('warn   set "owner" to your GitHub username, rebuild, and install from the raw URL once.');
  }
}

main().catch(err => { console.error(err.message ?? err); process.exit(1); });