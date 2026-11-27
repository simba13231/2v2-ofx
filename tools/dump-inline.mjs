import { readFileSync, readdirSync } from 'node:fs';
const f = readdirSync('.').find(n => n.endsWith('index.html'));
const html = readFileSync(f, 'utf8');
const re = new RegExp('<script(?![^>]*\\bsrc=)[^>]*>([\\s\\S]*?)</script>', 'gi');
let m, i = 0;
while ((m = re.exec(html))) {
  const body = m[1].trim();
  if (i >= 10) console.log('\n=== inline ' + i + ' (' + body.length + ') ===\n' + body.slice(0, 12000));
  i++;
}
// also print any element referencing a build path
const b = html.match(/[^"'\\s]*(?:Build|build|wasm|data\\.)[^"'\\s]*/g) || [];
console.log('\n--- build refs ---\n' + [...new Set(b)].slice(0,40).join('\n'));