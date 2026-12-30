/* Red Fu lanterns on ropes. Swipes start waves that travel along the cable. */
(function (root) {
  "use strict";
  var S = root.Sprites, TAU = Math.PI * 2, WAVE_SPEED = 5.2, WAVE_LIFE = 1.9;

  /* Lantern geometry in units of body height, origin at the body centre. The wick sits in the bottom opening;
   * WICK.y - WICK.glow must stay below FU.bottom so light can never wash over the character. */
  var LANTERN = { rx: 0.58, ry: 0.5, fu: 0.5, wickY: 0.54, wickGlow: 0.17 };

  function lanternSprite(h) {
    return S.make(h * 1.6, h * 2.2, 2, function (g, w) {
      var cx = w / 2, cy = h * 0.86, rx = h * LANTERN.rx, ry = h * LANTERN.ry;
      g.translate(cx, cy);
      var r = g.createRadialGradient(-rx * 0.3, -ry * 0.3, h * 0.05, 0, 0, rx * 1.15);
      r.addColorStop(0, "#f0443a"); r.addColorStop(0.6, "#cf1f1f"); r.addColorStop(1, "#8f0f14");
      g.fillStyle = r; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(120,8,12,.55)"; g.lineWidth = h * 0.014;
      [0.3, 0.6, 0.85].forEach(function (k) { g.beginPath(); g.ellipse(0, 0, rx * k, ry, 0, 0, TAU); g.stroke(); });
      g.strokeStyle = "rgba(243,201,105,.75)"; g.lineWidth = h * 0.012; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.stroke();
      var gold = g.createLinearGradient(-rx, 0, rx, 0);
      gold.addColorStop(0, "#a8711f"); gold.addColorStop(0.45, "#ffe39a"); gold.addColorStop(1, "#b57a24");
      g.fillStyle = gold;
      g.beginPath(); g.roundRect(-rx * 0.46, -ry - h * 0.07, rx * 0.92, h * 0.1, h * 0.03); g.roundRect(-rx * 0.46, ry - h * 0.03, rx * 0.92, h * 0.1, h * 0.03); g.fill();
      g.strokeStyle = "#e9b84f"; g.lineWidth = h * 0.02; g.beginPath(); g.arc(0, -ry - h * 0.1, h * 0.045, 0, TAU); g.stroke();
      // tassel
      g.strokeStyle = "#d42a26"; g.lineWidth = h * 0.018;
      for (var i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * h * 0.012, ry + h * 0.2); g.lineTo(i * h * 0.03, ry + h * 0.52); g.stroke(); }
      g.strokeStyle = "#e9b84f"; g.beginPath(); g.moveTo(0, ry + h * 0.07); g.lineTo(0, ry + h * 0.2); g.stroke();
      g.fillStyle = "#f0c25e"; g.beginPath(); g.arc(0, ry + h * 0.2, h * 0.04, 0, TAU); g.fill();
      var f = h * LANTERN.fu;
      g.fillStyle = "#ffe08a";
      S.fuPaths(-f / 2, -f / 2, f, 10).forEach(function (p) { g.fill(p); });
    });
  }
  function quad(a, b, c) {
    return function (t) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; };
  }

  root.Effects.register("lantern", function (env) {
    var W = env.w, H = env.h, cables = [], nodes = [], sparks = new S.Sparks(80), time = 0, auto = 1.2, last = -1;
    var top = 2, sag = Math.min(H * 0.1, 46);
    function cable(fn, ts, make) {
      var c = { at: fn, waves: [], nodes: [], pts: [] };
      for (var i = 0; i <= 24; i++) c.pts.push(fn(i / 24));
      ts.forEach(function (t, i) {
        var p = fn(t), n = make(i);
        n.t = t; n.x = p[0]; n.y = p[1]; n.i = i; n.cable = c; n.a = 0; n.va = 0; n.boost = 0;
        n.flick = Math.random() * 9;
        c.nodes.push(n); nodes.push(n);
      });
      cables.push(c);
    }
    var side = H * 0.5;
    var big = Math.min(74, W * 0.17), small = big * 0.72, sb = lanternSprite(big), ss = lanternSprite(small);
    cable(quad([-10, top + 6], [W / 2, top + sag * 2], [W + 10, top + 6]), [0.29, 0.5, 0.71], function (i) { return { h: big, img: sb, len: env.safeTop * 0.55 + (i === 1 ? 26 : 8) }; });
    var down = function () { return { h: small, img: ss, len: 0, v: true }; };
    [0, 1].forEach(function (s) {
      var x = s ? W - small * 0.72 : small * 0.72;
      cable(quad([x, 0], [x + (s ? 5 : -5), side * 0.5], [x, side]), [0.24, 0.6, 0.96], down);
    });
    function wave(node, power, dir) {
      var w = node.cable.waves;
      w.push({ from: node.i, t: 0, power: power, dir: dir });
      if (w.length > 4) w.shift();
    }
    var glint = S.glow("#ffd98a"), wick = S.glow("#ffb648"), ember = S.glow("#ff5a3c");
    return {
      nodes: nodes, lantern: LANTERN,
      step: function (dt) {
        time += dt; auto -= dt; sparks.step(dt);
        if (auto <= 0) { auto = (4 + Math.random() * 4) / env.intensity; wave(nodes[Math.floor(Math.random() * nodes.length)], 0.7, 1); }
        cables.forEach(function (c) {
          for (var w = c.waves.length - 1; w >= 0; w--) if ((c.waves[w].t += dt) > WAVE_LIFE) c.waves.splice(w, 1);
        });
        nodes.forEach(function (n) {
          var b = 0;
          n.cable.waves.forEach(function (w) {
            var d = Math.abs(w.t * WAVE_SPEED - Math.abs(n.i - w.from));
            if (d < 1.1) {
              var e = Math.cos(d / 1.1 * Math.PI / 2);
              e = e * e * (1 - w.t / WAVE_LIFE) * w.power; b = Math.max(b, e);
              n.va += e * w.dir * dt * 3.5;
            }
          });
          n.boost = b;
          n.va += (-n.a * 16 - n.va * 1.5 + Math.sin(time * 0.8 + n.flick) * 0.14) * dt;
          n.a = Math.max(-0.32, Math.min(0.32, n.a + n.va * dt));
        });
      },
      draw: function (c) {
        c.lineCap = "round"; c.strokeStyle = "#8a5a1c"; c.lineWidth = 1.8; c.globalAlpha = 0.95;
        c.beginPath();
        cables.forEach(function (k) { k.pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); });
        nodes.forEach(function (n) { if (n.len) { c.moveTo(n.x, n.y); c.lineTo(n.x + Math.sin(-n.a) * n.len, n.y + Math.cos(n.a) * n.len); } });
        c.stroke();
        if (env.glow) {
          // very weak ambient halo, drawn behind the bodies only
          c.globalCompositeOperation = "lighter";
          nodes.forEach(function (n) { S.put(c, ember, n.x, n.y + n.len + n.h * 0.7, n.h * 2.1, 0.07); });
          c.globalCompositeOperation = "source-over";
        }
        nodes.forEach(function (n) {
          var d = env.dpr, cs = Math.cos(n.a) * d, sn = Math.sin(n.a) * d;
          c.setTransform(cs, sn, -sn, cs, n.x * d, n.y * d);
          c.globalAlpha = 1; c.drawImage(n.img, -n.img.lw / 2, n.len - n.h * 0.2, n.img.lw, n.img.lh);
        });
        c.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
        c.globalCompositeOperation = "lighter";
        nodes.forEach(function (n) {
          // wick: one small warm point in the bottom opening, slight flicker
          var l = n.len + n.h * (0.66 + LANTERN.wickY), f = 0.72 + 0.1 * Math.sin(time * 7 + n.flick) + 0.06 * Math.sin(time * 17 + n.flick * 3);
          S.put(c, wick, n.x - Math.sin(n.a) * l, n.y + Math.cos(n.a) * l, n.h * LANTERN.wickGlow * 2, Math.min(1, f + n.boost * 0.4));
          if (n.boost > 0.03) S.put(c, glint, n.x - Math.sin(n.a) * (n.len + n.h * 0.08), n.y + n.len + n.h * 0.08, n.h * 0.42, n.boost);
        });
        // flowing light: glints that run along the cable in both directions from the touch point
        cables.forEach(function (k) {
          k.waves.forEach(function (w) {
            var gap = (k.nodes[k.nodes.length - 1].t - k.nodes[0].t) / (k.nodes.length - 1), d = w.t * WAVE_SPEED * gap, fade = (1 - w.t / WAVE_LIFE) * w.power;
            [-1, 1].forEach(function (s) {
              for (var q = 0; q < 5; q++) {
                var t = k.nodes[w.from].t + s * (d - q * 0.022);
                if (t < 0 || t > 1 || d - q * 0.022 < 0) continue;
                var p = k.at(t); S.put(c, glint, p[0], p[1], 20 - q * 3, fade * (1 - q / 5));
              }
            });
          });
        });
        c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
        sparks.draw(c);
      },
      pointer: function (type, x, y, vx) {
        if (type === "up") return;
        var best = null, bd = 78;
        nodes.forEach(function (n) {
          var d = Math.hypot(x - n.x, y - (n.y + n.len + n.h * 0.66));
          if (d < bd) { bd = d; best = n; }
        });
        if (!best || time - last < 0.11) return;
        last = time;
        var dir = vx < -20 ? 1 : -1;
        best.va += dir * Math.min(3, 0.8 + Math.abs(vx) * 0.003);
        wave(best, 1, dir);
        sparks.burst(best.x, best.y + best.len + best.h * 1.35, 5, ["#ffd98a", "#ffb648"], 50, { gravity: 60, size: 7 });
        env.haptic("tick");
      }
    };
  });
})(window);
