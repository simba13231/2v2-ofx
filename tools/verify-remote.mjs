const url = 'https://raw.githubusercontent.com/simba13231/2v2-ofx/dist/ofx-2v2.user.js';
const r = await fetch(url, { cache: 'no-store' });
const t = await r.text();
console.log('status', r.status, 'bytes', t.length);
console.log(t.split('\n').slice(0, 15).join('\n'));
console.log('has menu.js', t.includes('ofx cheat menu'));
console.log('has esp.js', t.includes('OfxEsp'));
console.log('has boot.js', t.includes('ofx boot'));