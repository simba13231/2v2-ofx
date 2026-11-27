// ==UserScript==
// @name         2v2.io — ofx
// @namespace    ofx.bench
// @version      0.1.15
// @description  cheat menu + ESP overlay for 2v2.io
// @author       ofx
// @match        *://2v2.io/*
// @match        *://*.2v2.io/*
// @run-at       document-start
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/simba13231/2v2-ofx/dist/ofx-2v2.user.js
// @downloadURL  https://raw.githubusercontent.com/simba13231/2v2-ofx/dist/ofx-2v2.user.js
// ==/UserScript==
/* ---- menu.js ---- */
/* ofx cheat menu — zero-dependency overlay for Unity WebGL games.
 * Shadow-DOM isolated, pointer-lock aware, config persisted to localStorage.
 *
 *   const ui = OfxMenu.mount({ hotkey: 'Insert' });
 *   const t = ui.addTab('Aimbot');
 *   ui.toggle({ tab: t, id: 'aim.enabled', label: 'Enable', value: false });
 *   ui.slider({ tab: t, id: 'aim.fov', label: 'FOV', min: 1, max: 45, value: 12, unit: 'deg' });
 *
 * Events the host game can react to: ui.on('open'|'close'|'change', fn).
 */
(function () {
  'use strict';

  var HOST_ID = 'ofx-menu-host';
  var STORE_KEY = 'ofx.cheat.config.v1';
  if (document.getElementById(HOST_ID)) return;

  /* ------------------------------------------------------------------ *
   * styles
   * ------------------------------------------------------------------ */
  var CSS = [
    ':host{all:initial}',
    '*,*::before,*::after{box-sizing:border-box}',
    '.root{position:fixed;inset:0;z-index:2147483000;display:none;pointer-events:none;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#e6e8ec;--accent:#22d3ee;--accent-dim:rgba(34,211,238,.15);--line:rgba(255,255,255,.09);--bg:#0d1014;--bg2:#12161c;--muted:#8b94a3;--hot:#f43f5e}',
    '.root.open{display:flex;flex-direction:column}',
    '.win{position:absolute;pointer-events:auto;display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:10px;box-shadow:0 24px 60px rgba(0,0,0,.6);overflow:hidden;min-width:360px;min-height:260px}',
    '.bar{display:flex;align-items:center;gap:8px;padding:0 10px;height:34px;background:linear-gradient(180deg,#171c24,#12161c);border-bottom:1px solid var(--line);cursor:grab;user-select:none;flex:none}',
    '.bar:active{cursor:grabbing}',
    '.dot{width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 10px var(--accent);flex:none}',
    '.brand{font-weight:700;letter-spacing:.14em;font-size:10px;text-transform:uppercase;color:#fff}',
    '.brand small{color:var(--muted);font-weight:400;letter-spacing:.06em;margin-left:6px}',
    '.spacer{flex:1}',
    '.badge{font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:#0b0d10;background:var(--accent);border-radius:3px;padding:2px 5px;font-weight:700}',
    '.icon{width:22px;height:22px;display:grid;place-items:center;border:1px solid var(--line);border-radius:5px;background:transparent;color:var(--muted);cursor:pointer;font:inherit;padding:0}',
    '.icon:hover{color:#fff;border-color:rgba(255,255,255,.25)}',
    '.body{display:flex;flex:1;min-height:0}',
    '.side{width:132px;flex:none;display:flex;flex-direction:column;background:var(--bg2);border-right:1px solid var(--line);min-height:0}',
    '.tabs{flex:1;overflow-y:auto;padding:6px}',
    '.tab{display:block;width:100%;text-align:left;padding:7px 9px;margin-bottom:2px;border:0;border-radius:6px;background:transparent;color:var(--muted);cursor:pointer;font:inherit;letter-spacing:.02em}',
    '.tab:hover{color:#fff;background:rgba(255,255,255,.05)}',
    '.tab.active{color:#fff;background:var(--accent-dim);box-shadow:inset 2px 0 0 var(--accent)}',
    '.side-foot{padding:6px;border-top:1px solid var(--line);display:flex;gap:4px}',
    '.pane{flex:1;overflow-y:auto;padding:8px 10px 14px;min-height:0;scrollbar-width:thin}',
    '.pane::-webkit-scrollbar{width:8px}.pane::-webkit-scrollbar-thumb{background:#252b34;border-radius:4px}',
    '.search{width:100%;margin-bottom:8px;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0a0d11;color:#e6e8ec;font:inherit;outline:none}',
    '.search:focus{border-color:var(--accent)}',
    '.section{display:flex;align-items:center;gap:8px;margin:12px 0 6px;color:var(--muted);font-size:9px;letter-spacing:.16em;text-transform:uppercase}',
    '.section::after{content:"";flex:1;height:1px;background:var(--line)}',
    '.section:first-child{margin-top:2px}',
    '.row{display:flex;align-items:center;gap:10px;min-height:26px;padding:3px 0;border-radius:5px}',
    '.row.hidden{display:none}',
    '.label{flex:1;color:#cfd5de;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.hint{display:block;color:var(--muted);font-size:10px;white-space:normal;line-height:1.3;margin-top:1px}',
    '.sw{position:relative;width:34px;height:18px;flex:none;border-radius:9px;border:1px solid var(--line);background:#0a0d11;cursor:pointer;transition:background .12s,border-color .12s}',
    '.sw::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#5b6472;transition:transform .12s,background .12s}',
    '.sw[aria-checked="true"]{background:var(--accent-dim);border-color:var(--accent)}',
    '.sw[aria-checked="true"]::after{transform:translateX(16px);background:var(--accent)}',
    '.sw:focus-visible{outline:1px solid var(--accent);outline-offset:2px}',
    '.range{display:flex;align-items:center;gap:8px;flex:none;width:50%}',
    '.range input{-webkit-appearance:none;appearance:none;width:100%;height:3px;border-radius:2px;background:#252b34;outline:none}',
    '.range input::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:var(--accent);cursor:pointer;box-shadow:0 0 0 3px rgba(34,211,238,.14)}',
    '.range input::-moz-range-thumb{width:12px;height:12px;border:0;border-radius:50%;background:var(--accent);cursor:pointer}',
    '.out{width:52px;flex:none;text-align:right;color:var(--accent);font-variant-numeric:tabular-nums}',
    '.select{flex:none;background:#0a0d11;color:#e6e8ec;border:1px solid var(--line);border-radius:5px;padding:3px 6px;font:inherit;outline:none;max-width:52%}',
    '.select:focus{border-color:var(--accent)}',
    '.key{flex:none;min-width:74px;padding:3px 8px;border:1px solid var(--line);border-radius:5px;background:#0a0d11;color:#cfd5de;font:inherit;cursor:pointer;text-align:center}',
    '.key.waiting{border-color:var(--accent);color:var(--accent)}',
    '.btn{padding:5px 10px;border:1px solid var(--line);border-radius:5px;background:#171c24;color:#cfd5de;font:inherit;cursor:pointer}',
    '.btn:hover{color:#fff;border-color:rgba(255,255,255,.25)}',
    '.btn.primary{background:var(--accent);border-color:var(--accent);color:#080a0d;font-weight:700}',
    '.btn.danger{color:var(--hot);border-color:rgba(244,63,94,.4)}',
    '.grip{position:absolute;right:0;bottom:0;width:14px;height:14px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,var(--line) 50%)}',
    '.toasts{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;gap:6px;pointer-events:none}',
    '.toast{background:#171c24;border:1px solid var(--line);border-left:2px solid var(--accent);border-radius:5px;padding:6px 10px;color:#cfd5de;animation:in .16s ease-out}',
    '@keyframes in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}',
    '.empty{color:var(--muted);padding:18px 4px;text-align:center}',
    '.min .body,.min .grip{display:none}',
  ].join('');

  /* ------------------------------------------------------------------ *
   * dom helpers
   * ------------------------------------------------------------------ */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  var seq = 0;
  function nextId(prefix) { seq += 1; return prefix + '-' + seq; }

  /* ------------------------------------------------------------------ *
   * menu
   * ------------------------------------------------------------------ */
  function mount(opts) {
    opts = opts || {};
    var hotkey = opts.hotkey || 'Insert';
    var storage = (function () {
      try { localStorage.setItem('__ofx__', '1'); localStorage.removeItem('__ofx__'); return localStorage; }
      catch (e) { return null; }
    })();

    var state = {
      open: false,
      tab: null,
      x: Math.round((window.innerWidth - 460) / 2),
      y: Math.round((window.innerHeight - 540) / 3),
      w: 460,
      h: 540,
      min: false,
    };
    var values = Object.create(null);
    var widgets = [];
    var tabs = [];
    var listeners = Object.create(null);

    var host = el('div');
    host.id = HOST_ID;
    var shadow = host.attachShadow({ mode: 'open' });
    var style = el('style');
    style.textContent = CSS;
    shadow.appendChild(style);

    var root = el('div', 'root');
    var win = el('div', 'win');
    root.appendChild(win);
    shadow.appendChild(root);

    var bar = el('div', 'bar');
    bar.appendChild(el('span', 'dot'));
    var brand = el('span', 'brand');
    brand.textContent = opts.title || 'ofx';
    if (opts.subtitle) {
      var sub = el('small');
      sub.textContent = opts.subtitle;
      brand.appendChild(sub);
    }
    bar.appendChild(brand);
    bar.appendChild(el('div', 'spacer'));
    var badge = el('span', 'badge', 'v' + (opts.version || '1'));
    bar.appendChild(badge);
    var minBtn = el('button', 'icon', '\u2013');
    minBtn.title = 'Minimise';
    var closeBtn = el('button', 'icon', '\u00d7');
    closeBtn.title = 'Close (' + hotkey + ')';
    bar.appendChild(minBtn);
    bar.appendChild(closeBtn);
    win.appendChild(bar);

    var body = el('div', 'body');
    var side = el('div', 'side');
    var tabList = el('div', 'tabs');
    var sideFoot = el('div', 'side-foot');
    var pane = el('div', 'pane');
    side.appendChild(tabList);
    side.appendChild(sideFoot);
    body.appendChild(side);
    body.appendChild(pane);
    win.appendChild(body);
    var grip = el('div', 'grip');
    win.appendChild(grip);
    var toasts = el('div', 'toasts');
    win.appendChild(toasts);
    document.documentElement.appendChild(host);

    function emit(name, payload) {
      var list = listeners[name];
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        try { list[i](payload); } catch (e) { console.error('[ofx] listener failed', e); }
      }
    }

    function persist() {
      if (!storage) return;
      var out = { values: values, window: { x: state.x, y: state.y, w: state.w, h: state.h, tab: state.tab } };
      try { storage.setItem(STORE_KEY, JSON.stringify(out)); } catch (e) { /* quota: keep running */ }
    }

    function restore() {
      if (!storage) return;
      var raw = storage.getItem(STORE_KEY);
      if (!raw) return;
      var data;
      try { data = JSON.parse(raw); } catch (e) { return; }
      if (data && data.window) {
        var w = data.window;
        if (typeof w.x === 'number') state.x = w.x;
        if (typeof w.y === 'number') state.y = w.y;
        if (typeof w.w === 'number') state.w = clamp(w.w, 360, window.innerWidth - 16);
        if (typeof w.h === 'number') state.h = clamp(w.h, 260, window.innerHeight - 16);
        if (typeof w.tab === 'string') state.tab = w.tab;
      }
      if (data && data.values) {
        for (var k in data.values) if (Object.prototype.hasOwnProperty.call(data.values, k)) values[k] = data.values[k];
      }
    }

    function applyGeometry() {
      state.x = clamp(state.x, -state.w + 120, window.innerWidth - 80);
      state.y = clamp(state.y, 0, window.innerHeight - 40);
      win.style.left = state.x + 'px';
      win.style.top = state.y + 'px';
      win.style.width = state.w + 'px';
      win.style.height = state.h + 'px';
    }

    function setOpen(next) {
      if (state.open === next) return;
      state.open = next;
      root.classList.toggle('open', next);
      if (next && document.pointerLockElement) document.exitPointerLock();
      emit(next ? 'open' : 'close', null);
    }

    function toast(message) {
      var t = el('div', 'toast', message);
      toasts.appendChild(t);
      setTimeout(function () { t.remove(); }, 2200);
    }

    /* ---- tabs ---------------------------------------------------- */
    function addTab(name) {
      var id = nextId('tab');
      var section = el('div', 'tab-page');
      section.dataset.tab = id;
      section.style.display = 'none';
      pane.appendChild(section);
      var btn = el('button', 'tab', name);
      btn.dataset.tab = id;
      btn.addEventListener('click', function () { selectTab(id); });
      tabList.appendChild(btn);
      tabs.push({ id: id, name: name, button: btn, section: section });
      // state.tab comes from localStorage and can name a tab this build never
      // creates; anything unknown must not block the first real tab from opening.
      var known = false;
      for (var i = 0; i < tabs.length; i++) if (tabs[i].id === state.tab) known = true;
      if (!known) selectTab(tabs[0].id);
      return id;
    }

    function selectTab(id) {
      // A persisted tab id can outlive the build that produced it (ids are
      // per-mount). Falling back to the first tab beats rendering an empty pane.
      var known = false;
      for (var i = 0; i < tabs.length; i++) if (tabs[i].id === id) known = true;
      if (!known) {
        if (!tabs.length) return;
        id = tabs[0].id;
      }
      state.tab = id;
      tabs.forEach(function (t) {
        var active = t.id === id;
        t.button.classList.toggle('active', active);
        t.section.style.display = active ? 'block' : 'none';
      });
      persist();
    }

    function pageFor(tabId) {
      for (var i = 0; i < tabs.length; i++) if (tabs[i].id === tabId) return tabs[i].section;
      throw new Error('[ofx] unknown tab: ' + tabId);
    }

    /* ---- widgets -------------------------------------------------- */
    function register(def) {
      widgets.push(def);
      return def;
    }

    function baseRow(tab, def, control) {
      var row = el('div', 'row');
      row.dataset.ofx = def.id;
      var label = el('span', 'label');
      label.textContent = def.label;
      if (def.hint) {
        var hint = el('span', 'hint', def.hint);
        label.appendChild(hint);
      }
      row.appendChild(label);
      if (control) row.appendChild(control);
      pageFor(tab).appendChild(row);
      def.row = row;
      def.labelEl = label;
      return row;
    }

    function initialValue(def) {
      if (def.id in values) return values[def.id];
      values[def.id] = def.value;
      return def.value;
    }

    function commit(def, value) {
      values[def.id] = value;
      persist();
      emit('change', { id: def.id, value: value });
      if (def.onChange) {
        try { def.onChange(value); } catch (e) { console.error('[ofx] onChange failed: ' + def.id, e); }
      }
    }

    function section(tab, name) {
      pageFor(tab).appendChild(el('div', 'section', name));
    }

    function toggle(def) {
      var v = !!initialValue(def);
      var sw = el('button', 'sw');
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', String(v));
      register(def);
      baseRow(def.tab, def, sw);
      sw.addEventListener('click', function (e) {
        e.stopPropagation();
        v = !v;
        sw.setAttribute('aria-checked', String(v));
        commit(def, v);
      });
      def.get = function () { return v; };
      def.set = function (next) { v = !!next; sw.setAttribute('aria-checked', String(v)); commit(def, v); };
      return def;
    }

    function slider(def) {
      var v = Number(initialValue(def));
      var precision = def.precision != null ? def.precision : (def.step && def.step < 1 ? 2 : 0);
      var wrap = el('div', 'range');
      var input = el('input');
      input.type = 'range';
      input.min = String(def.min);
      input.max = String(def.max);
      input.step = String(def.step != null ? def.step : 1);
      input.value = String(v);
      var out = el('span', 'out');
      function render(next) { out.textContent = Number(next).toFixed(precision) + (def.unit ? ' ' + def.unit : ''); }
      render(v);
      wrap.appendChild(input);
      wrap.appendChild(out);
      register(def);
      baseRow(def.tab, def, wrap);
      input.addEventListener('input', function () {
        v = Number(input.value);
        render(v);
        commit(def, v);
      });
      def.get = function () { return v; };
      def.set = function (next) {
        v = clamp(Number(next), Number(def.min), Number(def.max));
        input.value = String(v);
        render(v);
        commit(def, v);
      };
      return def;
    }

    function select(def) {
      var v = initialValue(def);
      var sel = el('select', 'select');
      (def.options || []).forEach(function (opt) {
        var o = el('option');
        if (typeof opt === 'string') { o.value = opt; o.textContent = opt; }
        else { o.value = String(opt.value); o.textContent = opt.label; }
        sel.appendChild(o);
      });
      sel.value = String(v);
      register(def);
      baseRow(def.tab, def, sel);
      sel.addEventListener('change', function () {
        v = sel.value;
        commit(def, v);
      });
      def.get = function () { return v; };
      def.set = function (next) { sel.value = String(next); v = sel.value; commit(def, v); };
      return def;
    }

    var MOUSE_NAMES = ['Mouse0', 'Mouse1', 'Mouse2', 'Mouse3', 'Mouse4'];

    function keybind(def) {
      var v = initialValue(def) || 'None';
      var btn = el('button', 'key', v);
      btn.type = 'button';
      var waiting = false;
      register(def);
      baseRow(def.tab, def, btn);

      function stopWait() {
        waiting = false;
        btn.classList.remove('waiting');
        btn.textContent = v;
        shadow.removeEventListener('keydown', onKey, true);
        shadow.removeEventListener('mousedown', onMouse, true);
      }
      function take(name) {
        v = name;
        stopWait();
        commit(def, v);
      }
      function onKey(e) {
        if (!waiting) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') { stopWait(); return; }
        take(e.code || e.key);
      }
      function onMouse(e) {
        if (!waiting) return;
        e.preventDefault();
        e.stopPropagation();
        take(MOUSE_NAMES[e.button] || 'Mouse' + e.button);
      }
      btn.addEventListener('click', function () {
        if (waiting) { stopWait(); return; }
        waiting = true;
        btn.classList.add('waiting');
        btn.textContent = 'press\u2026';
        shadow.addEventListener('keydown', onKey, true);
        shadow.addEventListener('mousedown', onMouse, true);
      });
      def.get = function () { return v; };
      def.set = function (next) { v = String(next); btn.textContent = v; commit(def, v); };
      return def;
    }

    function button(def) {
      var btn = el('button', 'btn' + (def.kind ? ' ' + def.kind : ''), def.label);
      btn.type = 'button';
      var row = el('div', 'row');
      row.appendChild(btn);
      pageFor(def.tab).appendChild(row);
      btn.addEventListener('click', function () {
        emit('change', { id: def.id, value: 'click' });
        if (def.onClick) {
          try { def.onClick(); } catch (e) { console.error('[ofx] onClick failed: ' + def.id, e); }
        }
      });
      register(def);
      def.row = row;
      return def;
    }

    function label(def) {
      var row = el('div', 'row');
      var span = el('span', 'label');
      span.textContent = def.label;
      row.appendChild(span);
      pageFor(def.tab).appendChild(row);
      def.row = row;
      def.labelEl = span;
      def.set = function (text) { span.textContent = String(text); };
      register(def);
      return def;
    }

    /* ---- search --------------------------------------------------- */
    var search = el('input', 'search');
    search.placeholder = 'search\u2026';
    search.type = 'search';
    pane.insertBefore(search, pane.firstChild);
    search.addEventListener('input', function () {
      var q = search.value.trim().toLowerCase();
      widgets.forEach(function (w) {
        if (!w.row) return;
        var hit = !q || String(w.label).toLowerCase().indexOf(q) !== -1 || String(w.id).toLowerCase().indexOf(q) !== -1;
        w.row.classList.toggle('hidden', !hit);
      });
      tabs.forEach(function (t) {
        var any = widgets.some(function (w) {
          return w.tab === t.id && w.row && !w.row.classList.contains('hidden');
        });
        t.button.style.display = any ? '' : 'none';
      });
    });
    search.addEventListener('keydown', function (e) { e.stopPropagation(); });

    /* ---- chrome wiring -------------------------------------------- */
    closeBtn.addEventListener('click', function () { setOpen(false); });
    minBtn.addEventListener('click', function () {
      state.min = !state.min;
      win.classList.toggle('min', state.min);
      minBtn.textContent = state.min ? '+' : '\u2013';
    });

    (function drag() {
      var dragging = false, ox = 0, oy = 0;
      bar.addEventListener('pointerdown', function (e) {
        if (e.target === minBtn || e.target === closeBtn || e.button !== 0) return;
        dragging = true;
        ox = e.clientX - state.x;
        oy = e.clientY - state.y;
        bar.setPointerCapture(e.pointerId);
      });
      bar.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        state.x = e.clientX - ox;
        state.y = e.clientY - oy;
        applyGeometry();
      });
      bar.addEventListener('pointerup', function (e) {
        if (!dragging) return;
        dragging = false;
        bar.releasePointerCapture(e.pointerId);
        persist();
      });
    })();

    (function resize() {
      var active = false, sx = 0, sy = 0, sw = 0, sh = 0;
      grip.addEventListener('pointerdown', function (e) {
        active = true;
        sx = e.clientX; sy = e.clientY; sw = state.w; sh = state.h;
        grip.setPointerCapture(e.pointerId);
      });
      grip.addEventListener('pointermove', function (e) {
        if (!active) return;
        state.w = clamp(sw + (e.clientX - sx), 360, window.innerWidth - 16);
        state.h = clamp(sh + (e.clientY - sy), 260, window.innerHeight - 16);
        applyGeometry();
      });
      grip.addEventListener('pointerup', function (e) {
        if (!active) return;
        active = false;
        grip.releasePointerCapture(e.pointerId);
        persist();
      });
    })();

    // Belt and braces: Unity listens on window/document for input. Cut every
    // event that originated inside the panel before it reaches the game.
    var BLOCKED = ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'wheel', 'touchstart', 'touchend', 'contextmenu'];
    BLOCKED.forEach(function (type) {
      host.addEventListener(type, function (e) {
        if (state.open) e.stopPropagation();
      }, false);
    });

    // Unity parks its own keydown handlers on window and calls preventDefault
    // freely; capture phase is the only way to be certain we see the key first.
    function isHotkey(e) {
      if (e.code === hotkey || e.key === hotkey) return true;
      // CDP/synthetic events and some layouts omit code; Insert is VK 45.
      if (hotkey === 'Insert' && (e.keyCode === 45 || e.which === 45 || e.key === 'Help')) return true;
      return false;
    }
    window.addEventListener('keydown', function (e) {
      if (isHotkey(e)) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(!state.open);
      } else if (e.key === 'Escape' && state.open) {
        e.preventDefault();
        setOpen(false);
      }
    }, true);

    // Visible fallback: if the game swallows the hotkey, the badge still opens
    // the panel. It doubles as proof the script actually ran.
    var badge = null;
    if (opts.badge !== false) {
      badge = document.createElement('div');
      badge.id = 'ofx-badge';
      badge.textContent = 'ofx';
      badge.title = 'ofx \u2014 click or press ' + hotkey;
      var bs = badge.style;
      bs.position = 'fixed';
      bs.right = '10px';
      bs.bottom = '10px';
      bs.zIndex = '2147482001';
      bs.padding = '3px 7px';
      bs.borderRadius = '6px';
      bs.border = '1px solid rgba(34,211,238,.45)';
      bs.background = 'rgba(12,15,20,.82)';
      bs.color = '#22d3ee';
      bs.font = '600 10px ui-monospace,Menlo,Consolas,monospace';
      bs.letterSpacing = '.06em';
      bs.cursor = 'pointer';
      bs.opacity = '0.55';
      bs.pointerEvents = 'auto';
      bs.userSelect = 'none';
      bs.transition = 'opacity .15s';
      badge.addEventListener('pointerenter', function () { bs.opacity = '1'; });
      badge.addEventListener('pointerleave', function () { bs.opacity = '0.55'; });
      badge.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      badge.addEventListener('click', function (e) {
        e.stopPropagation();
        setOpen(!state.open);
      });
      (document.documentElement || document.body).appendChild(badge);
    }

    window.addEventListener('resize', function () {
      state.w = Math.min(state.w, window.innerWidth - 16);
      state.h = Math.min(state.h, window.innerHeight - 16);
      applyGeometry();
    });

    restore();
    if (typeof opts.width === 'number') state.w = opts.width;
    if (typeof opts.height === 'number') state.h = opts.height;
    if (typeof opts.x === 'number') state.x = opts.x;
    if (typeof opts.y === 'number') state.y = opts.y;
    applyGeometry();
    selectTab(state.tab || (tabs.length ? tabs[0].id : null));

    var api = {
      host: host,
      badge: badge,
      addTab: addTab,
      selectTab: selectTab,
      section: section,
      toggle: toggle,
      slider: slider,
      select: select,
      keybind: keybind,
      button: button,
      label: label,
      open: function () { setOpen(true); },
      close: function () { setOpen(false); },
      toggleMenu: function () { setOpen(!state.open); },
      get isOpen() { return state.open; },
      get: function (id) { return values[id]; },
      set: function (id, value) {
        var w = null;
        for (var i = 0; i < widgets.length; i++) if (widgets[i].id === id) { w = widgets[i]; break; }
        if (!w || !w.set) return false;
        w.set(value);
        return true;
      },
      values: function () {
        var out = {};
        for (var i = 0; i < widgets.length; i++) if (widgets[i].get) out[widgets[i].id] = widgets[i].get();
        return out;
      },
      notify: toast,
      on: function (name, fn) {
        (listeners[name] = listeners[name] || []).push(fn);
        return api;
      },
      exportConfig: function () { return JSON.stringify(api.values(), null, 2); },
      importConfig: function (text) {
        var data = JSON.parse(text);
        Object.keys(data).forEach(function (k) { api.set(k, data[k]); });
        return true;
      },
    };
    return api;
  }

  window.OfxMenu = { mount: mount };
})();

/* ---- esp.js ---- */
/* ofx esp — projection overlay for Unity WebGL games.
 *
 *   const esp = OfxEsp.mount({ canvasZ: 2147482000 });
 *   esp.setCamera({ matrix: Float32Array(16), width, height, pos: {x,y,z} });
 *   esp.setEntities([{ id, name, team, hp, maxHp, pos, bones, visible }]);
 *
 * Projection convention: the 16-float matrix is a Unity Matrix4x4 as its data
 * array stores it — data[col * 4 + row], applied as M * v. Clip W is taken from
 * the bottom row, and a point with w <= 0 is behind the camera and dropped.
 */
(function () {
  'use strict';
  if (window.OfxEsp) return;

  var DEFAULTS = {
    box: true,
    name: true,
    hp: true,
    skeleton: false,
    distance: false,
    items: true,
    snapline: false,
    radar: false,
    radarRange: 120,
    theme: 'Cyan',
    opacity: 0.85,
  };

  var PALETTES = {
    Cyan:  { enemy: '#22d3ee', team: '#4ade80', item: '#facc15', text: '#e6e8ec' },
    Red:   { enemy: '#f43f5e', team: '#fb923c', item: '#facc15', text: '#e6e8ec' },
    White: { enemy: '#f4f4f5', team: '#a1a1aa', item: '#fbbf24', text: '#f4f4f5' },
    Team:  { enemy: '#f43f5e', team: '#22d3ee', item: '#facc15', text: '#e6e8ec' },
  };

  // Bone pairs for the stick figure. Missing bones are skipped, not fatal.
  var SKELETON = [
    ['head', 'neck'], ['neck', 'chest'], ['chest', 'pelvis'],
    ['neck', 'lShoulder'], ['lShoulder', 'lElbow'], ['lElbow', 'lHand'],
    ['neck', 'rShoulder'], ['rShoulder', 'rElbow'], ['rElbow', 'rHand'],
    ['pelvis', 'lHip'], ['lHip', 'lKnee'], ['lKnee', 'lFoot'],
    ['pelvis', 'rHip'], ['rHip', 'rKnee'], ['rKnee', 'rFoot'],
  ];

  function makeCanvas() {
    var cv = document.createElement('canvas');
    cv.id = 'ofx-esp';
    var s = cv.style;
    s.position = 'fixed';
    s.inset = '0';
    s.width = '100%';
    s.height = '100%';
    s.pointerEvents = 'none';
    // Ad iframes on 2v2.io inject themselves near the top of the stack; sit
    // above every one of them but below the browser's own UI layers.
    s.zIndex = '2147483300';
    s.display = 'block';
    return cv;
  }

  function project(m, x, y, z, out) {
    var cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    var cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    var cz = m[2] * x + m[6] * y + m[10] * z + m[14];
    var cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (!(cw > 0.0001)) return false;
    var inv = 1 / cw;
    out.x = (cx * inv) * 0.5 + 0.5;
    out.y = 0.5 - (cy * inv) * 0.5;
    out.z = cz * inv;
    out.w = cw;
    return out.x > -0.4 && out.x < 1.4 && out.y > -0.4 && out.y < 1.4;
  }

  function mount(opts) {
    opts = opts || {};
    var settings = Object.assign({}, DEFAULTS);
    if (opts.settings) Object.assign(settings, opts.settings);

    var canvas = makeCanvas();
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var entities = [];
    var items = [];
    var radar = [];
    var radarSelf = null;
    var camera = null;
    var running = true;
    var p0 = { x: 0, y: 0, z: 0, w: 0 };
    var p1 = { x: 0, y: 0, z: 0, w: 0 };

    function resize() {
      var w = window.innerWidth;
      var h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function palette() { return PALETTES[settings.theme] || PALETTES.Cyan; }

    function label(text, x, y, color, size) {
      ctx.font = '600 ' + (size || 11) + 'px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,.75)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }

    function drawEntity(e, W, H) {
      if (!e || !e.pos || e.screenOnly) return;
      var pal = palette();
      var head = e.bones && e.bones.head ? e.bones.head : { x: e.pos.x, y: e.pos.y + 1.7, z: e.pos.z };
      var feet = e.pos;
      if (!project(camera.matrix, head.x, head.y, head.z, p0)) return;
      if (!project(camera.matrix, feet.x, feet.y, feet.z, p1)) return;

      var x1 = p0.x * W, y1 = p0.y * H;
      var x2 = p1.x * W, y2 = p1.y * H;
      var h = Math.abs(y2 - y1);
      if (h < 4 || h > H * 1.5) return;
      var w = h * 0.34;
      var left = x1 - w / 2;
      var right = x1 + w / 2;
      var top = Math.min(y1, y2);
      var bottom = Math.max(y1, y2);
      var alive = e.visible !== false;
      var color = (e.team ? pal.team : pal.enemy);

      ctx.globalAlpha = alive ? settings.opacity : settings.opacity * 0.45;

      if (settings.snapline) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(W / 2, H);
        ctx.lineTo(x1, bottom);
        ctx.stroke();
      }

      if (settings.box) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(left) + 0.5, Math.round(top) + 0.5, Math.round(w), Math.round(h));
        ctx.globalAlpha = settings.opacity * 0.12;
        ctx.fillStyle = color;
        ctx.fillRect(left, top, w, h);
        ctx.globalAlpha = alive ? settings.opacity : settings.opacity * 0.45;
      }

      if (settings.hp && typeof e.hp === 'number') {
        var maxHp = e.maxHp || 100;
        var ratio = Math.max(0, Math.min(1, e.hp / maxHp));
        var barX = left - 5;
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(barX, top, 2.5, h);
        ctx.fillStyle = ratio > 0.55 ? '#4ade80' : ratio > 0.25 ? '#facc15' : '#f43f5e';
        ctx.fillRect(barX, top + h * (1 - ratio), 2.5, h * ratio);
      }

      if (settings.skeleton && e.bones) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var i = 0; i < SKELETON.length; i++) {
          var a = e.bones[SKELETON[i][0]];
          var b = e.bones[SKELETON[i][1]];
          if (!a || !b) continue;
          if (!project(camera.matrix, a.x, a.y, a.z, p0)) continue;
          var ax = p0.x * W, ay = p0.y * H;
          if (!project(camera.matrix, b.x, b.y, b.z, p1)) continue;
          ctx.moveTo(ax, ay);
          ctx.lineTo(p1.x * W, p1.y * H);
        }
        ctx.stroke();
      }

      if (settings.name && e.name) {
        label(String(e.name).slice(0, 24), left, top - 6, pal.text, 11);
      }
      if (settings.distance) {
        var d = e.distance;
        if (d == null && camera.pos) {
          var dx = e.pos.x - camera.pos.x, dy = e.pos.y - camera.pos.y, dz = e.pos.z - camera.pos.z;
          d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        }
        if (typeof d === 'number') label(Math.round(d) + 'm', left, bottom + 12, color, 10);
      }
      ctx.globalAlpha = 1;
    }

    function drawItem(it, W, H) {
      if (!it || !it.pos) return;
      if (!project(camera.matrix, it.pos.x, it.pos.y, it.pos.z, p0)) return;
      var pal = palette();
      var x = p0.x * W, y = p0.y * H;
      ctx.globalAlpha = settings.opacity;
      ctx.fillStyle = pal.item;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 6.2832);
      ctx.fill();
      if (it.name) label(String(it.name).slice(0, 18), x + 6, y + 4, pal.item, 10);
      ctx.globalAlpha = 1;
    }

    // Radar works with zero camera data: the netcode hands us world positions,
    // so a top-down map is drawable before any memory bridge exists.
    function drawRadar(W, H) {
      var pal = palette();
      var r = 92;
      // Left edge, lifted off the bottom: 2v2.io draws its own health bar and
      // hotbar down there and would bury the dial.
      var cx = 24 + r, cy = Math.round(H * 0.42);
      var range = Math.max(10, settings.radarRange || 120);
      var scale = r / range;
      ctx.save();
      ctx.globalAlpha = Math.min(1, settings.opacity);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 6.2832);
      ctx.fillStyle = 'rgba(8,10,14,0.62)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r / 2, 0, 6.2832);
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
      ctx.strokeStyle = 'rgba(148,163,184,0.16)';
      ctx.stroke();

      // Until the decoder has voted on a local player, centre on whoever we
      // do have so the dial still proves the feed is alive.
      var me = radarSelf || radar[0];
      var yaw = me && isFinite(me.yaw) ? me.yaw * Math.PI / 180 : 0;
      var cos = Math.cos(yaw), sin = Math.sin(yaw);

      for (var i = 0; i < radar.length; i++) {
        var e = radar[i];
        if (!me || e.id === me.id) continue;
        var dx = e.x - me.x, dz = e.z - me.z;
        var rx = dx * cos - dz * sin;
        var rf = dx * sin + dz * cos;
        var px = cx + rx * scale;
        var py = cy - rf * scale;
        if (px < cx - r || px > cx + r || py < cy - r || py > cy + r) continue;
        var d = Math.sqrt(dx * dx + dz * dz);
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, 6.2832);
        ctx.fillStyle = pal.enemy;
        ctx.fill();
        if (d > 0) label(String(Math.round(d)) + 'm', px + 6, py + 3, pal.text, 9);
      }

      if (me) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6);
        ctx.lineTo(cx - 4.5, cy + 5);
        ctx.lineTo(cx + 4.5, cy + 5);
        ctx.closePath();
        ctx.fillStyle = pal.team;
        ctx.fill();
      }
      var others = 0;
      for (var q = 0; q < radar.length; q++) if (!me || radar[q].id !== me.id) others++;
      label('radar ' + Math.round(range) + 'm \u00b7 ' + others + 'e' + (radarSelf ? '' : ' \u00b7 no self yet'), cx - r + 6, cy + r - 8, 'rgba(226,232,240,0.55)', 9);
      ctx.restore();
    }

    function frame() {
      if (!running) return;
      var W = window.innerWidth, H = window.innerHeight;
      ctx.clearRect(0, 0, W, H);
      if (settings.radar && radar.length && radarSelf) drawRadar(W, H);
      if (camera && camera.matrix && entities.length + items.length > 0) {
        for (var i = 0; i < entities.length; i++) drawEntity(entities[i], W, H);
        if (settings.items) for (var j = 0; j < items.length; j++) drawItem(items[j], W, H);
      }
      requestAnimationFrame(frame);
    }

    function attach() {
      if (!canvas.isConnected) document.documentElement.appendChild(canvas);
      resize();
      running = true;
      requestAnimationFrame(frame);
    }

    window.addEventListener('resize', resize);

    var api = {
      canvas: canvas,
      setCamera: function (cam) { camera = cam; },
      setEntities: function (list) { entities = Array.isArray(list) ? list : []; },
      setRadar: function (list, self) {
        radar = Array.isArray(list) ? list : [];
        radarSelf = self || null;
      },
      setItems: function (list) { items = Array.isArray(list) ? list : []; },
      configure: function (patch) { Object.assign(settings, patch || {}); },
      get settings() { return Object.assign({}, settings); },
      project: function (p) {
        if (!camera || !camera.matrix) return null;
        var o = { x: 0, y: 0, z: 0, w: 0 };
        if (!project(camera.matrix, p.x, p.y, p.z, o)) return null;
        return { x: o.x * window.innerWidth, y: o.y * window.innerHeight, z: o.z };
      },
      attach: attach,
      // One synchronous paint. Browsers throttle rAF for hidden or offscreen
      // tabs, so tests drive the loop by hand.
      tick: function () { frame(); },
      detach: function () { running = false; canvas.remove(); },
      __project: project,
    };
    if (opts.autoAttach !== false) attach();
    return api;
  }

  window.OfxEsp = { mount: mount };
})();

/* ---- gfx.js ---- */
/* ofx gfx — camera capture.
 *
 * There is no cheap il2cpp route on this build: the wasm exports are stripped
 * to a handful of app entry points and nothing named il2cpp_* survives, so the
 * metadata dump is the only way to reach Camera through the managed heap.
 *
 * What we do instead is watch the renderer. Unity uploads a perspective
 * matrix to WebGL every frame; one of them is the camera's view-projection.
 * We keep the recent candidates and pick whichever one projects the local
 * player (whose world position the netcode gives us) into the viewport.
 */
(function () {
  'use strict';

  var MAX_CANDIDATES = 10;

  function isPerspective(d) {
    return Math.abs(d[3]) <= 1e-4 && Math.abs(d[7]) <= 1e-4 &&
      Math.abs(Math.abs(d[11]) - 1) <= 1e-3 && Math.abs(d[15]) <= 1e-4;
  }

  function mount(opts) {
    opts = opts || {};
    var candidates = [];
    var chosen = null;
    var stats = { uploads: 0, captures: 0, picks: 0, frames: 0, patched: 0 };
    var lastUploadAt = 0;

    function capture(data) {
      stats.uploads++;
      if (!data || data.length !== 16) return;
      if (!isPerspective(data)) return;
      stats.captures++;
      lastUploadAt = performance.now();
      var copy = new Float32Array(16);
      for (var i = 0; i < 16; i++) copy[i] = data[i];
      // Cheap dedupe: the same matrix is re-uploaded every draw call.
      for (var c = 0; c < candidates.length; c++) {
        var old = candidates[c].m;
        var same = true;
        for (var j = 0; j < 16; j++) { if (Math.abs(old[j] - copy[j]) > 1e-6) { same = false; break; } }
        if (same) { candidates.splice(c, 1); break; }
      }
      candidates.push({ m: copy, at: performance.now() });
      if (candidates.length > MAX_CANDIDATES) candidates.shift();
    }

    function patch(proto) {
      if (!proto || proto.__ofxGfx) return false;
      if (typeof proto.uniformMatrix4fv !== 'function') return false;
      proto.__ofxGfx = true;
      var orig = proto.uniformMatrix4fv;
      proto.uniformMatrix4fv = function (loc, transpose, data) {
        try { capture(data); } catch (_) { /* never break the renderer */ }
        return orig.apply(this, arguments);
      };
      stats.patched++;
      return true;
    }

    patch(window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype);
    patch(window.WebGLRenderingContext && window.WebGLRenderingContext.prototype);

    function project(m, x, y, z) {
      var cx = m[0] * x + m[4] * y + m[8] * z + m[12];
      var cy = m[1] * x + m[5] * y + m[9] * z + m[13];
      var cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (!(cw > 1e-4)) return null;
      var inv = 1 / cw;
      return { x: (cx * inv) * 0.5 + 0.5, y: 0.5 - (cy * inv) * 0.5, w: cw };
    }

    // The local player sits near the middle of the view in this camera rig, so
    // the candidate that puts them closest to (0.5, 0.62) is the live one.
    function pick(self) {
      stats.frames++;
      if (!self || candidates.length === 0) return chosen;
      var best = null, bestScore = 0.55;
      for (var i = 0; i < candidates.length; i++) {
        var p = project(candidates[i].m, self.x, self.y + 1.0, self.z);
        if (!p) continue;
        if (p.x < -0.05 || p.x > 1.05 || p.y < -0.05 || p.y > 1.05) continue;
        var dx = p.x - 0.5, dy = p.y - 0.62;
        var score = Math.sqrt(dx * dx + dy * dy);
        if (best === null || score < bestScore) { best = candidates[i].m; bestScore = score; }
      }
      if (best) { chosen = best; stats.picks++; }
      return chosen;
    }

    function status(self) {
      var p = chosen && self ? project(chosen, self.x, self.y + 1, self.z) : null;
      return {
        uploads: stats.uploads, captures: stats.captures, candidates: candidates.length,
        locked: !!chosen, selfOnScreen: !!p,
        screen: p ? { x: +p.x.toFixed(3), y: +p.y.toFixed(3) } : null,
        idleMs: Math.round(performance.now() - lastUploadAt),
      };
    }

    return { pick: pick, status: status, get matrix() { return chosen; }, get candidates() { return candidates.length; } };
  }

  window.OfxGfx = { mount: mount };
})();

/* ---- net.js ---- */
/* ofx net — the data source. 2v2.io ships state over a WebSocket with a
 * hand-rolled binary framing: a packet byte, then flat records of
 *   <field id byte><type marker><value>
 * where marker 0xca is a float32, 0xcb/0xcc/0xcd/0xce are uint32 and
 * 0x00/0x01 are booleans. Field 0xff opens a record (uint32 entity id).
 *
 * Entity chain observed on the wire, per player, per packet:
 *   playerId { 0x00: motionId }
 *   motionId { 0x80: posId, 0x81: yaw, 0x83: pitch }
 *   posId    { 0x80: x, 0x81: y, 0x82: z }
 *
 * That is the whole ESP feed: positions and facing, no memory reading.
 */
(function () {
  'use strict';

  var FIELD_RECORD = 0xff;
  var MARK_F32 = 0xca;
  var MARK_U32 = { 0xcb: 1, 0xcc: 1, 0xcd: 1, 0xce: 1 };

  function parsePacket(buf) {
    var objs = [];
    var cur = null;
    var i = 1; // byte 0 is the packet kind; not needed to read records
    var n = buf.length;
    while (i < n) {
      var field = buf[i];
      if (field === FIELD_RECORD) {
        if (i + 5 > n) break;
        cur = { id: buf[i + 1] | (buf[i + 2] << 8) | (buf[i + 3] << 16) | (buf[i + 4] << 24), f: {} };
        objs.push(cur);
        i += 5;
        continue;
      }
      if (!cur) { i += 1; continue; }
      var marker = buf[i + 1];
      if (marker === MARK_F32) {
        if (i + 6 > n) break;
        cur.f[field] = floatAt(buf, i + 2);
        i += 6;
      } else if (MARK_U32[marker]) {
        if (i + 6 > n) break;
        cur.f[field] = (buf[i + 2] | (buf[i + 3] << 8) | (buf[i + 4] << 16) | (buf[i + 5] << 24)) >>> 0;
        i += 6;
      } else if (marker === 0x00 || marker === 0x01) {
        cur.f[field] = marker === 0x01;
        i += 2;
      } else {
        i += 1; // unknown marker: resync on the next byte
      }
    }
    return objs;
  }

  var scratch = new DataView(new ArrayBuffer(4));
  function floatAt(buf, off) {
    scratch.setUint8(0, buf[off]); scratch.setUint8(1, buf[off + 1]);
    scratch.setUint8(2, buf[off + 2]); scratch.setUint8(3, buf[off + 3]);
    return scratch.getFloat32(0, true);
  }

  // The message handler is installed once per page; re-mounting swaps the sink
  // so a fixed decoder can be hot-swapped without reloading the game.
  var sink = null;

  function mount(opts) {
    opts = opts || {};
    var byId = new Map();
    var selfId = 0;
    var stats = { packets: 0, parsed: 0, records: 0, failed: 0, skipped: 0, sockets: 0 };
    var onUpdate = typeof opts.onUpdate === 'function' ? opts.onUpdate : null;
    var report = typeof opts.onStats === 'function' ? opts.onStats : null;

    function isPos(o) {
      return !!o && typeof o.f[0x80] === 'number' && typeof o.f[0x81] === 'number' && typeof o.f[0x82] === 'number';
    }

    function ingest(objs) {
      stats.packets++;
      var index = new Map();
      for (var i = 0; i < objs.length; i++) index.set(objs[i].id, objs[i]);
      var seen = 0;
      for (var k = 0; k < objs.length; k++) {
        var player = objs[k];
        if (typeof player.f[0x00] !== 'number') continue;
        // Records arrive in threes: player -> motion -> position. The position
        // record also sits at motionId + 256, which is the fallback when an
        // unrelated record is interleaved.
        var motion = objs[k + 1];
        var pos = objs[k + 2];
        if (!isPos(pos)) {
          var alt = index.get((player.f[0x00] + 256) >>> 0);
          if (isPos(alt)) pos = alt;
        }
        if (!isPos(pos) || !motion) continue;
        var x = pos.f[0x80], y = pos.f[0x81], z = pos.f[0x82];
        if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') continue;
        // Guard the projection later: a NaN in a matrix spreads to everything.
        if (!isFinite(x) || !isFinite(y) || !isFinite(z)) continue;
        if (Math.abs(x) > 4000 || Math.abs(y) > 4000 || Math.abs(z) > 4000) continue;
        var ent = byId.get(player.id);
        if (!ent) {
          ent = { id: player.id, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, hits: 0, seen: 0 };
          byId.set(player.id, ent);
        }
        ent.x = x; ent.y = y; ent.z = z;
        if (typeof motion.f[0x81] === 'number') ent.yaw = motion.f[0x81];
        if (typeof motion.f[0x83] === 'number') ent.pitch = motion.f[0x83];
        ent.hits++;
        ent.seen = Date.now();
        seen++;
      }
      stats.records += seen;
      if (seen) stats.parsed++;
      // The local player is the one the server keeps sending even when no one
      // else is in scope; the most-reported id wins once we have a few packets.
      var best = 0, bestHits = 0;
      byId.forEach(function (e) { if (e.hits > bestHits) { bestHits = e.hits; best = e.id; } });
      if (best && bestHits >= 3) selfId = best;
      if (report) report(stats, selfId);
      if (onUpdate) onUpdate(list(), selfId);
    }

    function list() {
      var out = [];
      var now = Date.now();
      byId.forEach(function (e) {
        if (now - e.seen > (opts.ttlMs || 15000)) { byId.delete(e.id); return; }
        out.push({ id: e.id, x: e.x, y: e.y, z: e.z, yaw: e.yaw, pitch: e.pitch, self: e.id === selfId });
      });
      return out;
    }

    // The server sends a full update per player per tick; decoding every frame
    // of that pinned the main thread at 60pkt/s xN and showed up as input lag.
    // Positions are absolute, so dropping same-tick frames loses nothing.
    var MIN_INGEST_MS = 24;
    var lastIngest = 0;

    function handle(buf) {
      var now = performance.now();
      if (now - lastIngest < MIN_INGEST_MS) { stats.skipped++; return; }
      lastIngest = now;
      var objs;
      try { objs = parsePacket(buf); } catch (err) { stats.failed++; return; }
      if (objs.length) ingest(objs);
    }

    function toBytes(data) {
      if (data instanceof ArrayBuffer) return new Uint8Array(data);
      if (data && data.buffer instanceof ArrayBuffer) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      return null;
    }

    sink = function (u8) { handle(u8); };

    var api = {
      entities: list,
      feed: function (u8) { handle(u8); },
      get selfId() { return selfId; },
      get stats() { return stats; },
      reconfigure: function (patch) { Object.assign(opts, patch || {}); },
    };

    // Publishing the live api here, not after the hook, is what lets a patched
    // decoder take over a socket that was wrapped by an earlier load.
    window.OfxNet._api = api;
    window.OfxNet._sink = handle;
    window.OfxNet.feed = api.feed;
    window.OfxNet.entities = list;
    window.OfxNet.stats = stats;

    var Real = window.WebSocket;
    if (!Real || Real.__ofxHooked) return api;

    function Wrapped(url, protocols) {
      var ws = protocols ? new Real(url, protocols) : new Real(url);
      stats.sockets++;
      try { ws.binaryType = 'arraybuffer'; } catch (_) {}
      ws.addEventListener('message', function (ev) {
        // Resolve the sink at call time so a patched decoder can be dropped in
        // while the match is running, without re-hooking the socket.
        var fn = (window.OfxNet && window.OfxNet._sink) || sink;
        var bytes = toBytes(ev.data);
        if (bytes) { try { fn(bytes); } catch (err) { stats.failed++; } }
        else if (ev.data && typeof ev.data.arrayBuffer === 'function') {
          ev.data.arrayBuffer().then(function (ab) { handle(new Uint8Array(ab)); });
        }
      });
      return ws;
    }
    Wrapped.prototype = Real.prototype;
    Object.keys(Real).forEach(function (k) { Wrapped[k] = Real[k]; });
    Wrapped.__ofxHooked = true;
    window.WebSocket = Wrapped;

    // Unity's loader can capture the WebSocket constructor before this script
    // runs, so also tap the prototype: the first send identifies a live socket
    // and attaches our reader to it.
    var proto = Real.prototype;
    if (!proto.__ofxTap && typeof proto.send === 'function') {
      proto.__ofxTap = true;
      var origSend = proto.send;
      proto.send = function () {
        if (!this.__ofxNetBound) {
          this.__ofxNetBound = true;
          this.addEventListener('message', function (ev) {
            var fn = window.OfxNet && window.OfxNet._sink;
            var bytes = toBytes(ev.data);
            if (fn && bytes) { try { fn(bytes); } catch (err) { stats.failed++; } }
          });
        }
        return origSend.apply(this, arguments);
      };
    }

    return api;
  }

  window.OfxNet = { mount: mount, parsePacket: parsePacket };
})();

/* ---- boot.js ---- */
/* ofx boot — mounts the menu, the ESP overlay, and the bridge the feature
 * layer talks to. Runs on DOM ready; single instance.
 *
 *   window.OFX.setCamera({ matrix, pos })
 *   window.OFX.setEntities([...])
 *   window.OFX.setItems([...])
 */
(function () {
  'use strict';
  if (window.OFX && window.OFX.ready) return;
  if (!window.OfxMenu || !window.OfxEsp) {
    console.error('[ofx] menu/esp missing — build order is menu.js, esp.js, boot.js');
    return;
  }

  // A silent failure here looks identical to "the script never loaded", so
  // anything thrown during mount screams in the corner instead of vanishing.
  function fail(err) {
    var msg = String((err && err.stack) || err);
    console.error('[ofx] mount failed:', err);
    try {
      var box = document.createElement('div');
      box.id = 'ofx-fatal';
      box.textContent = 'ofx failed: ' + msg.split('\n')[0];
      box.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147482002;' +
        'max-width:70vw;padding:6px 9px;border-radius:6px;cursor:pointer;' +
        'background:rgba(60,10,15,.94);border:1px solid #f43f5e;color:#fecdd3;' +
        'font:600 11px ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap';
      box.title = msg;
      box.addEventListener('click', function () { box.remove(); });
      (document.body || document.documentElement).appendChild(box);
    } catch (_) { /* nothing left to report with */ }
  }

  function start() {
    if (window.OFX && window.OFX.ready) return;
    try {
      mountAll();
    } catch (err) {
      fail(err);
    }
  }

  function mountAll() {
    var opts = Object.assign({
      title: 'ofx',
      subtitle: '2v2.io',
      version: '0.1',
      hotkey: 'Insert',
    }, window.OFX_BOOT || {});
    var ui = window.OfxMenu.mount(opts);

    var esp = window.OfxEsp.mount();

    /* ---- combat -------------------------------------------------- */
    var combat = ui.addTab('Combat');
    ui.section(combat, 'aimbot');
    ui.toggle({ tab: combat, id: 'aim.on', label: 'Enable aimbot', value: false });
    ui.keybind({ tab: combat, id: 'aim.key', label: 'Hold key', value: 'Mouse4' });
    ui.slider({ tab: combat, id: 'aim.fov', label: 'FOV', min: 1, max: 45, value: 12, unit: '\u00b0' });
    ui.slider({ tab: combat, id: 'aim.smooth', label: 'Smoothing', min: 0.05, max: 1, step: 0.05, value: 0.35, precision: 2 });
    ui.select({ tab: combat, id: 'aim.bone', label: 'Target bone', options: ['Head', 'Chest', 'Neck', 'Pelvis'], value: 'Head' });
    ui.toggle({ tab: combat, id: 'aim.visible', label: 'Visible only', value: true, hint: 'skip occluded targets' });
    ui.section(combat, 'trigger');
    ui.toggle({ tab: combat, id: 'trigger.on', label: 'Triggerbot', value: false });
    ui.slider({ tab: combat, id: 'trigger.delay', label: 'Delay', min: 0, max: 250, step: 5, value: 45, unit: 'ms' });

    /* ---- visuals -------------------------------------------------- */
    var vis = ui.addTab('Visuals');
    ui.section(vis, 'players');
    ui.toggle({ tab: vis, id: 'esp.box', label: 'Box', value: true, hint: 'needs the camera matrix — pending' });
    ui.toggle({ tab: vis, id: 'esp.name', label: 'Name', value: true, hint: 'needs the camera matrix — pending' });
    ui.toggle({ tab: vis, id: 'esp.hp', label: 'Health bar', value: true, hint: 'needs health from memory — pending' });
    ui.toggle({ tab: vis, id: 'esp.skeleton', label: 'Skeleton', value: false, hint: 'needs bone transforms — pending' });
    ui.toggle({ tab: vis, id: 'esp.dist', label: 'Distance', value: false });
    ui.toggle({ tab: vis, id: 'esp.snapline', label: 'Snapline', value: false });
    ui.section(vis, 'radar');
    ui.toggle({ tab: vis, id: 'esp.radar', label: 'Radar (live)', value: true, hint: 'reads the game netcode' });
    ui.slider({ tab: vis, id: 'esp.range', label: 'Radar range', min: 40, max: 300, step: 10, value: 120, unit: 'm' });
    ui.label({ tab: vis, id: 'esp.net', label: 'net: waiting for a match' });
    ui.label({ tab: vis, id: 'esp.cam', label: 'cam: searching' });
    ui.section(vis, 'world');
    ui.toggle({ tab: vis, id: 'esp.items', label: 'Item ESP', value: true });
    ui.select({ tab: vis, id: 'esp.theme', label: 'Palette', options: ['Cyan', 'Red', 'White', 'Team'], value: 'Cyan' });
    ui.slider({ tab: vis, id: 'esp.opacity', label: 'Opacity', min: 0.2, max: 1, step: 0.05, value: 0.85, precision: 2 });

    /* ---- player --------------------------------------------------- */
    var player = ui.addTab('Player');
    ui.section(player, 'movement');
    ui.toggle({ tab: player, id: 'move.speed', label: 'Speed modifier', value: false });
    ui.slider({ tab: player, id: 'move.mult', label: 'Multiplier', min: 1, max: 3, step: 0.1, value: 1.4, precision: 1, unit: 'x' });
    ui.toggle({ tab: player, id: 'move.bhop', label: 'Auto bhop', value: false });
    ui.section(player, 'survival');
    ui.toggle({ tab: player, id: 'hp.lock', label: 'Health lock', value: false, hint: 'server-authoritative — visual only' });
    ui.slider({ tab: player, id: 'hp.value', label: 'Locked value', min: 1, max: 100, value: 100 });

    /* ---- config --------------------------------------------------- */
    var cfg = ui.addTab('Config');
    ui.label({ tab: cfg, id: 'cfg.profile', label: 'profile: default' });
    ui.button({ tab: cfg, id: 'cfg.copy', label: 'Copy config JSON', onClick: function () {
      var text = ui.exportConfig();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { ui.notify('config copied'); }, function () { ui.notify('clipboard blocked'); });
      } else {
        console.log(text);
        ui.notify('config logged to console');
      }
    } });
    ui.button({ tab: cfg, id: 'cfg.reset', label: 'Reset to defaults', kind: 'danger', onClick: function () {
      try { localStorage.removeItem('ofx.cheat.config.v1'); } catch (e) { /* storage blocked */ }
      location.reload();
    } });
    ui.section(cfg, 'keys');
    ui.label({ tab: cfg, id: 'cfg.k1', label: 'Insert \u2014 open / close menu' });
    ui.label({ tab: cfg, id: 'cfg.k2', label: 'Escape \u2014 close menu' });

    /* ---- esp binding ---------------------------------------------- */
    var ESP_KEYS = {
      'esp.box': 'box',
      'esp.name': 'name',
      'esp.hp': 'hp',
      'esp.skeleton': 'skeleton',
      'esp.dist': 'distance',
      'esp.snapline': 'snapline',
      'esp.items': 'items',
      'esp.radar': 'radar',
      'esp.range': 'radarRange',
      'esp.theme': 'theme',
      'esp.opacity': 'opacity',
    };
    function syncEsp() {
      var patch = {};
      for (var id in ESP_KEYS) patch[ESP_KEYS[id]] = ui.get(id);
      esp.configure(patch);
    }
    syncEsp();
    ui.on('change', function (e) {
      if (ESP_KEYS[e.id]) syncEsp();
    });

    /* ---- netcode bridge ------------------------------------------- */
    // Every position on screen comes from the wire, so this works on the live
    // game with no memory reads. Tabs that need memory stay dark until the
    // il2cpp bridge lands.
    var net = null;
    var liveSelf = null;
    var liveList = [];
    try {
      net = window.OfxNet.mount({
        onUpdate: function (list, selfId) {
          liveList = list;
          liveSelf = null;
          for (var i = 0; i < list.length; i++) if (list[i].id === selfId) liveSelf = list[i];
          esp.setRadar(list, liveSelf);
          ui.set('esp.net', list.length ? 'net: ' + (list.length - 1) + ' entities' : 'net: waiting for a match');
        },
      });
    } catch (err) {
      console.error('[ofx] net bridge failed:', err);
      ui.set('esp.net', 'net: bridge failed');
    }

    /* ---- camera bridge ------------------------------------------- */
    // Unity uploads its view-projection to WebGL every frame; gfx keeps the
    // candidates and picks the one that puts the local player on screen. No
    // il2cpp offsets needed, and it tracks the camera through every mode.
    var gfx = null;
    var camLocked = false;
    try {
      gfx = window.OfxGfx ? window.OfxGfx.mount() : null;
    } catch (err) {
      console.error('[ofx] gfx bridge failed:', err);
    }

    var camTimer = setInterval(function () {
      if (!gfx) return;
      var m = gfx.pick(liveSelf);
      if (m) {
        esp.setCamera({ matrix: m, width: window.innerWidth, height: window.innerHeight });
        if (!camLocked) {
          camLocked = true;
          ui.set('esp.cam', 'cam: locked \u00b7 ' + liveList.length + 'e');
        }
      } else if (camLocked) {
        camLocked = false;
        esp.setCamera(null);
        ui.set('esp.cam', 'cam: searching');
      }
    }, 16);

    // Unity owns the canvas context menu and F-keys; keep the panel from
    // swallowing a hotkey the moment the menu closes.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) ui.close();
    });

    window.OFX = {
      ready: true,
      ui: ui,
      esp: esp,
      diag: {
        mountedAt: Date.now(),
        hotkey: opts.hotkey,
        badge: !!ui.badge,
        host: !!document.getElementById('ofx-menu-host'),
        version: '0.1.0',
      },
      setCamera: function (cam) { esp.setCamera(cam); },
      setEntities: function (list) { esp.setEntities(list); },
      setItems: function (list) { esp.setItems(list); },
      // Console handle: OFX.cam() says whether the camera capture locked.
      cam: function () {
        var out = gfx ? gfx.status(liveSelf) : { gfx: false };
        out.entities = liveList.length;
        out.hasSelf = !!liveSelf;
        console.log('[ofx] cam', out);
        return out;
      },
      // Console handle: OFX.net() answers "is the decoder alive" in one line.
      net: function () {
        var s = net ? net.stats : null;
        var list = net ? net.entities() : [];
        var out = { version: '0.1.0', packets: s ? s.packets : 0, parsed: s ? s.parsed : 0, entities: list.length, selfId: net ? net.selfId : 0, radar: esp.settings.radar, canvas: !!esp.canvas && esp.canvas.isConnected };
        console.log('[ofx] net', out);
        return out;
      },
      version: '0.1.0',
    };
    // Ad stacks on this site append/rewrite documentElement children constantly.
    // If anything detaches the overlay, put it back rather than dying silently.
    setInterval(function () {
      try {
        var root = document.documentElement || document.body;
        if (!root) return;
        if (ui.host && !ui.host.isConnected) root.appendChild(ui.host);
        if (ui.badge && !ui.badge.isConnected) root.appendChild(ui.badge);
        if (esp.canvas && !esp.canvas.isConnected) root.appendChild(esp.canvas);
      } catch (_) { /* page tearing down */ }
    }, 2000);

    window.dispatchEvent(new CustomEvent('ofx:ready', { detail: window.OFX }));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
