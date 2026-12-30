/* Shared falling-body physics (snow, red envelopes, lucky pouches): terminal velocity + sway + wind gusts + device tilt. */
(function (root) {
  "use strict";
  var S = root.Sprites, TAU = Math.PI * 2;

  function Field(env, count, spawn) {
    this.env = env; this.gusts = []; this.items = []; this.count = count; this.spawn = spawn; this.time = 0;
    for (var i = 0; i < count; i++) this.items.push(this.fresh(true));
  }
  Field.prototype.fresh = function (anywhere) {
    var e = this.env, it = { x: Math.random() * e.w, y: anywhere ? Math.random() * e.h : -60, vx: 0, vy: 0, z: Math.random(),
      rot: Math.random() * TAU, spin: 0, phase: Math.random() * TAU };
    this.spawn(it);
    return it;
  };
  Field.prototype.gust = function (x, y, vx, vy) {
    var v = Math.hypot(vx, vy);
    if (v < 30) return;
    var k = Math.min(1, 900 / v);
    this.gusts.push({ x: x, y: y, vx: vx * k, vy: vy * k, t: 0 });
    if (this.gusts.length > 8) this.gusts.shift();
  };
  Field.prototype.step = function (dt) {
    var e = this.env, gx = e.tilt.x, gy = Math.max(0.35, e.tilt.y), R = Math.min(e.w, e.h) * 0.34, i, j;
    this.time += dt;
    for (i = this.gusts.length - 1; i >= 0; i--) {
      this.gusts[i].t += dt;
      if (this.gusts[i].t > 0.7) this.gusts.splice(i, 1);
    }
    var active = Math.ceil(this.count * e.particles);
    for (i = 0; i < this.items.length; i++) {
      var p = this.items[i];
      if (p.held) continue;
      var tx = p.speed * gx * 1.15 + Math.sin(this.time * p.swayRate + p.phase) * p.sway, ty = p.speed * gy, ax = 0, ay = 0;
      for (j = 0; j < this.gusts.length; j++) {
        var g = this.gusts[j], dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy);
        if (d > R) continue;
        var f = (1 - d / R) * (1 - g.t / 0.7), sp = Math.hypot(g.vx, g.vy), side = (g.vx * dy - g.vy * dx) > 0 ? 1 : -1;
        ax += (g.vx * 3.2 - dy / (d + 8) * sp * 1.4 * side) * f;
        ay += (g.vy * 3.2 + dx / (d + 8) * sp * 1.4 * side) * f;
      }
      p.vx += ((tx - p.vx) * p.grip + ax * p.light) * dt;
      p.vy += ((ty - p.vy) * p.grip + ay * p.light) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += (p.spin + p.vx * p.twist) * dt;
      if (p.x < -60) p.x = e.w + 50; else if (p.x > e.w + 60) p.x = -50;
      if (p.y < -160) p.y = -60;
      if (p.y > e.h + 60) {
        if (i >= active) { p.held = true; p.y = -9999; continue; }
        this.items[i] = this.fresh(false);
      }
    }
  };

  /* ---- Snow ---- */
  function crystal(seed) {
    var r = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var arms = [], n = 2 + Math.floor(r() * 3);
    for (var i = 0; i < n; i++) arms.push([0.28 + 0.62 * (i + r() * 0.7) / n, 0.14 + r() * 0.2]);
    var ring = r() > 0.45 ? 0.16 + r() * 0.14 : 0;
    return S.make(48, 48, 1.5, function (g) {
      g.translate(24, 24); g.lineCap = "round"; g.strokeStyle = "#f4faff"; g.lineWidth = 1.7;
      for (var k = 0; k < 6; k++) {
        g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -21);
        arms.forEach(function (a) {
          var y = -21 * a[0], l = 21 * a[1];
          g.moveTo(0, y); g.lineTo(l * 0.87, y - l * 0.5); g.moveTo(0, y); g.lineTo(-l * 0.87, y - l * 0.5);
        });
        if (ring) { g.moveTo(0, -21 * ring); g.lineTo(21 * ring * 0.87, -21 * ring * 0.5); }
        g.stroke();
      }
    });
  }
  root.Effects.register("snow", function (env) {
    var types = [], i;
    for (i = 0; i < 12; i++) types.push(crystal(977 * (i + 3)));
    var soft = S.glow("#eaf5ff"), sparks = new S.Sparks(90);
    var field = new Field(env, Math.round((env.overlay ? 58 : 100) * env.intensity), function (p) {
      p.size = 5 + p.z * p.z * 21; p.speed = 26 + p.z * 62; p.sway = 9 + p.z * 15; p.swayRate = 0.5 + Math.random() * 0.8;
      p.grip = 1.5; p.light = 1; p.spin = (Math.random() - 0.5) * 0.8; p.twist = 0.004;
      p.img = p.size < 9 ? soft : types[Math.floor(Math.random() * types.length)]; p.a = 0.4 + p.z * 0.55;
    });
    var acc = 0;
    return {
      usesTilt: true, field: field,
      step: function (dt) { field.step(dt); sparks.step(dt); },
      draw: function (c) {
        field.items.forEach(function (p) {
          if (p.held) return;
          if (p.img === soft) return S.put(c, soft, p.x, p.y, p.size * 1.7, p.a);
          var cs = Math.cos(p.rot) * env.dpr, sn = Math.sin(p.rot) * env.dpr;
          c.globalAlpha = p.a;
          c.setTransform(cs, sn, -sn, cs, p.x * env.dpr, p.y * env.dpr);
          c.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
        });
        c.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
        sparks.draw(c);
      },
      pointer: function (type, x, y, vx, vy) {
        if (type === "up") return;
        if (type === "down") sparks.burst(x, y, 8, ["#dff1ff", "#ffffff"], 90, { gravity: 20 });
        field.gust(x, y, vx, vy);
        acc += Math.hypot(vx, vy);
        if (acc > 5000) { acc = 0; sparks.burst(x, y, 3, ["#dff1ff", "#ffffff"], 60, { gravity: 20, vx: vx * 0.1, vy: vy * 0.1 }); }
      }
    };
  });

  /* ---- Openable gifts: red envelope (zh) and bokjumeoni (ko) ---- */
  function envelopeSprite(open) {
    return S.make(60, 84, 2, function (g) {
      var body = new Path2D(); body.roundRect(3, 4, 54, 76, 6);
      var r = g.createLinearGradient(0, 0, 60, 84);
      r.addColorStop(0, "#ee3a34"); r.addColorStop(0.55, "#d0211f"); r.addColorStop(1, "#a5141a");
      g.fillStyle = r; g.fill(body);
      g.strokeStyle = "#f0c25e"; g.lineWidth = 1.2; g.stroke(body);
      g.save(); g.clip(body);
      g.fillStyle = open ? "#7d0d12" : "#c01a1b"; g.strokeStyle = "#f0c25e";
      g.beginPath(); g.moveTo(0, 4); g.lineTo(60, 4); g.lineTo(60, 22); g.quadraticCurveTo(30, 48, 0, 22); g.closePath(); g.fill(); g.stroke();
      g.globalAlpha = 0.55; g.lineWidth = 1;
      [[10, 72, 9], [22, 76, 9], [38, 76, 9], [50, 72, 9]].forEach(function (a) {
        for (var k = 1; k <= 3; k++) { g.beginPath(); g.arc(a[0], a[1] + 6, a[2] * k / 2.4, Math.PI, 0); g.stroke(); }
      });
      g.restore();
      if (!open) {
        var m = g.createRadialGradient(27, 31, 1, 30, 35, 11);
        m.addColorStop(0, "#fff0b8"); m.addColorStop(1, "#dda13a");
        g.fillStyle = m; g.beginPath(); g.arc(30, 35, 10.5, 0, TAU); g.fill();
        g.fillStyle = "#b3181b";
        S.fuPaths(23.6, 28.6, 12.8, 11).forEach(function (p) { g.fill(p); });
      }
    });
  }
  function pouchSprite(main, open) {
    return S.make(72, 84, 2, function (g) {
      var bag = new Path2D("M24 30C6 38 4 74 20 79H52C68 74 66 38 48 30Z");
      g.fillStyle = main; g.fill(bag);
      g.save(); g.clip(bag);
      var bands = ["#c9343a", "#f2c14e", "#2f6fbd", "#f7f4ea", "#24305c"];
      bands.forEach(function (b, i) { g.fillStyle = b; g.fillRect(4, 62 + i * 3.4, 64, 3.4); });
      var sh = g.createRadialGradient(28, 44, 4, 36, 56, 36);
      sh.addColorStop(0, "rgba(255,255,255,.28)"); sh.addColorStop(1, "rgba(0,0,0,.2)");
      g.fillStyle = sh; g.fillRect(0, 26, 72, 58);
      g.restore();
      // gathered neck
      g.fillStyle = main;
      g.beginPath(); g.moveTo(25, 31);
      if (open) { g.lineTo(12, 10); g.quadraticCurveTo(36, 18, 60, 10); } else { g.lineTo(20, 12); g.lineTo(27, 16); g.lineTo(32, 10); g.lineTo(36, 15); g.lineTo(41, 10); g.lineTo(46, 16); g.lineTo(52, 12); }
      g.lineTo(47, 31); g.closePath(); g.fill();
      g.strokeStyle = "#f7e2a4"; g.lineWidth = 2.4; g.lineCap = "round";
      g.beginPath(); g.moveTo(23, 30); g.quadraticCurveTo(36, 35, 49, 30); g.stroke();
      // knot, cord and tassels
      g.beginPath(); g.ellipse(30, 36, 6, 3.4, 0.5, 0, TAU); g.moveTo(48, 36); g.ellipse(42, 36, 6, 3.4, -0.5, 0, TAU); g.stroke();
      g.lineWidth = 1.6; g.beginPath(); g.moveTo(35, 38); g.lineTo(31, 52); g.moveTo(37, 38); g.lineTo(42, 53); g.stroke();
      g.lineWidth = 4; g.strokeStyle = "#f2c14e"; g.beginPath(); g.moveTo(31, 53); g.lineTo(30, 59); g.moveTo(42, 54); g.lineTo(43, 60); g.stroke();
    });
  }
  function gifts(make, colors) {
    return function (env) {
      var skins = make(), sparks = new S.Sparks(150), lastOpen = 0, now = 0, labels = [], nextAuto = 1.5, CARD_TOP = 140; // cards stay below the running total
      var scale = Math.min(1.25, Math.max(0.85, env.w / 390));
      var field = new Field(env, Math.round((env.overlay ? 11 : 17) * (0.6 + env.intensity * 0.4)), function (p) {
        p.skin = skins[Math.floor(Math.random() * skins.length)]; p.k = (0.62 + p.z * 0.5) * scale; p.speed = 58 + p.z * 72; p.sway = 24;
        p.swayRate = 0.7 + Math.random() * 0.8; p.grip = 1.3; p.light = 0.7; p.spin = 0; p.twist = 0; p.lean = (Math.random() - 0.5) * 0.7; p.open = 0;
      });
      /* Small floating card used when a gift opens by itself; rendered once, then only blitted. */
      function label(g) {
        var c = document.createElement("canvas").getContext("2d"), f1 = "700 19px system-ui, sans-serif", f2 = "13px system-ui, sans-serif", th = env.pack.theme;
        c.font = f1; var w = c.measureText(g.amount).width; c.font = f2; w = Math.min(env.w - 24, Math.max(w, c.measureText(g.blessing).width) + 26);
        return S.make(w, 54, Math.min(2, env.dpr), function (q) {
          q.beginPath(); q.roundRect(1, 1, w - 2, 52, 14); q.fillStyle = th.panel; q.fill(); q.strokeStyle = th.accent; q.lineWidth = 1.4; q.stroke();
          q.textAlign = "center"; q.fillStyle = th.accent; q.font = f1; q.fillText(g.amount, w / 2, 23, w - 16); q.fillStyle = th.text; q.font = f2; q.fillText(g.blessing, w / 2, 42, w - 16);
        });
      }
      function open(p, byItself) {
        p.open = 0.001; lastOpen = now;
        sparks.burst(p.x, p.y - 14 * p.k, Math.round(20 * env.particles) + 6, colors, 230, { vy: -120, gravity: 420, size: 13, life: 1.1 });
        env.haptic("open");
        if (!byItself) return env.event("gift", { x: p.x, y: p.y });
        var g = env.gift(); // same amounts and blessings, but never added to the user's tally
        if (!g) return;
        var img = label(g), half = img.lw / 2 + 8;
        labels.push({ img: img, x: Math.max(half, Math.min(env.w - half, p.x)), y: Math.max(CARD_TOP, p.y - 58 * p.k), t: 0 }); if (labels.length > 3) labels.shift();
      }
      function openAny() {
        var ready = field.items.filter(function (p) { return !p.held && !p.open && p.x > 30 && p.x < env.w - 30 && p.y > env.h * 0.2 && p.y < env.h * 0.74; });
        if (ready.length) open(ready[Math.floor(Math.random() * ready.length)], true);
        return ready.length > 0;
      }
      function tryOpen(x, y) {
        if (now - lastOpen < 0.22) return;
        for (var i = field.items.length - 1; i >= 0; i--) {
          var p = field.items[i];
          if (p.held || p.open || Math.abs(x - p.x) > 34 * p.k + 10 || Math.abs(y - p.y) > 44 * p.k + 10) continue;
          return open(p, false);
        }
      }
      return {
        usesTilt: true, field: field, labels: labels,
        step: function (dt) {
          now += dt; field.step(dt); sparks.step(dt);
          field.items.forEach(function (p, i) {
            if (!p.open) return;
            p.open += dt; p.vy *= 0.9; p.vx *= 0.9;
            if (p.open > 0.9) field.items[i] = field.fresh(false);
          });
          if (env.auto && (nextAuto -= dt) <= 0) nextAuto = openAny() ? (3 + Math.random() * 3) / env.intensity : 0.4;
          for (var i = labels.length - 1; i >= 0; i--) { labels[i].t += dt; labels[i].y = Math.max(CARD_TOP, labels[i].y - 16 * dt); if (labels[i].t > 2.6) labels.splice(i, 1); }
        },
        draw: function (c) {
          field.items.forEach(function (p) {
            if (p.held) return;
            var img = p.open ? p.skin[1] : p.skin[0], pop = p.open ? 1 + 0.22 * Math.sin(Math.min(1, p.open / 0.35) * Math.PI) : 1;
            var a = p.lean + Math.max(-0.5, Math.min(0.5, p.vx * 0.004)) + Math.sin(now * p.swayRate + p.phase) * 0.16, k = p.k * pop * env.dpr;
            c.globalAlpha = p.open > 0.5 ? Math.max(0, 1 - (p.open - 0.5) / 0.4) : 0.78 + p.z * 0.22;
            c.setTransform(Math.cos(a) * k, Math.sin(a) * k, -Math.sin(a) * k, Math.cos(a) * k, p.x * env.dpr, p.y * env.dpr);
            c.drawImage(img, -img.lw / 2, -img.lh / 2, img.lw, img.lh);
          });
          c.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
          sparks.draw(c);
          labels.forEach(function (l) {
            var s = Math.min(1, 0.6 + l.t * 2.4);
            c.globalAlpha = Math.min(1, l.t * 7, (2.6 - l.t) * 2.5); c.drawImage(l.img, l.x - l.img.lw * s / 2, l.y - 27 * s, l.img.lw * s, 54 * s);
          });
          c.globalAlpha = 1;
        },
        pointer: function (type, x, y, vx, vy) {
          if (type === "up") return;
          tryOpen(x, y);
          field.gust(x, y, vx * 0.6, vy * 0.6);
        }
      };
    };
  }
  root.Effects.register("envelope", gifts(function () { return [[envelopeSprite(false), envelopeSprite(true)]]; }, ["#ffd166", "#ffb83d", "#fff0b8"]));
  root.Effects.register("bokjumeoni", gifts(function () {
    return ["#c9343a", "#2f6fbd", "#e2a52f", "#f0ece0", "#2b376b"].map(function (m) { return [pouchSprite(m, false), pouchSprite(m, true)]; });
  }, ["#e0464a", "#3f7fd0", "#f2c14e", "#f7f4ea"]));
})(window);
