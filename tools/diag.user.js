// ==UserScript==
// @name         2v2.io — ofx loader + diagnostic
// @namespace    ofx.bench
// @version      0.1.0
// @description  proves whether userscripts run on the page, then loads the latest ofx bundle
// @author       ofx
// @match        *://2v2.io/*
// @match        *://*.2v2.io/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==
(function () {
  'use strict';
  var BUNDLE = 'https://raw.githubusercontent.com/simba13231/2v2-ofx/dist/ofx-2v2.user.js';
  var box = null;
  function paint(text, colour) {
    if (!box) {
      box = document.createElement('div');
      box.id = 'ofx-diag';
      box.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;' +
        'padding:6px 10px;font:600 12px ui-monospace,Menlo,Consolas,monospace;' +
        'white-space:pre-wrap;color:#fff;background:' + (colour || '#a3121f') + ';' +
        'pointer-events:auto;cursor:pointer;letter-spacing:.02em';
      box.title = 'click to dismiss';
      box.addEventListener('click', function () { box.remove(); box = null; });
      (document.body || document.documentElement).appendChild(box);
    }
    box.textContent = text;
    box.style.background = colour || '#a3121f';
  }
  function report(stage, extra) {
    var msg = '[ofx] ' + stage;
    if (extra) msg += '\n' + extra;
    try { paint(msg); } catch (_) {}
    console.log(msg);
  }
  function boot() {
    report('userscript IS running on this page', location.href + '  readyState=' + document.readyState);
    report('fetching bundle...');
    fetch(BUNDLE + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(function (src) {
        try {
          (0, eval)(src);
        } catch (err) {
          report('bundle threw', String((err && err.stack) || err).split('\n').slice(0, 4).join('\n'));
          return;
        }
        setTimeout(function () {
          var ok = !!(window.OFX && window.OFX.ready);
          var badge = !!document.getElementById('ofx-badge');
          var host = !!document.getElementById('ofx-menu-host');
          report('bundle loaded — mounted=' + ok + ' badge=' + badge + ' host=' + host +
            (ok ? '\npress Insert, or click the ofx pill bottom-right' : '\nsee console for the mount error'),
            ok ? '#0b6b3a' : '#a3121f');
        }, 300);
      })
      .catch(function (err) {
        report('fetch failed', String(err && err.message || err) + '\n(this would also break Violentmonkey updates)');
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
