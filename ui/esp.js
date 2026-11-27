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