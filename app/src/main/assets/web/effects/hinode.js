/* First sunrise (ja): drag up to raise the sun, swipe sideways to swing the shimenawa. White, pine green and gold. */
(function (root) {
  "use strict";
  var S = root.Sprites, TAU = Math.PI * 2;
  root.Effects.register("hinode", function (env) {
    var W = env.w, H = env.h, horizon = H * (env.overlay ? 0.74 : 0.6), R = Math.min(W * 0.17, 84), p = 0, goal = 0.42, done = false, time = 0, sway = 0, vs = 0, dust = new S.Sparks(110), cranes = [], hold = 0, falling = false, wait = 5, breeze = 3;
    var sun = S.make(R * 2, R * 2, 2, function (g) {
      var r = g.createRadialGradient(R * 0.8, R * 0.75, R * 0.1, R, R, R);
      r.addColorStop(0, "#fffdf2"); r.addColorStop(0.7, "#f7e3a6"); r.addColorStop(1, "#e2bd62");
      g.fillStyle = r; g.beginPath(); g.arc(R, R, R - 1, 0, TAU); g.fill();
    });
    var halo = S.glow("#e8c878");
    var land = S.make(W, H - horizon + H * 0.24, 1.5, function (g, w, h) {
      var b = H * 0.24, far = g.createLinearGradient(0, 0, 0, b);
      far.addColorStop(0, "#f4f5ec"); far.addColorStop(0.32, "#dfe8de"); far.addColorStop(0.36, "#4c7f69"); far.addColorStop(1, "#1f4a3a");
      // twin-slope mountain with snow cap
      g.fillStyle = far; g.beginPath(); g.moveTo(w * 0.02, b); g.quadraticCurveTo(w * 0.36, b * 0.62, w * 0.46, b * 0.06); g.lineTo(w * 0.49, b * 0.1); g.lineTo(w * 0.52, b * 0.05); g.lineTo(w * 0.55, b * 0.1);
      g.quadraticCurveTo(w * 0.66, b * 0.64, w * 0.99, b); g.fill();
      [["#2b5f49", 0.86, 0.2], ["#183d2f", 0.95, 0.5]].forEach(function (l, i) {
        g.fillStyle = l[0]; g.beginPath(); g.moveTo(0, b);
        for (var x = 0; x <= w; x += 6) g.lineTo(x, b * l[1] - Math.abs(Math.sin(x * 0.012 + l[2] * 7)) * b * 0.09 - Math.abs(Math.sin(x * 0.09 + i)) * b * 0.03);
        g.lineTo(w, b); g.fill();
      });
      if (!env.overlay) { var sea = g.createLinearGradient(0, b, 0, h); sea.addColorStop(0, "#2f6552"); sea.addColorStop(1, "#0a1613"); g.fillStyle = sea; g.fillRect(0, b, w, h - b); }
      else { g.globalCompositeOperation = "destination-out"; var fade = g.createLinearGradient(0, b * 0.55, 0, b); fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "rgba(0,0,0,1)"); g.fillStyle = fade; g.fillRect(0, b * 0.5, w, h); }
    });
    var ry = Math.max(16, env.safeTop * 0.7), thickR = 15;
    function ropeY(x) { return ry + Math.sin(x / W * Math.PI) * 26; }
    var rope = S.make(W, 90 + ry, 2, function (g) {
      for (var x = -10; x < W + 14; x += 11) {
        var y = ropeY(x), t = thickR * (0.55 + 0.45 * Math.sin(Math.max(0, Math.min(1, x / W)) * Math.PI));
        g.fillStyle = (x / 11 | 0) % 2 ? "#cdb06a" : "#e3cb8d"; g.strokeStyle = "#94763a"; g.lineWidth = 0.9;
        g.beginPath(); g.ellipse(x, y, t * 0.52, t * 1.12, 0.62, 0, TAU); g.fill(); g.stroke();
      }
    });
    var shide = S.make(34, 70, 2, function (g) {
      g.fillStyle = "#fffef8"; g.strokeStyle = "#cfc9b4"; g.lineWidth = 0.8;
      [[8, 0, 0], [15, 19, 1], [8, 38, 0]].forEach(function (q) { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + 14, q[1] + 3); g.lineTo(q[0] + 12, q[1] + 26); g.lineTo(q[0] - 3, q[1] + 22); g.closePath(); g.fill(); g.stroke(); });
    });
    var crane = [0, 1].map(function (f) {
      return S.make(52, 40, 2, function (g) {
        g.fillStyle = "#fffef8"; g.beginPath(); g.ellipse(26, 22, 11, 3.6, -0.1, 0, TAU); g.fill();
        g.strokeStyle = "#fffef8"; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath(); g.moveTo(35, 21); g.quadraticCurveTo(43, 18, 48, 16); g.moveTo(16, 23); g.lineTo(3, 26); g.stroke();
        g.beginPath(); if (f) { g.moveTo(21, 21); g.quadraticCurveTo(20, 34, 10, 39); g.quadraticCurveTo(27, 36, 31, 22); } else { g.moveTo(21, 21); g.quadraticCurveTo(18, 8, 7, 1); g.quadraticCurveTo(27, 6, 31, 21); } g.fill();
        g.fillStyle = "#2f4a40"; g.fillRect(46, 15, 5, 1.2);
      });
    });
    return {
      progress: function () { return p; },
      reset: function () { p = 0; goal = 0.42; done = falling = false; wait = 5; cranes = []; },
      demo: function () { this.reset(); goal = 1; },
      step: function (dt) {
        time += dt; dust.step(dt);
        p += (goal - p) * Math.min(1, dt * (env.auto || falling ? 0.36 : done ? 1 : 1.1));
        vs += (-sway * 14 - vs * 1.3 + Math.sin(time * 0.7) * 0.12) * dt; sway += vs * dt;
        if (env.auto) {
          if (!done && (wait -= dt) <= 0) goal = 1;
          if ((breeze -= dt) <= 0) { breeze = 5 + Math.random() * 4; vs += (Math.random() < 0.5 ? -1 : 1) * 0.55; }
        }
        if (!done && p > 0.97) {
          done = true; hold = 18; env.haptic("success"); env.event("complete");
          dust.burst(W / 2, horizon - R * 2, Math.round(60 * env.particles), ["#efdca4", "#fffdf5", "#d8b765"], 280, { gravity: 40, size: 13, life: 2 });
          for (var i = 0; i < 5; i++) cranes.push({ x: -60 - i * 46, y: H * 0.36 + Math.abs(i - 2) * 22, v: 44 + i * 1.5, f: i });
        }
        cranes.forEach(function (c) { c.x += c.v * dt; c.y -= dt * 5; });
        if (cranes.length && cranes[cranes.length - 1].x > W + 80) cranes = [];
        // on the overlay the day goes round: sunrise, a while at the top, sunset, sunrise again
        if (env.overlay && done) {
          if (!falling && (hold -= dt) <= 0) { falling = true; goal = 0; }
          else if (falling && p < 0.05) { falling = done = false; goal = env.auto ? 0 : 0.42; wait = 3; }
        }
      },
      draw: function (c) {
        var y = horizon + R * 0.7 - p * (H * 0.24 + R * 1.9), x = W / 2;
        if (!env.overlay) {
          c.globalAlpha = p * 0.85; var sky = this.sky || (this.sky = S.make(1, 256, 1, function (g) { var l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, "#2d5c4e"); l.addColorStop(0.5, "#9db49c"); l.addColorStop(0.85, "#f0dfae"); l.addColorStop(1, "#fbf4dc"); g.fillStyle = l; g.fillRect(0, 0, 1, 256); }));
          c.drawImage(sky, 0, 0, W, horizon);
        }
        c.globalCompositeOperation = "lighter"; S.put(c, halo, x, y, R * (5 + p * 3), 0.24 + p * 0.3); c.globalCompositeOperation = "source-over";
        c.globalAlpha = 1; c.drawImage(sun, x - R, y - R, R * 2, R * 2);
        c.drawImage(land, 0, horizon - H * 0.24, W, land.lh);
        // sun glitter on the sea: 26 stretched sprites
        if (!env.overlay) {
          c.globalCompositeOperation = "lighter";
          for (var i = 0; i < 26; i++) {
            var d = i / 26, gy = horizon + 6 + d * d * (H - horizon) * 0.7, gx = x + Math.sin(i * 12.9 + time * (0.5 + d)) * (8 + d * W * 0.24);
            c.globalAlpha = (0.12 + p * 0.55) * (1 - d * 0.8) * (0.6 + 0.4 * Math.sin(time * 2 + i * 2.1)); c.drawImage(halo, gx - 26 - d * 26, gy - 3, 52 + d * 52, 6 + d * 5);
          }
          c.globalCompositeOperation = "source-over";
        }
        c.globalAlpha = 1;
        cranes.forEach(function (q) { c.drawImage(crane[Math.sin(time * 4 + q.f) > 0 ? 1 : 0], q.x, q.y, 52, 40); });
        [0.16, 0.39, 0.61, 0.84].forEach(function (f, i) {
          var a = sway * (0.8 + i * 0.1) + Math.sin(time * 1.1 + i * 1.7) * 0.03, d2 = env.dpr;
          c.setTransform(Math.cos(a) * d2, Math.sin(a) * d2, -Math.sin(a) * d2, Math.cos(a) * d2, W * f * d2, (ropeY(W * f) + 8) * d2); c.drawImage(shide, -16, 0, 34, 70);
        });
        c.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
        c.drawImage(rope, 0, 0, W, rope.lh);
        dust.draw(c);
      },
      pointer: function (type, x, y, vx, vy) {
        if (type !== "move") return;
        if (vy < 0 && Math.abs(vy) > Math.abs(vx)) { if (falling) { falling = false; hold = 10; goal = p; } goal = Math.min(1, goal - vy / 60 / H * 1.6); }
        if (goal > 0.93) goal = 1;
        vs += Math.max(-0.5, Math.min(0.5, -vx * 0.0005));
        if (Math.random() < 0.25) dust.burst(x, y, 1, ["#efdca4", "#fffdf5"], 40, { gravity: 20, size: 8 });
      }
    };
  });
})(window);
