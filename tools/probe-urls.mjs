const urls = [
  'https://2v2.io/Build/a0676e0c6b7168f615902f162d8ae636.loader.js',
  'https://files.2v2.io/Build/a0676e0c6b7168f615902f162d8ae636.loader.js',
  'https://2v2.io/Build/c6269f3f03238e175fb73cefe613224d.data.br',
  'https://2v2.io/StreamingAssets/',
  'https://files.2v2.io/StreamingAssets/',
  'https://2v2.io/legion_integration.js',
  'https://2v2.io/cg_sdk.js',
];
for (const u of urls) {
  try {
    const r = await fetch(u, { method: 'GET', headers: { 'accept': '*/*' } });
    const len = r.headers.get('content-length');
    console.log(r.status, 'len=' + (len ?? '?'), 'type=' + (r.headers.get('content-type') ?? '?'), u);
    if (r.ok && (u.endsWith('.js'))) { const t = await r.text(); console.log('   first:', t.slice(0, 120).replace(/\s+/g, ' ')); }
    else await r.body?.cancel();
  } catch (e) { console.log('ERR', u, String(e).slice(0, 100)); }
}