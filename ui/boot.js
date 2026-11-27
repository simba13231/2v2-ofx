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