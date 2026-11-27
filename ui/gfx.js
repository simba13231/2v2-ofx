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
