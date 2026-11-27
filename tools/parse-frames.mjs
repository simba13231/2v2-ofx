import fs from 'node:fs';
const frames = JSON.parse(fs.readFileSync('capture/frames.json', 'utf8'));
const MARK = { 0xca: 'f32', 0xce: 'u32', 0xcb: 'u32', 0xcc: 'u32', 0xcd: 'u32', 0x00: 'false', 0x01: 'true' };
function parse(buf) {
  const objs = []; let cur = null; let i = 0;
  const kind = buf[0]; i = 1;
  while (i < buf.length) {
    const field = buf[i];
    if (field === undefined) break;
    if (field === 0xff) {
      if (i + 5 > buf.length) break;
      cur = { id: buf.readUInt32LE(i + 1), f: {} };
      objs.push(cur); i += 5; continue;
    }
    const marker = buf[i + 1];
    const t = MARK[marker];
    if (!t || !cur) { i += 1; continue; }
    if (t === 'f32') { if (i + 6 > buf.length) break; cur.f[field] = buf.readFloatLE(i + 2); i += 6; }
    else if (t === 'u32') { if (i + 6 > buf.length) break; cur.f[field] = buf.readUInt32LE(i + 2); i += 6; }
    else { cur.f[field] = t === 'true'; i += 2; }
  }
  return { kind, objs };
}
const pos = (o) => (typeof o.f[0x80] === 'number' && typeof o.f[0x81] === 'number' && typeof o.f[0x82] === 'number') ? [o.f[0x80], o.f[0x81], o.f[0x82]] : null;
for (const idx of [2, 3, 4, 8]) {
  const b = Buffer.from(frames[idx].b64, 'base64');
  const { kind, objs } = parse(b);
  console.log('frame', idx, 'kind=0x' + kind.toString(16), 'objs=' + objs.length);
  for (const o of objs) {
    const p = pos(o);
    console.log('  id=' + o.id, p ? 'pos=[' + p.map(v => v.toFixed(2)).join(', ') + ']' : '', JSON.stringify(Object.fromEntries(Object.entries(o.f).filter(([, v]) => typeof v !== 'number' || !p || !p.includes(v)).map(([k, v]) => ['0x' + (+k).toString(16), typeof v === 'number' ? +v.toFixed(3) : v]))) );
  }
}