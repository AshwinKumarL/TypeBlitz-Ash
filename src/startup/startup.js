// TypeBlitz two-second startup. Classic script inlined into index.html (see vite-startup.js)
// so it paints before the game bundle arrives. One clock: performance.now() - window.bootStarted.
(function () {
  'use strict';
  var screen = document.getElementById('boot-screen');
  if (!screen) return;
  var cfg = window.__TB_STARTUP || {};
  var manual = !!cfg.manual;
  var start = window.bootStarted || (window.bootStarted = performance.now());
  var reduced = cfg.reducedMotion != null ? cfg.reducedMotion
    : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---- scene choice (once per page) ----------------------------------------
  var shuffle = window.TBStartupShuffle;
  var forced = cfg.scene;
  if (!forced && cfg.dev) forced = new URLSearchParams(location.search).get('startupScene');
  var id = shuffle.IDS.indexOf(forced) >= 0 ? forced
    : shuffle.select((function () { try { return window.localStorage; } catch (e) { return null; } })());

  // ---- geometry, in the 1672 x 941 reference space --------------------------
  var W = 1672, H = 941;
  var GEO = /*__TB_SCENES__*/ null;
  var geo = GEO[id];
  var STYLE = {
    alpine:    { glow: '#ffd44a', rail: '#ffc23a', streak: '#ffc670' },
    forest:    { glow: '#7dffa0', rail: '#a6ff7a', streak: '#8fe8c0' },
    nightcity: { glow: '#ffc233', rail: '#ffb62e', streak: '#ffae3d' },
    meridian:  { glow: '#4dffe6', rail: '#3ff5d8', streak: '#5ee6dc' },
    whiteout:  { glow: '#6fdcff', rail: '#42ceff', streak: '#9fd8ff' },
    castle:    { glow: '#ffd25a', rail: '#ffc04a', streak: '#ffd9a0' },
    ember:     { glow: '#ffb53c', rail: '#ff9a24', streak: '#ffb27a' }
  }[id];
  var DASH = [[1010, 533], [975, 544], [952, 558], [950, 572], [962, 586], [987, 603], [1030, 626], [1110, 668], [1250, 742], [1400, 808], [1560, 862], [1800, 945]];
  var RAIL_L = [[-60, 658], [200, 608], [370, 590], [520, 577], [640, 560], [760, 548]];
  var RAIL_R = [[1730, 655], [1450, 608], [1250, 588], [1100, 568], [1048, 550], [1062, 530], [1100, 516]];
  var inner = geo.inner, feet = [(inner[0][0] + inner[inner.length - 1][0]) / 2, 575];
  var O = [feet[0], 505]; // centre of the opening

  // ---- DOM ------------------------------------------------------------------
  var canvas = screen.querySelector('canvas');
  var ctx = canvas.getContext('2d');
  var logo = screen.querySelector('.tb-logo');
  var part = { emblem: logo.querySelector('.sb-emblem'), word: logo.querySelector('.sb-word'), under: logo.querySelector('.sb-under') };
  var underClip = logo.querySelector('#tb-under-clip rect');
  var chrome = screen.querySelector('.tb-chrome');
  var barFill = screen.querySelector('.tb-bar i');
  var typeBox = screen.querySelector('.tb-type'), track = screen.querySelector('.tb-track');
  var done = track.children[0], cur = track.children[1], rest = track.children[2];
  var retry = document.getElementById('boot-retry');

  // ---- typing line ------------------------------------------------------------
  var TEXT = 'Type to drive.';
  var KEYS = [160, 245, 330, 410, 500, 615, 705, 790, 920, 1025, 1125, 1225, 1330, 1440];
  var typed = -1, charW = 0;
  function setTyped(n, force) {
    if (n === typed && !force) return;
    typed = n;
    done.textContent = TEXT.slice(0, n);
    cur.textContent = TEXT.charAt(n);
    rest.textContent = TEXT.slice(n + 1);
    if (!charW) charW = track.offsetWidth / TEXT.length; // monospace: one measurement
    var box = typeBox.clientWidth;
    var centre = n >= TEXT.length ? TEXT.length / 2 : n + 0.5;
    track.style.transform = 'translateX(' + Math.round(box / 2 - centre * charW) + 'px)';
  }

  // ---- artwork ------------------------------------------------------------------
  var art = {}, artOK = false, artFailed = false, loaded = 0;
  var url = cfg.assets || function (scene, layer) { return (cfg.base || './') + 'startup/' + scene + '-' + layer + '.webp'; };
  ['plate', 'arch', 'car'].forEach(function (layer) {
    var img = new Image();
    img.decoding = 'async';
    img.onload = function () { if (++loaded === 3) { artOK = true; buildLayers(); if (manual) api.seek(api.time); else wake(); } };
    img.onerror = function () { artFailed = true; artOK = false; };
    img.src = url(id, layer);
    art[layer] = img;
  });

  // ---- sizing -------------------------------------------------------------------
  var vw = 0, vh = 0, narrow = 0, wide = 0, dpr = 1, S = 1, ox = 0, oy = 0, flow, flowCtx, mask;
  function resize() {
    vw = screen.clientWidth || innerWidth; vh = screen.clientHeight || innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    S = Math.max(vw / W, vh / H);
    // Cover fit. Portrait windows bring the car in under the arch; ultrawide windows
    // keep the arch below the wordmark and lift the car clear of the bar.
    var aspect = vw / vh;
    narrow = clamp((1.25 - aspect) / 0.75);
    wide = clamp((aspect - 1.85) / 0.5);
    var focus = lerp(850, 945, clamp((W / H - aspect) / 1.2));
    ox = Math.min(0, Math.max(vw - W * S, vw / 2 - focus * S));
    oy = (vh - H * S) * lerp(0.5, 0.47, wide);
    charW = 0;
    setTyped(Math.max(0, typed), true);
  }
  // Half-resolution offscreen used for the near-field rush; the mask keeps it off the road and horizon.
  function buildLayers() {
    flow = document.createElement('canvas'); flow.width = W / 2; flow.height = H / 2;
    flowCtx = flow.getContext('2d');
    mask = document.createElement('canvas'); mask.width = flow.width; mask.height = flow.height;
    var m = mask.getContext('2d');
    var g = m.createRadialGradient(W / 4, 240, 190, W / 4, 240, 440);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000');
    m.fillStyle = g; m.fillRect(0, 210, W / 2, H / 2);
  }

  // ---- maths --------------------------------------------------------------------
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(t, a, b) { var x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function lerp(a, b, x) { return a + (b - a) * x; }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function along(pts, u) { // point at fraction u of a polyline
    var total = 0, i, seg = [];
    for (i = 1; i < pts.length; i++) { seg.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); total += seg[i - 1]; }
    var d = clamp(u) * total;
    for (i = 0; i < seg.length - 1 && d > seg[i]; i++) d -= seg[i];
    var f = seg[i] ? d / seg[i] : 0;
    return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)];
  }
  function dashX(y) {
    for (var i = 1; i < DASH.length; i++) {
      if (y <= DASH[i][1] && DASH[i][1] > DASH[i - 1][1]) return lerp(DASH[i - 1][0], DASH[i][0], clamp((y - DASH[i - 1][1]) / (DASH[i][1] - DASH[i - 1][1])));
    }
    return DASH[DASH.length - 1][0];
  }
  function line(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); }
  function glow(x, y, r, color, alpha) {
    if (alpha <= 0 || r <= 0) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, color + '00');
    ctx.globalAlpha = clamp(alpha); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1;
  }

  // ---- road and near field -----------------------------------------------------
  function nearField(t) {
    var i, p;
    flowCtx.globalCompositeOperation = 'source-over';
    flowCtx.clearRect(0, 0, flow.width, flow.height);
    for (i = 0; i < 2; i++) {
      p = (t / 260 + i / 2) % 1;
      var s = 1 + 0.05 * p, vx = 950, vy = 500;
      flowCtx.globalAlpha = i === 0 ? 1 : 1 - Math.abs(2 * p - 1);
      flowCtx.drawImage(art.plate, (vx - vx * s) / 2, (vy - vy * s) / 2, W / 2 * s, H / 2 * s);
    }
    flowCtx.globalAlpha = 1;
    flowCtx.globalCompositeOperation = 'destination-in';
    flowCtx.drawImage(mask, 0, 0);
    ctx.globalAlpha = 0.5; ctx.drawImage(flow, 0, 0, W, H); ctx.globalAlpha = 1;
  }

  function road(t) {
    var VY = 505, i, z, y0, y1;
    var travel = t * 0.0036;
    if (id === 'castle') { // cobble joints rushing toward the camera; no painted lines on this bridge
      for (i = 0; i < 16; i++) {
        z = 1 + ((i * 0.62 - travel) % 9.92 + 9.92) % 9.92;
        y0 = VY + 436 / z;
        if (y0 < 590) continue;
        var left = lerp(890, 40, clamp((y0 - 560) / 381)), right = lerp(1070, 1640, clamp((y0 - 560) / 381));
        ctx.strokeStyle = 'rgba(62,38,34,' + (0.2 * clamp((y0 - 590) / 130)) + ')';
        ctx.lineWidth = Math.max(1, (y0 - VY) * 0.022);
        line(ctx, [[left, y0 + 6], [right, y0 - 4]]); ctx.stroke();
        for (var k = 0; k < 9; k++) { // staggered stone ends
          var fx = (k + (i % 2) / 2) / 9;
          var x = lerp(left, right, fx), y2 = y0 + (y0 - VY) * 0.1;
          line(ctx, [[x, y0], [x + (x - 950) * 0.1, y2]]); ctx.stroke();
        }
      }
    } else {
      ctx.fillStyle = id === 'nightcity' || id === 'forest' || id === 'meridian' ? 'rgba(232,226,214,.86)' : 'rgba(255,240,214,.9)';
      for (i = 0; i < 11; i++) {
        z = 1 + ((i * 0.95 - travel) % 10.45 + 10.45) % 10.45;
        y0 = VY + 436 / (z + 0.34); y1 = VY + 436 / z;
        if (y0 < 536) continue;
        var p0 = [dashX(y0), y0], p1 = [dashX(y1), y1];
        var len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nx = -(p1[1] - p0[1]) / len, ny = (p1[0] - p0[0]) / len;
        var w0 = (y0 - VY) * 0.034, w1 = (y1 - VY) * 0.034;
        ctx.beginPath();
        ctx.moveTo(p0[0] + nx * w0, p0[1] + ny * w0); ctx.lineTo(p1[0] + nx * w1, p1[1] + ny * w1);
        ctx.lineTo(p1[0] - nx * w1, p1[1] - ny * w1); ctx.lineTo(p0[0] - nx * w0, p0[1] - ny * w0); ctx.fill();
      }
    }
    // asphalt / reflection streaks running out from the vanishing point
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (i = 0; i < 26; i++) {
      var u = (rnd(i) + t / (380 + 260 * rnd(i + 40))) % 1, d = u * u;
      var bx = lerp(-200, 1700, rnd(i + 7)), ax = 940 + (bx - 940) * 0.08;
      var a = [lerp(ax, bx, d), lerp(560, 960, d)], b = [lerp(ax, bx, Math.min(1.15, d * 1.45)), lerp(560, 960, Math.min(1.15, d * 1.45))];
      ctx.strokeStyle = i % 3 ? STYLE.streak : '#ffffff';
      ctx.globalAlpha = 0.17 * Math.sin(u * Math.PI); ctx.lineWidth = 1 + 5 * d;
      line(ctx, [a, b]); ctx.stroke();
    }
    // shoulder lamps streaming past, plus the two lights that run up the road edges
    [RAIL_L, RAIL_R].forEach(function (rail, side) {
      var reversed = rail.slice().reverse();
      for (i = 0; i < 4; i++) {
        var u2 = ((i / 4 + t / 900 + side * 0.11) % 1), q = u2 * u2, pt = along(reversed, q), tail = along(reversed, Math.min(1, q * 1.12 + 0.012));
        ctx.strokeStyle = STYLE.rail; ctx.globalAlpha = 0.75 * Math.min(1, u2 * 3); ctx.lineWidth = 2 + 9 * q;
        line(ctx, [pt, tail]); ctx.stroke();
      }
      var run = ease(t, 260, 560);
      if (run > 0 && run < 1) {
        var head = along(rail, run), trail = [];
        for (i = 0; i <= 8; i++) trail.push(along(rail, Math.max(0, run - 0.34 + 0.34 * i / 8)));
        ctx.globalAlpha = 0.9; ctx.strokeStyle = STYLE.glow; ctx.lineWidth = 8 * (1 - run) + 3; line(ctx, trail); ctx.stroke();
        glow(head[0], head[1], 46 * (1 - run * 0.6), STYLE.glow, 0.95);
      }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---- map signatures (behind the arch) ----------------------------------------
  var signature = {
    alpine: function (t) { // cloud shadow crossing the meadow
      var x = -250 + t * 0.34;
      ctx.save(); ctx.translate(x, 500); ctx.scale(1, 0.24);
      ctx.globalCompositeOperation = 'multiply';
      glow(0, 0, 330, '#3c5f7a', 0.6); ctx.restore();
    },
    forest: function (t) { // canopy light shaft
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      var a = 0.1 + 0.2 * Math.sin(Math.PI * ease(t, 300, 1500));
      ctx.translate(1290, -40); ctx.rotate(0.5);
      var g = ctx.createLinearGradient(-90, 0, 90, 0);
      g.addColorStop(0, 'rgba(255,240,170,0)'); g.addColorStop(0.5, 'rgba(255,240,170,' + a + ')'); g.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = g; ctx.fillRect(-90, 0, 180, 700); ctx.restore();
    },
    nightcity: function (t) { // window glimmers
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 14; i++) glow(i % 2 ? 40 + rnd(i) * 250 : 1300 + rnd(i) * 340, 140 + rnd(i + 3) * 330, 12, '#ffd27a', 0.5 * Math.max(0, Math.sin(t / 170 + i * 2.2)));
      ctx.globalCompositeOperation = 'source-over';
    },
    meridian: function (t) { // one lighthouse beam sweeping behind the logo, and surf
      var a = Math.PI - 0.22 + 0.62 * ease(t, 150, 1750);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(1437, 121); ctx.rotate(a);
      var g = ctx.createLinearGradient(0, 0, 820, 0);
      g.addColorStop(0, 'rgba(255,222,160,.42)'); g.addColorStop(1, 'rgba(255,222,160,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(820, -78); ctx.lineTo(820, 78); ctx.lineTo(0, 7); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#e8fbff';
      for (var i = 0; i < 70; i++) {
        var u = (rnd(i) + t / 950) % 1, x = 140 + rnd(i + 9) * 230 + (rnd(i + 2) - 0.5) * 150 * u, y = 560 - Math.sin(u * Math.PI) * (40 + 90 * rnd(i + 5));
        ctx.globalAlpha = 0.75 * (1 - u); ctx.fillRect(x, y, 2 + 3 * rnd(i + 1), 2 + 3 * rnd(i + 1));
      }
      ctx.globalAlpha = 1;
    },
    whiteout: function (t) { // aurora drifting
      ctx.globalCompositeOperation = 'screen';
      var c = ['#2dffa8', '#a85cff', '#2dffa8', '#a85cff'], x = [300, 620, 1170, 1440];
      for (var i = 0; i < 4; i++) {
        ctx.save(); ctx.translate(x[i] + 90 * Math.sin(t / 520 + i * 1.7), 110); ctx.rotate(-0.5); ctx.scale(0.42, 1);
        glow(0, 0, 210 + 30 * Math.sin(t / 310 + i), c[i], 0.3 + 0.12 * Math.sin(t / 240 + i * 2)); ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
    },
    castle: function (t) { // pennants, river shimmer, lanterns lighting in pairs
      // redraw each pennant in vertical slices with a travelling wave
      [[1420, 14, 140, 52], [1214, 290, 56, 30], [1318, 178, 40, 30], [1594, 134, 60, 34]].forEach(function (f, n) {
        var slices = 12, sw = f[2] / slices, i, dy;
        for (i = 1; i < slices; i++) {
          dy = Math.sin(t / 110 - i * 0.65 + n) * 5 * (i / slices);
          ctx.drawImage(art.plate, f[0] + i * sw, f[1], sw + 1, f[3], f[0] + i * sw, f[1] + dy, sw + 1, f[3]);
        }
      });
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ffe6b0';
      for (var i = 0; i < 40; i++) {
        var a = Math.max(0, Math.sin(t / 130 + i * 2.6)) * 0.75;
        ctx.globalAlpha = a; ctx.fillRect(160 + rnd(i) * 430 + t * 0.02, 556 + rnd(i + 11) * 30, 10 + 14 * rnd(i + 4), 2);
      }
      ctx.globalAlpha = 1;
      var pairs = [[[145, 527], [1571, 522]], [[525, 525], [1276, 525]], [[636, 532], [1192, 541]]];
      pairs.forEach(function (pair, n) {
        var on = ease(t, 500 + n * 230, 620 + n * 230);
        pair.forEach(function (p) { glow(p[0], p[1], 95 - n * 18, '#ffb235', 0.7 * on); });
      });
      ctx.globalCompositeOperation = 'source-over';
    },
    ember: function (t) { // Suncoil tower flash
      ctx.globalCompositeOperation = 'lighter';
      var f = Math.sin(Math.PI * ease(t, 520, 1000));
      glow(1478, 112, 70 + 90 * f, '#ffd38a', 0.25 + 0.55 * f);
      ctx.globalAlpha = 0.7 * f; ctx.fillStyle = '#fff3cf'; ctx.fillRect(1471, 150, 7, 300); ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }[id];

  // ---- weather / particles (in front of the car) --------------------------------
  function weather(t, carBox) {
    var i, u;
    if (id === 'forest') {
      ctx.strokeStyle = '#cfeee6'; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.34; ctx.beginPath();
      for (i = 0; i < 150; i++) {
        var y = ((rnd(i) * 1100 + t * (1.5 + rnd(i + 2))) % 1100) - 80, x = (rnd(i + 5) * 1900 - y * 0.22 + 100) % 1900 - 100;
        ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 30);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    if ((id === 'forest' || id === 'ember') && carBox) { // tyre spray or dust off the rear wheels
      ctx.fillStyle = id === 'forest' ? '#e4f4f2' : '#f0a070';
      for (i = 0; i < 90; i++) {
        u = (rnd(i) + t / 330) % 1;
        var side = i % 2 ? 1 : -1;
        var px = carBox.cx + side * carBox.w * (0.4 + 0.34 * u * rnd(i + 3)), py = carBox.bottom - carBox.h * 0.06 + u * 70 * rnd(i + 8) - Math.sin(u * Math.PI) * 26;
        ctx.globalAlpha = 0.5 * (1 - u) * carBox.alpha; var r = 1.5 + 5 * u * rnd(i + 1);
        ctx.beginPath(); ctx.arc(px, py, r, 0, 6.29); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (id === 'whiteout') {
      ctx.fillStyle = '#eef8ff';
      for (i = 0; i < 130; i++) {
        u = (rnd(i) + t / (1500 - 700 * rnd(i + 1))) % 1;
        var dx = rnd(i + 2) * 2000 - 100 - 260 * u, dy = u * 1000 - 30;
        ctx.globalAlpha = 0.35 + 0.45 * rnd(i + 3); var s = 1 + 2.6 * rnd(i + 4) * (0.4 + u);
        ctx.fillRect(dx, dy, s, s);
      }
      ctx.globalAlpha = 1;
    }
    if (id === 'alpine') { // meadow flowers whipping past at the verges
      for (i = 0; i < 44; i++) {
        u = (rnd(i) + t / 620) % 1;
        var lr = i % 2 ? 1 : -1, q = u * u;
        var fx = 940 + lr * (470 + q * 620 * (0.6 + rnd(i + 2))), fy = 532 + q * 70 * rnd(i + 6);
        ctx.globalAlpha = 0.9 * Math.min(1, u * 3); ctx.fillStyle = i % 5 ? '#ffd72e' : '#fff6a0';
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.atan2(fy - 500, fx - 940)); ctx.fillRect(-2 - 14 * q, -1 - 2 * q, 4 + 28 * q, 2 + 4 * q); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    if (id === 'meridian' && carBox) glow(carBox.cx, carBox.bottom + 40, 210, '#ff2a2a', 0.14 * carBox.alpha);
  }

  // ---- arch and opening ---------------------------------------------------------
  function archMatrix(t, rim) { // scale grows about the road base; the reveal then scales about the opening
    var grow = 0.05 * ease(t, 260, 520) + 0.07 * ease(t, 520, 1050) + 0.16 * ease(t, 1050, 1440) + 0.07 * ease(t, 1440, 1760);
    var A = 1 + grow * (id === 'castle' ? 0.55 : 1); // the tall heraldic gate must stay clear of the wordmark
    // opening centre after camera growth
    var cx = O[0], cy = feet[1] + (O[1] - feet[1]) * A;
    return { s: A * rim, x: cx - O[0] * A * rim, y: cy - O[1] * A * rim, cx: cx, cy: cy, A: A };
  }
  function revealScale(t, m) { // how far the opening must grow to swallow the farthest viewport corner
    var a = clamp((t - 1760) / 240);
    if (!a) return 1;
    var corners = [[-ox / S, -oy / S], [(vw - ox) / S, -oy / S], [-ox / S, (vh - oy) / S], [(vw - ox) / S, (vh - oy) / S]];
    var need = 1, pts = inner.map(function (p) { return [p[0] * m.s + m.x - m.cx, p[1] * m.s + m.y - m.cy]; });
    corners.forEach(function (c) {
      var dx = c[0] - m.cx, dy = c[1] - m.cy;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], q = pts[(i + 1) % pts.length];
        var nx = q[1] - p[1], ny = p[0] - q[0], off = nx * p[0] + ny * p[1];
        if (off < 0) { nx = -nx; ny = -ny; off = -off; }
        if (off) need = Math.max(need, (nx * dx + ny * dy) / off);
      }
    });
    return Math.pow(need * 1.1, Math.pow(a, 1.35));
  }
  function arch(t, m, ready) {
    var g = geo.arch, i;
    ctx.save(); ctx.translate(m.x, m.y); ctx.scale(m.s, m.s);
    ctx.drawImage(art.arch, g[0], g[1], g[2], g[3]);
    // rim: dimmed at first, then lights climb from both feet to the crown
    var rim = inner.map(function (p) { return [O[0] + (p[0] - O[0]) * 1.045, O[1] + (p[1] - O[1]) * 1.06]; });
    var half = Math.floor(rim.length / 2);
    var lit = ease(t, 1050, 1440);
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    [rim.slice(0, half + 1), rim.slice(half).reverse()].forEach(function (side) {
      var pts = [], unlit = [];
      for (i = 0; i <= 12; i++) { pts.push(along(side, lit * i / 12)); unlit.push(along(side, lit + (1 - lit) * i / 12)); }
      if (lit < 1) { ctx.strokeStyle = 'rgba(16,24,44,.13)'; ctx.lineWidth = 13; line(ctx, unlit); ctx.stroke(); }
      if (lit > 0 && t < 2000) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = STYLE.glow; ctx.globalAlpha = 0.28; ctx.lineWidth = 24; line(ctx, pts); ctx.stroke();
        ctx.globalAlpha = 0.42; ctx.lineWidth = 7; line(ctx, pts); ctx.stroke();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (lit < 1) glow(pts[12][0], pts[12][1], 42, STYLE.glow, 0.95);
      }
    });
    if (ready && t >= 1440) { // crown lights once the destination is really ready
      ctx.globalCompositeOperation = 'lighter';
      var top = rim[half], pulse = ease(t, 1440, 1530) * (1 - 0.55 * ease(t, 1560, 1760));
      glow(top[0], top[1], 80, STYLE.glow, pulse * 0.85);
      if (id === 'castle') glow(944, 318, 60, '#fff0b0', pulse);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  // ---- one frame --------------------------------------------------------------
  function draw(t, real, ready) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * S, 0, 0, dpr * S, dpr * ox, dpr * oy);
    var move = reduced ? 1000 : real;        // world keeps moving while holding at the gate
    var pose = reduced ? 1000 : t;
    var m = archMatrix(pose, 1), R = reduced ? 1 : revealScale(t, m), am = R > 1 ? archMatrix(pose, R) : m;

    // camera: a gentle push toward the gate; distant scenery barely moves
    var z = 1 + 0.018 * ease(pose, 260, 1050) + 0.035 * ease(pose, 1050, 1760);
    ctx.save();
    ctx.translate(950, 500); ctx.scale(z, z); ctx.translate(-950, -500);
    ctx.drawImage(art.plate, 0, 0, W, H);
    if (!reduced) nearField(move);
    road(move);
    signature(move);
    ctx.restore();
    arch(pose, am, ready);

    // destination opening: cut the real page through the art
    if (R > 1) {
      var hole = inner.map(function (p) { return [p[0] * am.s + am.x, p[1] * am.s + am.y]; });
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'; line(ctx, hole); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = STYLE.glow; ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.5 * (1 - ease(t, 1860, 2000)); ctx.lineWidth = 12 + 10 * (R - 1); line(ctx, hole); ctx.stroke(); ctx.restore();
    }

    // car
    var c = geo.car, shift = ease(pose, 520, 1050), go = reduced ? 0 : ease(t, 1600, 1900);
    var bob = reduced ? 0 : Math.sin(move / 55) * 1.4 + Math.sin(move / 190) * 1.6;
    var sway = reduced ? 0 : Math.sin(move / 260) * 4;
    var cx = c[0] + c[2] / 2 + sway + 34 * shift + 265 * narrow, bottom = c[1] + c[3] + bob - 16 * shift - 70 * wide;
    var scale = (1.015 - 0.055 * shift) * (1 - 0.68 * go) * (1 - 0.3 * narrow) * (1 - 0.08 * wide);
    cx = lerp(cx, am.cx, go); bottom = lerp(bottom, am.cy + 62, go);
    var alpha = 1 - ease(t, 1780, 1900);
    var box = { cx: cx, bottom: bottom, w: c[2] * scale, h: c[3] * scale, alpha: alpha };
    if (alpha > 0) {
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, bottom); ctx.scale(scale, scale);
      ctx.save(); ctx.translate(26, -24); ctx.scale(1, 0.2); // contact shadow
      glow(0, 0, 300, '#05070d', 0.9 * alpha); glow(0, 0, 230, '#05070d', 0.85 * alpha); ctx.restore();
      ctx.globalAlpha = alpha;
      ctx.drawImage(art.car, -c[2] / 2, -c[3], c[2], c[3]);
      ctx.globalCompositeOperation = 'lighter';
      glow(-136, -118, 70, '#ff2a1a', 0.22 * alpha); glow(122, -118, 70, '#ff2a1a', 0.22 * alpha);
      if (id === 'nightcity') glow(-260 + (move * 0.55) % 620, -190, 170, '#ffb347', 0.16 * alpha); // streetlight pool gliding over the body
      ctx.restore();
      var streak = Math.sin(Math.PI * clamp((t - 1610) / 260));
      if (streak > 0 && !reduced) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        [-130, 122].forEach(function (dx) {
          var x = cx + dx * scale, y = bottom - 117 * scale;
          var g = ctx.createLinearGradient(x, y, x + (x - am.cx) * 0.55, y + 90);
          g.addColorStop(0, 'rgba(255,60,40,.9)'); g.addColorStop(1, 'rgba(255,60,40,0)');
          ctx.strokeStyle = g; ctx.globalAlpha = streak * alpha; ctx.lineWidth = 7 * scale + 2;
          line(ctx, [[x, y], [x + (x - am.cx) * 0.55, y + 90 * streak]]); ctx.stroke();
        });
        ctx.restore();
      }
    }
    if (R <= 1) weather(move, box);
    else { ctx.save(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.rect(-W, -H, W * 3, H * 3); var h2 = inner.map(function (p) { return [p[0] * am.s + am.x, p[1] * am.s + am.y]; }); ctx.moveTo(h2[0][0], h2[0][1]); for (var i = 1; i < h2.length; i++) ctx.lineTo(h2[i][0], h2[i][1]); ctx.closePath(); ctx.clip('evenodd'); weather(move, null); ctx.restore(); }
  }

  var shown = 0.06;
  function chromeFrame(t, ready, dt) {
    var e = reduced ? 1 : ease(t, 100, 260), w = reduced ? 1 : ease(t, 150, 270), u = reduced ? 1 : ease(t, 190, 330);
    part.emblem.style.opacity = e; part.emblem.style.transform = 'translateX(' + (-70 * (1 - e)) + 'px)';
    part.word.style.opacity = w; part.word.style.transform = 'translateY(' + (9 * (1 - w)) + 'px)';
    part.under.style.opacity = u > 0 ? 1 : 0;
    underClip.setAttribute('x', 1240 - 560 * u); underClip.setAttribute('width', 560 * u);
    var n = 0; while (n < KEYS.length && t >= KEYS[n]) n++;
    setTyped(reduced ? TEXT.length : n);
    typeBox.classList.toggle('tb-flash', t >= 1440 && t < 1600);
    chrome.style.opacity = 1 - ease(t, 1600, 1760);

    // Bar: real milestones with a small creep under each cap; full only once the destination is ready.
    var cap = ready && t >= 1440 ? 1 : MILESTONE[stage] + Math.min(0.14, t / 9000);
    cap = Math.min(cap, ready && t >= 1440 ? 1 : 0.93);
    shown = Math.max(shown, manual ? cap : shown + (cap - shown) * Math.min(1, dt / (cap === 1 ? 45 : 140)));
    if (ready && t >= 1600) shown = 1;
    barFill.style.transform = 'scaleX(' + shown.toFixed(4) + ')';
  }

  // ---- clock and readiness ------------------------------------------------------
  var MILESTONE = { markup: 0.18, module: 0.45, game: 0.68 }, stage = 'markup';
  var readyAt = null, finished = false, raf = 0, last = 0, exitAt = null, hiddenSince = false;
  function now() { return performance.now() - start; }
  // Story time: identical to real time when ready by 1600; otherwise holds at the gate,
  // then plays the final 400 ms exactly once.
  function storyTime(real) {
    if (readyAt !== null && readyAt <= 1600) return real;
    if (real < 1599) return real;
    return readyAt === null ? 1599 : 1600 + (real - readyAt);
  }

  function frame() {
    raf = 0;
    if (finished || manual) return;
    var real = now(), dt = last ? real - last : 16;
    last = real;
    var ready = readyAt !== null, t = storyTime(real);
    if (ready && hiddenSince && real > 2000) return fadeOut(120); // came back from a hidden tab
    // Reduced motion, missing art: brand, bar and text, then a short fade with no added wait.
    var plain = !artOK;
    if (ready && exitAt === null && (reduced && real >= 500 || plain && real >= 1600)) exitAt = real;
    if (exitAt !== null) return fadeOut(200);
    render(t, real, ready, dt);
    if (ready && !reduced && !plain && t >= 2000) return finish();
    raf = requestAnimationFrame(frame);
  }
  function render(t, real, ready, dt) {
    chromeFrame(reduced ? Math.min(real, 1599) : t, ready, dt);
    if (artOK) { screen.classList.add('tb-art'); draw(Math.min(t, 2000), real, ready); }
  }
  function wake() { if (!raf && !finished && !manual) raf = requestAnimationFrame(frame); }

  var fading = false;
  function fadeOut(ms) {
    if (fading) return;
    fading = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0; shown = 1; barFill.style.transform = 'scaleX(1)';
    screen.style.pointerEvents = 'none';
    screen.style.transition = 'opacity ' + ms + 'ms linear';
    screen.style.opacity = '0';
    setTimeout(finish, ms);
  }
  function finish() {
    if (finished) return;
    finished = true;
    if (raf) cancelAnimationFrame(raf);
    clearTimeout(retryTimer);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibility);
    screen.remove();
    canvas.width = canvas.height = 0;
    art = flow = mask = null;
    api.removedAt = now();
    if (cfg.onDone) cfg.onDone(api.removedAt);
  }

  function onResize() { if (finished) return; resize(); if (manual) api.seek(api.time); else wake(); }
  function onVisibility() { if (document.hidden) hiddenSince = true; else { last = 0; wake(); } }
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);
  var retryTimer = manual ? 0 : setTimeout(function () { if (!finished && readyAt === null) retry.hidden = false; }, 20000);

  var api = window.TBStartup = {
    scene: id, readyAt: null, removedAt: null, time: 0,
    milestone: function (name) { if (MILESTONE[name] > MILESTONE[stage]) stage = name; },
    ready: function () {
      if (readyAt !== null || finished) return;
      readyAt = now(); api.readyAt = readyAt; retry.hidden = true;
      // A hidden tab gets no animation frames: never leave a usable app behind the overlay.
      if (document.hidden) { finish(); return; }
      wake();
    },
    fail: function () { if (!finished && readyAt === null) retry.hidden = false; },
    // Deterministic preview clock: draw the exact frame for a given time.
    seek: function (time, readyTime) {
      if (finished) return;
      api.time = time;
      if (readyTime !== undefined) readyAt = readyTime;
      var ready = readyAt !== null && readyAt <= time;
      var keep = readyAt; if (!ready) readyAt = null;
      var t = storyTime(time);
      shown = 0.06;
      render(t, time, ready, 16);
      readyAt = keep;
    },
    artReady: function () { return artOK; },
    artFailed: function () { return artFailed; }
  };

  // Building the 3D game blocks the main thread, so let the scene reach the screen first.
  // Never waits longer than 350 ms (slow or missing art, hidden tab).
  window.bootAfterPaint = function (fn) {
    var ran = false;
    function go() { if (!ran) { ran = true; clearTimeout(cap); fn(); } }
    var cap = setTimeout(go, 350);
    (function wait() {
      if (ran) return;
      if (artFailed) return go();
      if (screen.classList.contains('tb-art')) return requestAnimationFrame(function () { setTimeout(go, 0); });
      requestAnimationFrame(wait);
    })();
  };

  // game.js calls these; anything queued before this script ran is honoured.
  window.bootReady = api.ready;
  window.bootFailed = api.fail;
  window.bootProgress = api.milestone;

  resize();
  setTyped(0, true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!finished) { charW = 0; setTyped(Math.max(0, typed), true); } });
  chromeFrame(0, false, 16);
  wake();
})();
