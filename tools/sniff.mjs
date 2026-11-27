import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = path.join(ROOT, 'build', 'raw');
for (const f of readdirSync(raw)) {
  const b = readFileSync(path.join(raw, f));
  console.log(f, b.length, b.subarray(0, 16).toString('hex'), JSON.stringify(b.subarray(0, 24).toString('latin1')));
}