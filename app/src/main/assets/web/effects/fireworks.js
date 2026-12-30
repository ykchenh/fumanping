/* Fireworks: additive spark sprites with short trails; optional firecracker strings (zh packs). */
(function (root) {
  "use strict";
  var S = root.Sprites, TAU = Math.PI * 2;

  function crackerSprite() {
    return S.make(12, 26, 2, function (g) {
      var r = g.createLinearGradient(0, 0, 12, 0);
      r.addColorStop(0, "#8f0f14"); r.addColorStop(0.4, "#ef3b34"); r.addColorStop(1, "#a5141a");
      g.fillStyle = r; g.beginPath(); g.roundRect(1, 2, 10, 22, 2); g.fill();
      g.fillStyle = "#f0c25e"; g.fillRect(1, 4, 10, 2.4); g.fillRect(1, 19, 10, 2.4);
    });
  }
  root.Effects.register("fireworks", function (env, opt) {
    var finale = !!(opt && opt.finale), palettes = env.pack.fireworks, shells = [], wait = finale ? 0 : 0.2, launching = true, bits = new S.Sparks(140);
    var volley = 3, lastX = 0.5, buzz = 0, strings = [], unit = Math.min(1.1, Math.max(0.72, env.w / 420));

    if (env.pack.firecrackers && !finale && !env.overlay) {
      [27, env.w - 27].forEach(function (x) { strings.push({ x: x, y: env.h * 0.14, n: 13, left: 13, lit: false, t: 0, back: 0 }); });
      var cracker = crackerSprite();
    }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function pick() { return palettes[Math.floor(Math.random() * palettes.length)]; }
    function launch(x, y, big) {
      var s = { x: x, y: y, sx: x + (Math.random() - 0.5) * 60, sy: env.h + 10, t: 0, rise: rnd(0.7, 1.15), k: unit * (big || 0.55 + Math.pow(Math.random(), 1.4) * 0.75),
        pal: Math.random() < 0.25 ? pick().concat(pick()) : pick(), kind: Math.floor(Math.random() * 4), parts: null, end: 3 };
      shells.push(s);
      return s;
    }
    /* The automatic show: volleys of 3-6 shells almost on top of each other, loose singles, and short lulls, in random order.
     * Weak phones get fewer shells in the air and slightly longer gaps, never an empty sky. */
    function maxShells() { return Math.round((finale ? 13 : 10) * (0.3 + 0.7 * env.particles)); }
    function gap() {
      var g;
      if (volley > 0) { volley--; g = rnd(0.08, 0.32); }
      else {
        var r = Math.random();
        if (r < 0.22) { volley = 2 + Math.floor(Math.random() * 4); g = rnd(0.3, 0.8); }
        else if (r < 0.32 && !finale) g = rnd(1.3, 2.2);
        else g = rnd(0.3, 0.95);
      }
      return g * (finale ? 0.6 : 1) * (1.4 - 0.4 * env.particles) / env.intensity;
    }
    function autoLaunch() {
      var x; do x = rnd(0.1, 0.9); while (Math.abs(x - lastX) < 0.12);
      lastX = x; launch(env.w * x, env.h * rnd(0.1, 0.5));
    }
    function explode(s) {
      var n = Math.round((s.kind === 3 ? 40 : 60) * Math.min(1.1, 0.45 + 0.55 * s.k / unit) * env.particles * (0.7 + env.intensity * 0.3)), parts = [], i, a, v;
      for (i = 0; i < n; i++) {
        a = i / n * TAU + (Math.random() - 0.5) * 0.12;
        if (s.kind === 0) v = 150 * Math.sqrt(0.15 + Math.random() * 0.85);          // peony
        else if (s.kind === 1) v = i % 3 ? 165 + Math.random() * 14 : 82;             // double ring
        else if (s.kind === 2) { a = Math.floor(i / n * 12) / 12 * TAU; v = 60 + Math.random() * 120; } // palm
        else v = 80 + Math.random() * 80;                                            // willow
        parts.push({ vx: Math.cos(a) * v * s.k, vy: Math.sin(a) * v * s.k, drag: s.kind === 3 ? 1.1 : 1.5, g: s.kind === 3 ? 62 : 44,
          life: (s.kind === 3 ? 2.3 : 1.5) + Math.random() * 0.6, size: 11 + Math.random() * 8, c: s.pal[i % s.pal.length], tw: Math.random() * TAU });
      }
      s.parts = parts; s.t = 0; s.end = parts.reduce(function (m, p) { return Math.max(m, p.life); }, 0);
      if (s.byTouch || (finale && buzz <= 0)) { env.haptic("burst"); buzz = 0.35; }
    }
    function pos(s, p, t) {
      var k = (1 - Math.exp(-p.drag * t)) / p.drag;
      return [s.x + p.vx * k, s.y + p.vy * k + p.g * (t - k) / p.drag];
    }
    function crackle(st, dt) {
      if (st.lit) {
        st.t -= dt;
        if (st.t <= 0) {
          st.t = 0.055 + Math.random() * 0.06; st.left--;
          var y = st.y + st.left * 17;
          bits.burst(st.x, y, 9, ["#ffe9a8", "#ffb83d", "#ff4d4a"], 210, { gravity: 330, size: 11, life: 0.55 });
          env.haptic("pop");
          if (st.left <= 0) { st.lit = false; st.back = 5; }
        }
      } else if (st.left <= 0 && (st.back -= dt) <= 0) st.left = st.n;
    }
    return {
      left: 0, shells: shells, strings: strings,
      stopLaunching: function () { launching = false; },
      idle: function () { return !shells.length; },
      step: function (dt) {
        wait -= dt; buzz -= dt;
        // the midnight finale has the sky to itself; shells launched by touch do not use up the show's places
        if (launching && wait <= 0 && (finale || !env.celebrating) && shells.filter(function (s) { return !s.byTouch; }).length < maxShells()) { autoLaunch(); wait = gap(); }
        for (var i = shells.length - 1; i >= 0; i--) {
          var s = shells[i]; s.t += dt;
          if (!s.parts) { if (s.t >= s.rise) explode(s); }
          else if (s.t > s.end) shells.splice(i, 1);
        }
        strings.forEach(function (st) { crackle(st, dt); });
        bits.step(dt);
      },
      draw: function (c) {
        strings.forEach(function (st) {
          c.globalAlpha = 1; c.strokeStyle = "#8a5a1c"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(st.x, st.y - 40); c.lineTo(st.x, st.y + Math.max(0, st.left) * 17); c.stroke();
          for (var j = 0; j < st.left; j++) {
            var side = j % 2 ? 1 : -1, d = env.dpr, a = side * -0.5;
            c.setTransform(Math.cos(a) * d, Math.sin(a) * d, -Math.sin(a) * d, Math.cos(a) * d, (st.x + side * 5) * d, (st.y + j * 17) * d);
            c.drawImage(cracker, -6, -2, 12, 26);
          }
          c.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
        });
        c.globalCompositeOperation = "lighter";
        var trail = !env.glow ? 1 : shells.length > 4 ? 2 : 3; // a full sky needs less trail per spark
        shells.forEach(function (s) {
          if (!s.parts) {
            for (var q = 0; q < 6; q++) {
              var u = Math.max(0, s.t / s.rise - q * 0.035), e = 1 - Math.pow(1 - u, 1.8);
              S.put(c, S.spark("#ffd98a"), s.sx + (s.x - s.sx) * u, s.sy + (s.y - s.sy) * e, 11 - q * 1.4, 0.9 - q * 0.15);
            }
            return;
          }
          if (s.t < 0.3 && env.glow) S.put(c, S.glow(s.pal[0]), s.x, s.y, 300 * s.k, (1 - s.t / 0.3) * 0.6);
          for (var i = 0; i < s.parts.length; i++) {
            var p = s.parts[i], r = 1 - s.t / p.life;
            if (r <= 0) continue;
            var a = Math.min(1, r * 1.8) * (0.82 + 0.18 * Math.sin(s.t * 14 + p.tw)), img = S.spark(p.c), now = pos(s, p, s.t);
            S.put(c, img, now[0], now[1], p.size * (0.55 + r * 0.45), a);
            for (var k = 1; k <= trail; k++) {
              var o = pos(s, p, Math.max(0, s.t - k * 0.045)); S.put(c, img, o[0], o[1], p.size * 0.72 * (1 - k * 0.16), a * (0.62 - k * 0.14));
            }
          }
        });
        c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
        bits.draw(c);
      },
      pointer: function (type, x, y) {
        if (type !== "down") return;
        var st = strings.filter(function (q) { return Math.abs(x - q.x) < 34 && y > q.y - 40 && y < q.y + q.n * 17 + 30 && q.left > 0; })[0];
        if (st) { st.lit = true; env.haptic("tick"); return; }
        var mine = shells.filter(function (q) { return q.byTouch; });
        if (mine.length >= 6) shells.splice(shells.indexOf(mine[0]), 1); // rapid tapping: the oldest makes room
        var s = launch(x, Math.min(y, env.h * 0.7), 1.1);
        s.byTouch = true; s.rise = 0.5;
      }
    };
  });
})(window);
