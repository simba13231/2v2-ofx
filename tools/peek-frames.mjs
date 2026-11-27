import fs from 'node:fs';
const frames = JSON.parse(fs.readFileSync('capture/frames.json', 'utf8'));
for (const f of frames.slice(0, 12)) {
  const b = Buffer.from(f.b64, 'base64');
  const hex = b.subarray(0, 48).toString('hex').match(/.{1,2}/g).join(' ');
  console.log(f.len, '|', hex);
}
const f = Buffer.from(frames[2].b64, 'base64');
console.log('--- full 65-byte frame ---');
console.log(f.toString('hex').match(/.{1,2}/g).join(' '));
console.log('ascii:', JSON.stringify(f.toString('latin1')));