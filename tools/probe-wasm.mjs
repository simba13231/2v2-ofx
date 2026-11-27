import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wasm = readFileSync(path.join(ROOT, 'build', 'unpacked', 'ca9229fec967a84c81ad034c042025f2.wasm'));
const s = wasm.toString('latin1');
console.log('wasm bytes', wasm.length);
for (const k of ['il2cpp','Assembly-CSharp','global-metadata','_ZN','PlayerControl','Health','Aim','WebSocket','UnityWebRequest','UnityEngine']) {
  const c = s.split(k).length - 1;
  console.log(String(c).padStart(7), k);
}
// sample the string table: printable runs of 8+ in the data section
const runs = s.match(/[ -~]{8,}/g) || [];
console.log('\nprintable runs:', runs.length);
const interesting = runs.filter(r => /il2cpp|Assembly|method|Class|Mono|WebSocket|Unity/i.test(r));
console.log(interesting.slice(0, 25).join('\n'));