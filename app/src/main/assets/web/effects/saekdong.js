/* Obangsaek kites (ko): five silk ribbons and shield kites; swipes send gusts through both. */
(function (root) {
  "use strict";
  var S = root.Sprites, TAU = Math.PI * 2, FIVE = ["#2f6fbd", "#c9343a", "#f2c14e", "#f7f4ea", "#2b376b"];
  function kite(i) {
    var a = FIVE[i % 5], b = FIVE[(i + 2) % 5];
    return S.make(76, 100, 2, function (g) {
      g.fillStyle = "#fbf8ee"; g.fillRect(4, 4, 68, 88);
      g.fillStyle = a; g.fillRect(4, 4, 68, 22); g.fillStyle = b; g.beginPath(); g.moveTo(4, 92); g.lineTo(38, 58); g.lineTo(72, 92); g.fill();
      FIVE.forEach(function (c, k) { g.fillStyle = c; g.fillRect(4 + k * 13.6, 26, 13.6, 5); });
      g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(38, 48, 12, 0, TAU); g.fill(); g.globalCompositeOperation = "source-over";
      g.strokeStyle = "#8d6b3a"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(4, 4); g.lineTo(30, 39); g.moveTo(46, 57); g.lineTo(72, 92); g.moveTo(72, 4); g.lineTo(46, 39); g.moveTo(30, 57); g.lineTo(4, 92); g.moveTo(38, 4); g.lineTo(38, 36); g.moveTo(38, 60); g.lineTo(38, 92); g.stroke();
      g.strokeStyle = "#e9dcb8"; g.strokeRect(4, 4, 68, 88); g.strokeStyle = "#d8b765"; g.beginPath(); g.arc(38, 48, 12.6, 0, TAU); g.stroke();
    });
  }
  root.Effects.register("saekdong", function (env) {
    var W = env.w, H = env.h, time = 0, waves = [], dust = new S.Sparks(110), N = 26, last = -1, auto = 2, k = Math.min(1.2, W / 390);
    var mid = H * (env.overlay ? 0.6 : 0.56), kites = [[0.24, 0.2, 0.95], [0.72, 0.15, 1.1], [0.5, 0.36, 0.78]].map(function (q, i) {
      return { hx: W * q[0], hy: H * q[1] + env.safeTop, x: W * q[0], y: H * q[1] + env.safeTop, vx: 0, vy: 0, s: q[2] * k, img: kite(i), ph: i * 2.1 };
    });
    function lift(x, row) {
      var y = Math.sin(x / W * 5 + time * 1.1 + row * 0.35) * 16 + Math.sin(x / W * 11 - time * 1.7 + row) * 5;
      for (var i = 0; i < waves.length; i++) { var w = waves[i], d = Math.abs(Math.abs(x - w.x) - w.t * 330) / 62; if (d < 1) y += w.p * Math.cos(d * Math.PI / 2) * Math.cos(d * Math.PI / 2) * (1 - w.t / 1.8); }
      return y;
    }
    function gust(x, vx, vy, power) { waves.push({ x: x, t: 0, p: power * (vy > 0 ? 1 : -1) }); if (waves.length > 5) waves.shift(); }
    return {
      kites: kites, usesTilt: false,
      step: function (dt) {
        time += dt; dust.step(dt); auto -= dt;
        if (auto <= 0) { auto = 4 + Math.random() * 3; gust(Math.random() * W, 0, -1, 30);
          if (env.auto) { // nobody is swiping: a breeze carries the kites sideways and they swing back
            var dir = Math.random() < 0.5 ? -1 : 1, from = dir > 0 ? 0 : W;
            kites.forEach(function (q) { q.vx += dir * (150 + Math.random() * 130); q.vy -= 40 + Math.random() * 90; });
            dust.burst(from + dir * W * 0.2, mid - 40, 8, FIVE.slice(0, 4), 70, { gravity: 20, size: 9, vx: dir * 130 });
          }
        }
        for (var i = waves.length - 1; i >= 0; i--) if ((waves[i].t += dt) > 1.8) waves.splice(i, 1);
        kites.forEach(function (q) {
          var tx = q.hx + Math.sin(time * 0.6 + q.ph) * 24, ty = q.hy + Math.cos(time * 0.8 + q.ph) * 14;
          q.vx += ((tx - q.x) * 5 - q.vx * 1.4) * dt; q.vy += ((ty - q.y) * 5 - q.vy * 1.4) * dt; q.x += q.vx * dt; q.y += q.vy * dt;
          q.x = Math.max(20, Math.min(W - 20, q.x)); q.y = Math.max(20, q.y);
        });
      },
      draw: function (c) {
        var bw = 17 * k, r, i, x;
        c.strokeStyle = "rgba(247,244,234,.55)"; c.lineWidth = 1; c.globalAlpha = 1; c.beginPath();
        kites.forEach(function (q) { c.moveTo(q.x, q.y + 6); c.quadraticCurveTo(q.x + (W / 2 - q.x) * 0.2, H * 0.6, W * 0.5, mid + 34); }); c.stroke();
        for (r = 0; r < 5; r++) {
          c.globalAlpha = env.overlay ? 0.82 : 0.96; c.fillStyle = FIVE[r]; c.beginPath();
          for (i = 0; i <= N; i++) { x = -10 + (W + 20) * i / N; c.lineTo(x, mid + r * bw + lift(x, r)); }
          for (i = N; i >= 0; i--) { x = -10 + (W + 20) * i / N; c.lineTo(x, mid + (r + 1) * bw + lift(x, r + 0.8) + 1); }
          c.fill();
          c.globalAlpha = 0.24; c.strokeStyle = "#ffffff"; c.lineWidth = 2; c.beginPath();
          for (i = 0; i <= N; i++) { x = -10 + (W + 20) * i / N; c.lineTo(x, mid + (r + 0.28) * bw + lift(x, r + 0.2)); }
          c.stroke();
        }
        kites.forEach(function (q) {
          var a = Math.max(-0.6, Math.min(0.6, q.vx * 0.004)) + Math.sin(time * 1.3 + q.ph) * 0.07, d = env.dpr * q.s;
          c.globalAlpha = 1; c.setTransform(Math.cos(a) * d, Math.sin(a) * d, -Math.sin(a) * d, Math.cos(a) * d, q.x * env.dpr, q.y * env.dpr); c.drawImage(q.img, -38, -48, 76, 100);
        });
        c.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
        dust.draw(c);
      },
      pointer: function (type, x, y, vx, vy) {
        if (type === "up") return;
        kites.forEach(function (q) { var d = Math.hypot(q.x - x, q.y - y); if (d < 170) { var f = (1 - d / 170); q.vx += vx * f * 0.35; q.vy += vy * f * 0.35; } });
        if (time - last < 0.13) return;
        last = time; gust(x, vx, vy, 16 + Math.min(42, Math.hypot(vx, vy) * 0.04)); env.haptic("tick");
        dust.burst(x, y, 5, FIVE.slice(0, 4), 90, { gravity: 40, size: 9, vx: vx * 0.12, vy: vy * 0.12 });
      }
    };
  });
})(window);
