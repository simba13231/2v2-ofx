#!/usr/bin/env node
// Logs every WebSocket frame a browser game sends or receives, via CDP.
// This is where a shipped browser game's netcode actually lives: the client
// bundle tells you the shape, the frames tell you the truth.
//
// Usage:  node tools/capture-ws.mjs [url] [outFile]
// Deps:   npm i playwright && npx playwright install chromium
// Note:   launches a real browser window — log in, play a round, then Ctrl+C.

import { chromium } from 'playwright';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const URL_ARG = process.argv[2] ?? 'https://2v2.io';
const OUT_FILE = path.resolve(process.argv[3] ?? './capture/ws-frames.ndjson');
const MAX_FRAME_LOG = 4096; // bytes of any payload kept as text

await mkdir(path.dirname(OUT_FILE), { recursive: true });
const out = createWriteStream(OUT_FILE, { flags: 'a' });

function hexdump(buf) {
  const clip = buf.subarray(0, 256);
  const lines = [];
  for (let i = 0; i < clip.length; i += 16) {
    const row = clip.subarray(i, i + 16);
    lines.push(i.toString(16).padStart(4, '0') + '  ' + [...row].map(b => b.toString(16).padStart(2, '0')).join(' ') + '  |' + [...row].map(b => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('') + '|');
  }
  return lines.join('\n');
}

function payloadOf(p) {
  if (p?.payloadData === undefined) return { encoding: 'none', data: '' };
  const raw = Buffer.from(p.payloadData, 'base64');
  const printable = raw.every(b => b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127));
  if (printable && raw.length <= MAX_FRAME_LOG) return { encoding: 'text', data: raw.toString('utf8') };
  return { encoding: 'binary', data: raw.toString('base64'), hex: hexdump(raw), bytes: raw.length };
}

const browser = await chromium.launch({ headless: false, args: ['--disable-blink-features=AutomationControlled'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Network.enable', { maxTotalBufferSize: 100 * 1024 * 1024 });

const sockets = new Map();
let seq = 0;

cdp.on('Network.webSocketCreated', ({ requestId, url }) => {
  sockets.set(requestId, url);
  out.write(JSON.stringify({ seq: seq++, t: Date.now(), ev: 'open', id: requestId, url }) + '\n');
  console.log('[open]', url);
});

cdp.on('Network.webSocketWillSendHandshakeRequest', ({ requestId, request }) => {
  out.write(JSON.stringify({ seq: seq++, t: Date.now(), ev: 'handshake', id: requestId, headers: request.headers }) + '\n');
});

cdp.on('Network.webSocketFrameSent', ({ requestId, response }) => {
  const body = payloadOf(response);
  out.write(JSON.stringify({ seq: seq++, t: Date.now(), ev: 'out', id: requestId, url: sockets.get(requestId), opcode: response.opcode, ...body }) + '\n');
});

cdp.on('Network.webSocketFrameReceived', ({ requestId, response }) => {
  const body = payloadOf(response);
  out.write(JSON.stringify({ seq: seq++, t: Date.now(), ev: 'in', id: requestId, url: sockets.get(requestId), opcode: response.opcode, ...body }) + '\n');
});

cdp.on('Network.webSocketFrameError', (e) => {
  out.write(JSON.stringify({ seq: seq++, t: Date.now(), ev: 'error', ...e }) + '\n');
});

cdp.on('Network.webSocketClosed', ({ requestId }) => {
  out.write(JSON.stringify({ seq: seq++, t: Date.now(), ev: 'close', id: requestId, url: sockets.get(requestId) }) + '\n');
  console.log('[close]', sockets.get(requestId));
});

process.on('SIGINT', async () => {
  out.end();
  await browser.close();
  console.log('\nframes ->', OUT_FILE);
  process.exit(0);
});

console.log('[navigate]', URL_ARG, '| frames ->', OUT_FILE);
await page.goto(URL_ARG, { waitUntil: 'domcontentloaded', timeout: 60000 });
await new Promise(() => {}); // hold the browser open
