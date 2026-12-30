/* Kids lighting firecrackers (zh packs). One loop:
 *   gather -> light -> fuse (everyone runs and hides) -> bang + rocket -> back -> gather ...
 *                          \-> dud -> a kid pokes it -> (wakes up: fuse) or (stays dead: back)
 * Tap = light the fuse yourself, tap a kid = jump, swipe = toss another firecracker in.
 * Kids are drawn from cached body/head sprites plus live limbs. All glows are cached sprites. */
(function (root) {
  "use strict";
  var S = root.Sprites, TAU = Math.PI * 2, INK = "#3b1315", SKIN = "#ffdcbc", CRACKERS = 18, FUSE_TIME = 2.4;
  var KIDS = [
    { coat: "#dc342d", dark: "#a81e20", trim: "#ffd888", pants: "#54242f", boot: "#7a3b22", scarf: "#ffc54d", hat: "tiger" },
    { coat: "#f4b63c", dark: "#cf8620", trim: "#fff4dc", pants: "#8a2c2c", boot: "#5b2a22", scarf: "#dc342d", hat: "buns" },
    { coat: "#f47f66", dark: "#cc5546", trim: "#fff4dc", pants: "#4e2a44", boot: "#8a3a2c", scarf: "#fff0cf", hat: "pompom" },
    { coat: "#96335a", dark: "#6d2040", trim: "#ffd888", pants: "#38263a", boot: "#4e2a20", scarf: "#ff9458", hat: "fur" }
  ];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function disc(g, x, y, r, fill, line) { g.beginPath(); g.arc(x, y, r, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } }
  function shape(g, d, fill, line) { var p = new Path2D(d); g.fillStyle = fill; g.fill(p); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(p); } return p; }

  /* ---------- Sprites. Kid units: feet at (0,0), about 118 tall. ---------- */
  function bodySprite(k) {
    return S.make(64, 62, 2.4, function (g) {
      g.translate(32, 60); g.lineJoin = "round"; g.lineCap = "round";
      var coat = shape(g, "M-12 -54C-22 -52 -27 -26 -25 -15Q0 -7 25 -15C27 -26 22 -52 12 -54Z", k.coat);
      g.save(); g.clip(coat);
      g.strokeStyle = k.dark; g.lineWidth = 1.6; g.globalAlpha = 0.75;
      [-43, -32, -22].forEach(function (y) { g.beginPath(); g.moveTo(-28, y - 2); g.quadraticCurveTo(0, y + 6, 28, y - 2); g.stroke(); });
      g.globalAlpha = 0.35; g.fillStyle = k.dark; g.beginPath(); g.ellipse(-24, -28, 11, 30, 0, 0, TAU); g.fill();
      g.restore();
      g.strokeStyle = INK; g.lineWidth = 2; g.stroke(coat);
      if (k.hat === "tiger") {
        shape(g, "M0 -44L12 -31L0 -18L-12 -31Z", "#ffd166", 1.2); g.fillStyle = "#b8181f";
        S.fuPaths(-6.5, -37.5, 13, 12).forEach(function (p) { g.fill(p); });
      } else [-41, -31, -21].forEach(function (y) { g.strokeStyle = k.trim; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-6, y); g.lineTo(6, y); g.stroke(); disc(g, 0, y, 2.4, k.trim); });
      for (var i = -5; i <= 5; i++) disc(g, i * 4.9, -12.6 + (25 - i * i) * 0.1, 4.2, k.trim); // fur hem
    });
  }
  function headSprite(k, mood) {
    return S.make(84, 88, 2.4, function (g) {
      g.translate(42, 52); g.lineJoin = "round"; g.lineCap = "round";
      if (k.hat === "tiger") [-18, 18].forEach(function (x) { disc(g, x, -25, 9, "#f59a2e", 2); disc(g, x, -25, 4.6, "#ffd9b0"); });
      if (k.hat === "buns") [-20, 20].forEach(function (x) { disc(g, x, -24, 10, "#33191a", 1.6); });
      if (k.hat === "pompom") disc(g, 0, -36, 9, "#fff4dc", 2);
      g.beginPath(); g.ellipse(0, 0, 27, 24, 0, 0, TAU); g.fillStyle = SKIN; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
      // hair or hat; the face is drawn afterwards, a little towards the facing side
      if (k.hat === "tiger") {
        shape(g, "M-28 6C-33 -40 33 -40 28 6C24 -10 14 -12 0 -12S-24 -10 -28 6Z", "#f59a2e", 2);
        g.strokeStyle = INK; g.lineWidth = 2.1; g.beginPath(); [-27, -22.5, -18].forEach(function (y) { g.moveTo(-5, y); g.lineTo(5, y); }); g.moveTo(0, -27); g.lineTo(0, -18);
        g.moveTo(-22, -16); g.lineTo(-15, -18); g.moveTo(22, -16); g.lineTo(15, -18); g.stroke();
        for (var i = -5; i <= 5; i++) disc(g, i * 5, -11.5 + i * i * 0.42, 3.3, "#fff4dc");
      } else if (k.hat === "buns") {
        shape(g, "M-28 4C-32 -34 32 -34 28 4C24 -8 20 -10 14 -10L10 -5L5 -11L0 -5L-5 -11L-10 -5L-14 -10C-20 -10 -24 -8 -28 4Z", "#33191a", 1.6);
        [-20, 20].forEach(function (x) { shape(g, "M" + x + " -16l-8 -5v10zM" + x + " -16l8 -5v10z", "#e8332c", 1.2); disc(g, x, -16, 2.6, "#ffd166"); });
      } else if (k.hat === "pompom") {
        var cap = shape(g, "M-27 -6C-28 -38 28 -38 27 -6Z", "#dc342d", 2);
        g.save(); g.clip(cap); g.strokeStyle = "#ffe3a1"; g.lineWidth = 4; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(-28, -19); g.quadraticCurveTo(0, -23, 28, -19); g.stroke(); g.restore();
        g.beginPath(); g.roundRect(-29, -13, 58, 9, 4.5); g.fillStyle = "#fff4dc"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
      } else {
        shape(g, "M-27 -8C-26 -36 26 -36 27 -8Z", "#96335a", 2);
        [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(s * 27, 4, 7.5, 16, s * 0.1, 0, TAU); g.fillStyle = "#b9835a"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(); });
        g.beginPath(); g.roundRect(-30, -17, 60, 12, 6); g.fillStyle = "#b9835a"; g.fill(); g.stroke();
        disc(g, 0, -11, 3.4, "#ffd166");
      }
      g.translate(3, 0);
      g.globalAlpha = 0.6; g.fillStyle = "#ff9a8a"; [-16, 14].forEach(function (x) { g.beginPath(); g.ellipse(x, 9, 5, 3.6, 0, 0, TAU); g.fill(); }); g.globalAlpha = 1;
      g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 2.4; g.beginPath();
      if (mood === "scared") {
        g.moveTo(-13, -1); g.lineTo(-7, 2.5); g.lineTo(-13, 6); g.moveTo(12, -1); g.lineTo(6, 2.5); g.lineTo(12, 6); g.stroke();
        g.lineWidth = 2; g.beginPath(); g.moveTo(-6, 13); g.quadraticCurveTo(-3, 9.5, 0, 13); g.quadraticCurveTo(3, 16, 6, 12.5); g.stroke();
      } else if (mood === "wow") {
        [-10, 9].forEach(function (x) { disc(g, x, 2, 5.6, "#ffffff", 1.6); disc(g, x + 1, 2, 2.6, INK); });
        g.beginPath(); g.ellipse(0, 14, 3.6, 4.6, 0, 0, TAU); g.fillStyle = "#a02a2a"; g.fill(); g.lineWidth = 1.5; g.stroke();
      } else if (mood === "laugh") {
        g.arc(-10, 4, 4.6, Math.PI * 1.1, Math.PI * 1.9); g.moveTo(13.4, 2.6); g.arc(9, 4, 4.6, Math.PI * 1.9, Math.PI * 1.1, true); g.stroke();
        g.beginPath(); g.moveTo(-7, 9.5); g.lineTo(7, 9.5); g.quadraticCurveTo(6, 19, 0, 19); g.quadraticCurveTo(-6, 19, -7, 9.5); g.fillStyle = "#a02a2a"; g.fill(); g.lineWidth = 1.6; g.stroke();
        g.beginPath(); g.ellipse(0, 16.4, 3.6, 2, 0, 0, TAU); g.fillStyle = "#ff8d85"; g.fill();
      } else {
        [-10, 9].forEach(function (x) { g.beginPath(); g.ellipse(x, 2, 3.3, 4.4, 0, 0, TAU); g.fillStyle = INK; g.fill(); disc(g, x + 1.1, 0.4, 1.3, "#ffffff"); });
        g.beginPath(); g.arc(0, 8, 5, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      }
    });
  }
  function crackerSprite() {
    return S.make(12, 26, 2, function (g) {
      var r = g.createLinearGradient(0, 0, 12, 0);
      r.addColorStop(0, "#9c1217"); r.addColorStop(0.4, "#f5443b"); r.addColorStop(1, "#b0171c");
      g.fillStyle = r; g.beginPath(); g.roundRect(1, 2, 10, 22, 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke();
      g.fillStyle = "#ffd166"; g.fillRect(1.4, 4, 9.2, 3); g.fillRect(1.4, 19, 9.2, 3);
    });
  }
  function rocketSprite() {
    return S.make(26, 74, 2.4, function (g) {
      g.lineJoin = "round";
      g.fillStyle = "#c98f52"; g.fillRect(17.5, 24, 2.6, 49);
      shape(g, "M3 24L12 4L21 24Z", "#ffd166", 1.6);
      var r = g.createLinearGradient(4, 0, 20, 0);
      r.addColorStop(0, "#a5141a"); r.addColorStop(0.4, "#f5443b"); r.addColorStop(1, "#a5141a");
      g.fillStyle = r; g.beginPath(); g.roundRect(4, 23, 16, 35, 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = "#ffd166"; g.fillRect(5, 27, 14, 3); g.fillRect(5, 51, 14, 3);
      S.fuPaths(6.5, 34.5, 11, 13).forEach(function (p) { g.fill(p); });
    });
  }
  function puffSprite() {
    return S.make(64, 64, 1, function (g) {
      var r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      r.addColorStop(0, "rgba(255,240,224,.78)"); r.addColorStop(0.5, "rgba(232,208,192,.44)"); r.addColorStop(1, "rgba(214,184,170,0)");
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    });
  }
  function markSprite(ask) {
    return S.make(24, 34, 2, function (g) {
      g.lineCap = "round"; g.lineJoin = "round";
      var p = new Path2D(ask ? "M6 10C6 2 18 2 18 9C18 15 12 14 12 21" : "M12 5V20");
      [[INK, 8.5], ["#ffd166", 5]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1]; g.stroke(p); disc(g, 12, 28.5, q[1] / 2, q[0]); });
    });
  }
  /* Courtyard behind the kids (fullscreen only): snowy roofs, lit windows, warm snow fading out under the dock. */
  function yard(W, h, line, k) {
    return S.make(W, h, 1.5, function (g) {
      function house(x, w, top) {
        g.fillStyle = "#4a1216"; g.fillRect(x - w * 0.4, top + 20 * k, w * 0.8, line - top);
        g.fillStyle = "#30090d"; g.beginPath(); g.moveTo(x - w * 0.6, top + 26 * k); g.quadraticCurveTo(x - w * 0.4, top + 20 * k, x - w * 0.3, top); g.lineTo(x + w * 0.3, top); g.quadraticCurveTo(x + w * 0.4, top + 20 * k, x + w * 0.6, top + 26 * k); g.fill();
        g.strokeStyle = "#f3d9c6"; g.lineWidth = 5 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(x - w * 0.3, top); g.lineTo(x + w * 0.3, top); g.stroke();
        [-0.2, 0.2].forEach(function (q) {
          g.fillStyle = "#ffc45e"; g.fillRect(x + w * q - 9 * k, top + 34 * k, 18 * k, 17 * k); g.strokeStyle = "#5c1a18"; g.lineWidth = 1.6 * k;
          g.strokeRect(x + w * q - 9 * k, top + 34 * k, 18 * k, 17 * k); g.beginPath(); g.moveTo(x + w * q, top + 34 * k); g.lineTo(x + w * q, top + 51 * k); g.moveTo(x + w * q - 9 * k, top + 42 * k); g.lineTo(x + w * q + 9 * k, top + 42 * k); g.stroke();
        });
        [-0.48, 0.48].forEach(function (q) { g.fillStyle = "#ef4438"; g.beginPath(); g.ellipse(x + w * q, top + 36 * k, 6 * k, 5 * k, 0, 0, TAU); g.fill(); g.fillStyle = "#ffd166"; g.fillRect(x + w * q - 3 * k, top + 40 * k, 6 * k, 2 * k); });
      }
      house(W * 0.17, 128 * k, line - 74 * k); house(W * 0.86, 118 * k, line - 66 * k); house(W * 0.52, 104 * k, line - 58 * k);
      var snow = g.createLinearGradient(0, line - 14, 0, h);
      snow.addColorStop(0, "#f7dfcd"); snow.addColorStop(0.3, "#e2ab95"); snow.addColorStop(0.55, "#8a3431"); snow.addColorStop(1, "#360b0e");
      g.fillStyle = snow; g.beginPath(); g.moveTo(0, line); g.bezierCurveTo(W * 0.25, line - 20 * k, W * 0.4, line + 10 * k, W * 0.62, line - 6 * k); g.quadraticCurveTo(W * 0.85, line - 20 * k, W, line - 2); g.lineTo(W, h); g.lineTo(0, h); g.fill();
    });
  }
  var cache = null;
  function sprites() {
    return cache || (cache = {
      body: KIDS.map(bodySprite),
      head: KIDS.map(function (k) { return { happy: headSprite(k, "happy"), scared: headSprite(k, "scared"), wow: headSprite(k, "wow"), laugh: headSprite(k, "laugh") }; }),
      cracker: crackerSprite(), rocket: rocketSprite(), puff: puffSprite(), bang: markSprite(false), ask: markSprite(true)
    });
  }

  root.Effects.register("firecracker", function (env) {
    var W = env.w, H = env.h, K = Math.min(1.3, W / 430), art = sprites(), wide = Math.max(1, W / 420);
    var ground = env.overlay ? H * 0.86 : Math.max(H * 0.5, H - env.safeBottom - 226), cx = W / 2;
    var bits = new S.Sparks(150), smoke = [], shreds = [], flashes = [], shells = [], extras = [], rocket = null;
    var st = "", t = 0, time = 0, cycle = 0, lead = 0, side = 1, prop = null, popIn = 0, wait = 0, after = 0, poker = null, press = null, hissIn = 0;
    var plan = { dud: null, wakes: null }; // tests can force the next outcome
    var scene = env.overlay ? null : yard(W, H - ground + 170 * K, 170 * K - 46 * K, K);
    var patch = S.make(200, 50, 1, function (g) {
      g.scale(1, 0.25); var r = g.createRadialGradient(100, 100, 10, 100, 100, 100);
      r.addColorStop(0, "rgba(255,244,232,.72)"); r.addColorStop(0.6, "rgba(255,238,224,.4)"); r.addColorStop(1, "rgba(255,238,224,0)"); g.fillStyle = r; g.fillRect(0, 0, 200, 200);
    });
    var kids = KIDS.map(function (spec, i) {
      return { i: i, spec: spec, x: i % 2 ? W + 70 * K : -70 * K, y: ground + (i % 2 ? 5 : -4) * K, dir: i % 2 ? -1 : 1, home: 0, tx: 0, v: 0, delay: 0, then: "", mode: "still", phase: 0, lean: 0, crouch: 0,
        sq: 0, sv: 0, j: 0, vj: 0, hands: [-25, -28, 25, -28], reach: 0, mood: "happy", mark: null, markT: 0, spot: { side: i % 2 ? 1 : -1, h: 0 }, peek: 0, flinch: 0, gone: false, hop: Math.random() * 2, shock: 0 };
    });

    /* ---------- Bangs ---------- */
    function puff(x, y, n, s) { for (var i = 0; i < n && smoke.length < 30; i++) smoke.push({ x: x + rnd(-8, 8) * K, y: y + rnd(-6, 4) * K, vx: rnd(-22, 22), vy: rnd(-46, -16), t: 0, life: rnd(1.1, 2.1), s: s * rnd(0.7, 1.2) * K }); }
    function boom(x, y, size) {
      flashes.push({ x: x, y: y, t: 0, s: size }); if (flashes.length > 8) flashes.shift();
      bits.burst(x, y, Math.round((6 + 12 * size) * env.particles) + 2, ["#fff0b8", "#ffc23d", "#ff5a3c"], 170 + 190 * size, { vy: -90, gravity: 420, size: 9 + 6 * size, life: 0.6 });
      puff(x, y, size > 0.8 ? 5 : 1, 30 + 42 * size);
      for (var i = 0, n = Math.round((3 + 12 * size) * env.particles) + 1, max = 110 * env.particles; i < n; i++) {
        if (shreds.length > max) shreds.shift();
        shreds.push({ x: x, y: y, vx: rnd(-150, 150) * (0.6 + size), vy: rnd(-330, -90) * (0.6 + size * 0.6), a: rnd(0, TAU), va: rnd(-9, 9), w: rnd(4, 8) * K, c: ["#e8332c", "#c41e22", "#ff6a55", "#ffd166"][i % 4], floor: ground + rnd(-6, 26) * K, t: 0 });
      }
      kids.forEach(function (k) {
        if (k.mode === "peek") k.flinch = Math.min(1, k.flinch + 0.25 + size * 0.5);
        else if (size > 0.4 && Math.abs(k.x - x) < 150 * K && !k.j) { startle(k, 190); k.lean = (k.x < x ? -1 : 1) * 0.16; }
      });
    }
    function startle(k, v) { k.vj = v * Math.sqrt(K); k.j = 0.01; k.sv = 5; k.shock = 0.9; note(k, "bang"); }
    function note(k, m) { k.mark = m; k.markT = 0; }
    function burstSky(x, y) {
      var n = Math.round(86 * env.particles * (0.7 + env.intensity * 0.3)), pal = env.pack.fireworks[cycle % env.pack.fireworks.length], parts = [];
      for (var i = 0; i < n; i++) { var a = i / n * TAU + rnd(-0.06, 0.06), v = (i % 3 ? rnd(150, 178) : rnd(60, 100)) * Math.min(1.1, W / 420); parts.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: pal[i % pal.length], life: rnd(1.3, 2), tw: Math.random() * TAU }); }
      shells.push({ x: x, y: y, t: 0, parts: parts }); env.haptic("burst");
      flashes.push({ x: x, y: y, t: 0, s: 1.7 });
    }
    function fuseTip() { var u = prop.fuse; return [cx + side * lerp(24, 46, u) * K, ground - (6 + 9 * Math.sin(u * 2.6)) * K]; }

    /* ---------- Story ---------- */
    function go(name) { st = name; t = 0; }
    function walk(k, x, v, delay, then) { k.mode = "go"; k.tx = x; k.v = v * wide; k.delay = delay; k.then = then; }
    function newCycle() {
      cycle++;
      var prev = lead; do lead = Math.floor(Math.random() * 4); while (cycle > 1 && lead === prev);
      side = Math.random() < 0.5 ? -1 : 1; poker = null; rocket = null;
      cx = W / 2 + rnd(-8, 8) * K;
      prop = { left: CRACKERS, rocket: true, fuse: 1, drop: 0, landed: false, dead: false, fade: 1 };
      prop.dud = plan.dud == null ? cycle > 1 && Math.random() < 0.24 : plan.dud; plan.dud = null;
      var others = kids.filter(function (k) { return k.i !== lead; }).sort(function () { return Math.random() - 0.5; }), slots = [-98, 164, -152];
      var show = [3, 3, 2, 1][Math.floor(Math.random() * 4)]; // 2-4 kids in this round
      others.forEach(function (k, n) { k.gone = n >= show; k.home = cx + side * slots[n] * K; });
      kids[lead].gone = false; kids[lead].home = cx + side * 110 * K;
      kids.forEach(function (k) {
        k.mood = "happy"; k.reach = 0;
        if (k.gone) { if (k.mode !== "peek") hide(k, 210, rnd(0, 0.4)); }
        else { enter(k); walk(k, k.home, rnd(150, 200), rnd(0, 0.5), "still"); }
      });
      go("gather");
    }
    /* Raised hiding spots lean in from the side; bring the kid back to ground level just outside the edge. */
    function enter(k) { if (k.mode === "peek") { k.x = k.spot.side < 0 ? Math.min(-6 * K, lerp(-62, 6, k.peek) * K) : W + Math.max(6 * K, lerp(62, -6, k.peek) * K); if (k.spot.h) k.x = k.spot.side < 0 ? -62 * K : W + 62 * K; k.y = ground + (k.i % 2 ? 5 : -4) * K; k.lean = 0; } }
    function hide(k, v, delay) {
      var s = Math.random() < 0.8 ? (k.x < W / 2 ? -1 : 1) : (k.x < W / 2 ? 1 : -1), h, tries = 0;
      do { h = [0, 0.15, 0.29][Math.floor(Math.random() * 3)]; if (tries++ > 4) s = -s; }
      while (tries < 14 && kids.some(function (q) { return q !== k && q.spot.side === s && q.spot.h === h && (q.mode === "peek" || q.then === "peek"); }));
      k.spot = { side: s, h: h }; k.peek = 0; k.reach = 0;
      walk(k, s < 0 ? -62 * K : W + 62 * K, v, delay, "peek");
    }
    function scatter() { kids.forEach(function (k) { if (k.mode === "peek" || k.then === "peek" && k.mode === "go") return; startle(k, rnd(130, 190)); hide(k, rnd(330, 430), rnd(0.18, 0.42)); }); }
    function ignite(quick) {
      if (st !== "gather" && st !== "light" && !(st === "dud" && !prop.dead)) return false;
      if (!prop.landed) { prop.drop = 1; prop.landed = true; }
      if (st === "dud") { prop.dud = false; prop.fuse = 0.4; } else prop.fuse = quick ? 0.6 : 1;
      var f = fuseTip(); bits.burst(f[0], f[1], 12, ["#fff0b8", "#ffc23d"], 130, { vy: -40, gravity: 200, size: 9, life: 0.5 });
      env.haptic("tick"); poker = null; scatter(); go("fuse"); return true;
    }
    function lift() { rocket = { x: cx - side * 52 * K, y: ground - 4 * K, v: 40, t: 0, top: Math.max(env.safeTop + 90, H * rnd(0.16, 0.26)), drift: rnd(-34, 34) }; prop.rocket = false; puff(rocket.x, ground, 5, 46); env.haptic("pop"); }
    function story(dt) {
      t += dt;
      var L = kids[lead], home = kids.every(function (k) { return k.gone || k.mode === "still"; });
      if (prop && !prop.landed && (prop.drop = Math.min(1, prop.drop + dt / 0.55)) === 1) { prop.landed = true; puff(cx, ground, 3, 26); }
      if (st === "gather") {
        if (home && t > 1.2 || t > 5) { go("light"); wait = rnd(2.8, 3.8); }
      } else if (st === "light") {
        // two brave attempts, pulling the hand back in between
        var u = t / wait; L.reach = u < 0.3 ? u / 0.3 * 0.7 : u < 0.45 ? 0.7 - (u - 0.3) / 0.15 * 0.6 : Math.min(1, 0.1 + (u - 0.45) / 0.45);
        L.dir = -side; L.crouch += (1 - L.crouch) * Math.min(1, dt * 7);
        if (u >= 1) ignite(false);
      } else if (st === "fuse") {
        prop.fuse -= dt / FUSE_TIME; hissIn -= dt;
        var f = fuseTip();
        if (hissIn <= 0) { hissIn = 0.035; bits.burst(f[0], f[1], 2, ["#ffffff", "#ffd76a", "#ff8a3c"], 120, { vy: -50, gravity: 260, size: 8, life: 0.4 }); if (Math.random() < 0.25) puff(f[0], f[1], 1, 18); }
        if (prop.fuse <= 0) {
          prop.fuse = 0;
          if (prop.dud) { go("dud"); puff(f[0], f[1], 4, 26); } else { go("bang"); popIn = 0; }
        }
      } else if (st === "bang") {
        if (prop.left > 0) {
          if ((popIn -= dt) <= 0) {
            popIn = rnd(0.05, 0.12); prop.left--;
            var q = slot(CRACKERS - 1 - prop.left); boom(cx + side * q[0] * K, ground + (q[1] - rnd(4, 26)) * K, prop.left ? 0.32 : 1.1);
            env.haptic(prop.left ? "pop" : "burst"); after = 0.45;
          }
        } else if (prop.rocket) { if ((after -= dt) <= 0) lift(); }
        else if (!rocket && !shells.length) { go("back"); regroup("laugh"); }
      } else if (st === "dud") dud(dt);
      else if (st === "back") {
        if (prop.dead) prop.fade = Math.max(0, prop.fade - dt);
        if (home && t > 2.6 || t > 6) newCycle();
      }
    }
    function dud(dt) {
      if (t > 0.9 && t - dt <= 0.9) kids.forEach(function (k) { k.mood = "wow"; note(k, "ask"); });
      if (!poker && t > 2.1) {
        poker = kids.filter(function (k) { return !k.gone; })[Math.floor(Math.random() * kids.filter(function (k) { return !k.gone; }).length)];
        enter(poker); walk(poker, cx + (poker.x < cx ? -1 : 1) * 88 * K, 82, 0, "still"); wait = 0;
      }
      if (poker && poker.mode === "still") {
        wait += dt; poker.dir = poker.x < cx ? 1 : -1; poker.crouch += (0.7 - poker.crouch) * Math.min(1, dt * 8);
        poker.reach = 0.5 + 0.5 * Math.sin(wait * 9); poker.mood = "wow";
        if (wait > 1.9) {
          if (plan.wakes == null ? Math.random() < 0.55 : plan.wakes) { plan.wakes = null; ignite(true); }
          else { plan.wakes = null; prop.dead = true; poker.reach = 0; go("back"); regroup("laugh"); }
        }
      }
    }
    function regroup(mood) { kids.forEach(function (k) { if (k.gone) return; k.mood = mood; if (k !== poker) { enter(k); walk(k, k.home, rnd(130, 190), rnd(0.1, 0.8), "still"); } }); }
    function slot(i) { var u = i / (CRACKERS - 1); return [24 - 62 * u, -3 + 5 * Math.sin(u * 7), (i % 2 ? 0.75 : -0.75) + Math.sin(i * 2.3) * 0.25]; }

    /* ---------- Kids ---------- */
    function pose(k) {
      if (k.mode === "go" && k.delay <= 0) { var s = Math.sin(k.phase) * 17; return [-19 - s, -36 + Math.abs(s) * 0.4, 19 - s, -36 + Math.abs(s) * 0.4]; }
      if (k.shock > 0) return [-34, -84, 34, -84];
      if (k.reach > 0 && (st === "light" || k === poker)) return [k === poker ? -24 : -25, k === poker ? -30 : -76, lerp(24, 40, k.reach), lerp(-34, -22, k.reach)];
      if (st === "light" || st === "fuse" || st === "bang" || k.mode === "peek" && st !== "dud") return [-26, -76, 26, -76];
      if (st === "back") { var c = Math.sin(time * 9 + k.i * 2) * 9; return [-33, -88 + c, 33, -88 - c]; }
      return [-25, -30, 25, -30];
    }
    function stepKid(k, dt) {
      var ease = Math.min(1, dt * 14), i;
      k.shock = Math.max(0, k.shock - dt); k.flinch = Math.max(0, k.flinch - dt * 1.6); if (k.mark && (k.markT += dt) > 1.3) k.mark = null;
      if (k.j > 0) { k.vj -= 900 * K * dt; k.j += k.vj * dt; if (k.j <= 0) { k.j = 0; k.sv = -6; } }
      k.sv += (-k.sq * 260 - k.sv * 15) * dt; k.sq = Math.max(-0.3, Math.min(0.3, k.sq + k.sv * dt));
      var lean = 0;
      if (k.mode === "go") {
        if ((k.delay -= dt) <= 0) {
          var d = k.tx - k.x, m = k.v * dt; k.dir = d < 0 ? -1 : 1; k.phase += m / K * 0.115; lean = k.dir * Math.min(0.2, k.v / wide / 2000 + 0.03);
          if (Math.abs(d) <= m) { k.x = k.tx; k.mode = k.then; k.then = ""; k.wait = rnd(0.15, 0.6); k.sv = -4; if (k.mode === "still") k.dir = k.x < cx ? 1 : -1; } else k.x += k.dir * m;
        } else k.sq += (-0.13 - k.sq) * ease; // crouch before the dash
      } else if (k.mode === "peek") {
        if ((k.wait -= dt) <= 0) k.peek += ((k.gone && st !== "gather" ? 0.8 : st === "bang" ? 0.72 : 1) * (1 - k.flinch * 0.8) - k.peek) * Math.min(1, dt * 9);
        k.dir = -k.spot.side; lean = -k.spot.side * (k.spot.h ? 0.72 : 0.2) * k.peek;
        k.x = k.spot.side < 0 ? lerp(-96, k.spot.h ? -36 : 7, k.peek) * K : W - lerp(-96, k.spot.h ? -36 : 7, k.peek) * K; k.y = ground - k.spot.h * H;
      } else if (st === "light" && k.i !== lead && !k.gone) {
        lean = -k.dir * (0.13 + 0.03 * Math.sin(time * 5 + k.i)); // leaning away, bouncing with nerves
        if (!k.j && (k.hop -= dt) <= 0) { k.hop = rnd(0.35, 0.9); k.vj = 95 * Math.sqrt(K); k.j = 0.01; }
      } else if (st === "back" || st === "gather") { if (!k.j && (k.hop -= dt) <= 0) { k.hop = rnd(0.25, st === "back" ? 0.6 : 1.8); k.vj = rnd(100, 150) * Math.sqrt(K); k.j = 0.01; } }
      k.lean += (lean - k.lean) * Math.min(1, dt * 11);
      if (!(st === "light" && k.i === lead) && !(k === poker && k.mode === "still")) k.crouch += (0 - k.crouch) * Math.min(1, dt * 12);
      var p = pose(k); for (i = 0; i < 4; i++) k.hands[i] += (p[i] - k.hands[i]) * ease;
    }
    function mood(k) {
      if (k.shock > 0.35) return "wow";
      if (st === "light") return k.i === lead ? (k.reach > 0.75 ? "scared" : "wow") : Math.sin(time * 1.7 + k.i * 2) > 0 ? "scared" : "happy";
      if (st === "fuse") return k.i % 2 ? "scared" : "wow";
      if (st === "bang") return prop.left > 0 ? "scared" : "laugh";
      return k.mood;
    }
    function limb(c, pts, w, color) {
      c.beginPath(); c.moveTo(pts[0], pts[1]); c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
      c.strokeStyle = INK; c.lineWidth = w + 3.6; c.stroke(); c.strokeStyle = color; c.lineWidth = w; c.stroke();
    }
    function arm(c, k, s, d) {
      var hx = k.hands[s < 0 ? 0 : 2], hy = k.hands[s < 0 ? 1 : 3] + d, sx = s * 15, sy = -47 + d;
      limb(c, [sx, sy, (sx + hx) / 2 + s * (hy < -60 + d ? 15 : 5), (sy + hy) / 2 + 5, hx, hy], 10, k.spec.coat);
      disc(c, hx, hy, 6.4, k.spec.scarf, 1.8);
    }
    function headAt(k) { var r = (78 - k.crouch * 15) * K, off = k.j; return [k.x + Math.sin(k.lean) * r, k.y - off - Math.cos(k.lean) * r]; }
    function drawKid(c, k) {
      if (k.x < -100 * K || k.x > W + 100 * K) return;
      var d = k.crouch * 14, run = k.mode === "go" && k.delay <= 0, sp = k.spec, bob = run ? Math.abs(Math.sin(k.phase)) * 5 : 0;
      var sy = 1 + k.sq + (run ? 0.05 * Math.cos(k.phase * 2) : 0), sx = 1 - (sy - 1) * 0.8;
      if (!(k.mode === "peek" && k.spot.h)) { c.globalAlpha = 0.26; c.fillStyle = "#2a0608"; c.beginPath(); c.ellipse(k.x, k.y + 1, 25 * K * (1 - Math.min(0.5, k.j / 120)), 6 * K, 0, 0, TAU); c.fill(); }
      c.globalAlpha = 1; c.save(); c.translate(k.x, k.y - k.j - bob * K); c.rotate(k.lean); c.scale(k.dir * sx * K, sy * K); c.lineCap = "round"; c.lineJoin = "round";
      [-1, 1].forEach(function (s) {
        var ph = Math.sin(k.phase + (s > 0 ? Math.PI : 0)), up = Math.max(0, Math.cos(k.phase + (s > 0 ? Math.PI : 0))), fx = run ? ph * 16 : s * (9 + k.crouch * 4), fy = run ? -4 - up * 11 : -4;
        limb(c, [s * 8, -17 + d, s * 8 + (run ? ph * 4 : s * k.crouch * 9), -10 + d * 0.4, fx, fy], 11, sp.pants);
        c.beginPath(); c.ellipse(fx + 2.5, fy + 0.5, 8.4, 5.2, run ? -ph * 0.35 : 0, 0, TAU); c.fillStyle = sp.boot; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
      });
      var tail = run ? [-36, -56 + Math.sin(k.phase * 2) * 6] : [-17 + Math.sin(time * 2 + k.i) * 2, -29];
      if (run) limb(c, [-8, -53 + d, -22, -48 + d - Math.cos(k.phase * 2) * 5, tail[0], tail[1] + d], 7, sp.scarf);
      c.scale(k.dir, 1); c.drawImage(art.body[k.i], -32, -60 + d, 64, 62); c.scale(k.dir, 1); // the Fu on the coat must never be mirrored
      if (!run) limb(c, [-9, -52 + d, -14, -44 + d, tail[0], tail[1] + d], 7, sp.scarf);
      var high = k.hands[1] < -60;
      if (!high) arm(c, k, -1, d);
      if (k.hands[3] >= -60) arm(c, k, 1, d);
      c.beginPath(); c.ellipse(0, -54 + d, 17, 6.4, 0, 0, TAU); c.fillStyle = sp.scarf; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
      c.save(); c.translate(0, -78 + d + (run ? Math.sin(k.phase * 2) * 1.5 : 0)); c.rotate(run ? 0.06 : Math.sin(time * 2.3 + k.i * 1.7) * 0.05); c.drawImage(art.head[k.i][mood(k)], -42, -52, 84, 88); c.restore();
      if (high) arm(c, k, -1, d);
      if (k.hands[3] < -60) arm(c, k, 1, d);
      if (k.reach > 0 && (st === "light" || k === poker)) {
        var x = k.hands[2], y = k.hands[3] + d; // incense stick (or a twig when poking a dud)
        c.strokeStyle = k === poker ? "#7a4a26" : "#d9a35c"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x - 6, y - 4); c.lineTo(x + 24, y + 11); c.stroke(); disc(c, x, y, 6.4, sp.scarf, 1.8);
        if (k !== poker) { c.globalCompositeOperation = "lighter"; S.put(c, S.spark("#ff7a3c"), x + 24, y + 11, 20 + Math.sin(time * 13) * 4, 1); c.globalCompositeOperation = "source-over"; }
      }
      c.restore(); c.globalAlpha = 1;
      if (k.mark) { var h = headAt(k), a = Math.min(1, k.markT * 8), px = Math.max(16 * K, Math.min(W - 16 * K, h[0])); c.globalAlpha = Math.min(1, (1.3 - k.markT) * 4); c.drawImage(art[k.mark], px - 11 * K, h[1] - (44 + 32 * a) * K, 22 * K, 32 * K); c.globalAlpha = 1; }
    }
    function drawProp(c) {
      if (!prop) return;
      var u = prop.drop, fall = prop.landed ? 0 : (1 - u * u) * H * 0.35, y = ground - fall, i, q;
      c.globalAlpha = prop.fade;
      if (prop.rocket) c.drawImage(art.rocket, cx - side * 52 * K - 13 * K, y - 70 * K, 26 * K, 74 * K);
      if (prop.left > 0) {
        c.save(); c.translate(cx, y); c.scale(side * K, K); c.lineCap = "round";
        c.strokeStyle = "#f0c25e"; c.lineWidth = 2; c.beginPath();
        for (i = CRACKERS - prop.left; i < CRACKERS; i++) { q = slot(i); c.lineTo(q[0], q[1] - 7); } c.stroke();
        for (i = CRACKERS - prop.left; i < CRACKERS; i++) { q = slot(i); c.save(); c.translate(q[0], q[1] - 6); c.rotate(q[2]); c.drawImage(art.cracker, -5, -5, 10, 22); c.restore(); }
        if (prop.fuse > 0) { c.strokeStyle = "#ffe9c2"; c.lineWidth = 2.4; c.beginPath(); for (i = 0; i <= 8; i++) { var w = i / 8 * prop.fuse; c.lineTo(lerp(24, 46, w), -(6 + 9 * Math.sin(w * 2.6))); } c.stroke(); }
        c.restore();
      }
      c.globalAlpha = 1;
    }

    newCycle();
    return {
      kids: kids, plan: plan, extras: extras, shells: shells,
      state: function () { return st; }, info: function () { return { state: st, cycle: cycle, lead: lead, side: side, left: prop.left, rocket: !!rocket, shreds: shreds.length, smoke: smoke.length, cx: cx, ground: ground, k: K }; },
      demo: function () { ignite(false); },
      step: function (dt) {
        time += dt; story(dt); kids.forEach(function (k) { stepKid(k, dt); }); bits.step(dt);
        var i, p;
        for (i = smoke.length - 1; i >= 0; i--) { p = smoke[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 0.8; if (p.t > p.life) smoke.splice(i, 1); }
        for (i = shreds.length - 1; i >= 0; i--) {
          p = shreds[i]; p.t += dt;
          if (p.y < p.floor) { p.vy += 380 * dt; p.vy = Math.min(p.vy, 95); p.vx *= 1 - dt * 1.5; p.x += (p.vx + Math.sin(time * 6 + p.a) * 14) * dt; p.y = Math.min(p.floor, p.y + p.vy * dt); p.a += p.va * dt; }
          if (p.t > 13) shreds.splice(i, 1);
        }
        for (i = flashes.length - 1; i >= 0; i--) if ((flashes[i].t += dt) > 0.24) flashes.splice(i, 1);
        for (i = shells.length - 1; i >= 0; i--) if ((shells[i].t += dt) > 2.1) shells.splice(i, 1);
        if (rocket) {
          rocket.t += dt; rocket.v = Math.min(H * 1.1, rocket.v + H * 1.5 * dt); rocket.y -= rocket.v * dt; rocket.x += rocket.drift * dt;
          bits.burst(rocket.x, rocket.y, 2, ["#fff0b8", "#ffb03d"], 40, { vy: 120, gravity: 120, size: 10, life: 0.45 });
          if (Math.random() < 0.5) puff(rocket.x, rocket.y + 12, 1, 20);
          if (rocket.y <= rocket.top) { burstSky(rocket.x, rocket.y); rocket = null; }
        }
        for (i = extras.length - 1; i >= 0; i--) {
          p = extras[i]; p.t += dt;
          if (!p.rest) { p.vy += 1100 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; if (p.x < 14 || p.x > W - 14) { p.vx *= -0.5; p.x = Math.max(14, Math.min(W - 14, p.x)); } if (p.y >= p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.38; p.vx *= 0.5; p.va *= 0.5; if (p.vy > -70) p.rest = true; } }
          bits.burst(p.x + Math.sin(p.a) * 14, p.y - Math.cos(p.a) * 14, Math.random() < 0.5 ? 1 : 0, ["#ffd76a", "#ff8a3c"], 60, { gravity: 200, size: 8, life: 0.3 });
          if (p.t > p.fuse) { extras.splice(i, 1); boom(p.x, p.y - 8, 0.8); env.haptic("burst"); }
        }
      },
      draw: function (c) {
        if (scene) { c.globalAlpha = 1; c.drawImage(scene, 0, ground - 170 * K, W, H - ground + 170 * K); }
        else { c.globalAlpha = 1; c.drawImage(patch, W / 2 - W * 0.6, ground - 26 * K, W * 1.2, 66 * K); }
        shreds.forEach(function (p) { c.globalAlpha = Math.min(1, (13 - p.t) / 2); c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.w * 0.3, p.w, p.w * 0.6); c.restore(); });
        kids.forEach(function (k) { if (k.i % 2 === 0) drawKid(c, k); });
        drawProp(c);
        kids.forEach(function (k) { if (k.i % 2) drawKid(c, k); });
        extras.forEach(function (p) { c.globalAlpha = 1; c.save(); c.translate(p.x, p.y - 8); c.rotate(p.a); c.scale(K, K); c.drawImage(art.cracker, -8, -17, 16, 34); c.restore(); });
        smoke.forEach(function (p) { var u = p.t / p.life; S.put(c, art.puff, p.x, p.y, p.s * (0.6 + u * 1.5), (1 - u) * 0.75); });
        c.globalAlpha = 1;
        if (rocket) c.drawImage(art.rocket, rocket.x - 13 * K, rocket.y - 70 * K, 26 * K, 74 * K);
        c.globalCompositeOperation = "lighter";
        if (st === "fuse") { var f = fuseTip(); S.put(c, S.spark("#ffc23d"), f[0], f[1], (26 + Math.sin(time * 40) * 7) * K, 1); if (env.glow) S.put(c, S.glow("#ffb03d"), f[0], f[1], 90 * K, 0.4); }
        flashes.forEach(function (p) { var u = 1 - p.t / 0.24; if (env.glow) S.put(c, S.glow("#ffcf70"), p.x, p.y, (90 + 170 * p.s) * K, u * 0.8); S.put(c, S.spark("#fff0b8"), p.x, p.y, (34 + 50 * p.s) * K * (1.3 - u * 0.4), u); });
        shells.forEach(function (s) {
          s.parts.forEach(function (p) {
            var r = 1 - s.t / p.life; if (r <= 0) return;
            for (var n = 0; n <= (env.glow ? 2 : 1); n++) { var q = Math.max(0, s.t - n * 0.05), e = (1 - Math.exp(-1.5 * q)) / 1.5; S.put(c, S.spark(p.c), s.x + p.vx * e, s.y + p.vy * e + 46 * (q - e) / 1.5, 14 * (0.55 + r * 0.45) * (1 - n * 0.22), Math.min(1, r * 1.8) * (0.85 + 0.15 * Math.sin(s.t * 14 + p.tw)) * (1 - n * 0.35)); }
          });
        });
        c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
        bits.draw(c);
      },
      pointer: function (type, x, y, vx, vy) {
        if (type === "down") {
          press = { x: x, y: y, t: time, kid: false, tossed: false };
          for (var i = kids.length - 1; i >= 0; i--) {
            var k = kids[i], h = headAt(k);
            if (Math.hypot(x - h[0], y - h[1]) < 38 * K || k.mode !== "peek" && Math.abs(x - k.x) < 26 * K && y > h[1] && y < k.y + 8) { press.kid = true; startle(k, 270); if (k.mode === "peek") k.flinch = 1; env.haptic("tick"); break; }
          }
        } else if (type === "move" && press) {
          if (!press.tossed && Math.hypot(x - press.x, y - press.y) > 44) {
            press.tossed = true; if (extras.length >= 4) return;
            var v = Math.hypot(vx, vy) || 1, q = Math.min(1, 620 / v);
            extras.push({ x: x, y: Math.min(y, ground - 20 * K), vx: vx * q, vy: Math.min(-120, vy * q), a: rnd(0, TAU), va: rnd(-11, 11), t: 0, fuse: rnd(1.1, 1.5), floor: ground + rnd(4, 18) * K, rest: false });
            env.haptic("tick");
          }
        } else if (type === "up") {
          if (press && !press.kid && !press.tossed && time - press.t < 0.6) ignite(false);
          press = null;
        }
      }
    };
  });
})(window);
