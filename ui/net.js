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
