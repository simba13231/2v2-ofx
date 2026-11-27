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