/* Swipe-to-colour stained-glass figures. Regions bleed outwards from the finger; finished regions are baked
 * into a cached layer so a completed picture costs one drawImage per frame. */
(function (root) {
  "use strict";
  var S = root.Sprites, TAU = Math.PI * 2, thick = S.thick;
  function P(d) { return new Path2D(d); }
  function circle(x, y, r) { var p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; }
  function ell(x, y, a, b, rot) { var p = new Path2D(); p.ellipse(x, y, a, b, rot || 0, 0, TAU); return p; }
  function poly(pts) { return P("M" + pts.map(function (p) { return p.join(" "); }).join("L") + "Z"); }
  /* Closed scalloped outline, used for wool and clouds. */
  function scallop(cx, cy, rx, ry, n, bulge) {
    var p = new Path2D(), prev = [cx + rx, cy]; p.moveTo(prev[0], prev[1]);
    for (var i = 1; i <= n; i++) {
      var a = i / n * TAU, m = (i - 0.5) / n * TAU, q = [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
      p.quadraticCurveTo(cx + Math.cos(m) * rx * bulge, cy + Math.sin(m) * ry * bulge, q[0], q[1]);
    }
    p.closePath(); return p;
  }
  function blossom(out, x, y, r, petal, core) {
    var p = new Path2D();
    for (var i = 0; i < 5; i++) { var a = -Math.PI / 2 + i * TAU / 5, px = x + Math.cos(a) * r * 0.62, py = y + Math.sin(a) * r * 0.62; p.moveTo(px + r * 0.5, py); p.arc(px, py, r * 0.5, 0, TAU); }
    out.push({ p: p, c: petal, soft: true }); out.push({ p: circle(x, y, r * 0.3), c: core });
  }

  /* Fu on a red diamond, zodiac goat beneath (2027 is a Goat year). */
  function fuGoat() {
    var r = [], c = [200, 186], R = 176, reds = ["#d3262a", "#b8181f", "#e23b35", "#a81219"], i;
    var ring = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(function (v) { return [c[0] + v[0] * R, c[1] + v[1] * R]; });
    var inner = ring.map(function (p) { return [c[0] + (p[0] - c[0]) * 0.87, c[1] + (p[1] - c[1]) * 0.87]; });
    for (i = 0; i < 4; i++) {
      var j = (i + 1) % 4, m = [(inner[i][0] + inner[j][0]) / 2, (inner[i][1] + inner[j][1]) / 2];
      r.push({ p: poly([ring[i], ring[j], inner[j], inner[i]]), c: i % 2 ? "#d99a35" : "#f0bd55" });
      r.push({ p: poly([inner[i], m, c]), c: reds[i] });
      r.push({ p: poly([m, inner[j], c]), c: reds[(i + 1) % 4] });
    }
    S.fuPaths(118, 104, 164, 9.5).forEach(function (p) { r.push({ p: p, c: "#ffdc7a", soft: true }); });
    // ground cloud + goat, facing left
    r.push({ p: scallop(92, 520, 74, 17, 9, 1.28), c: "#c9343a" }); r.push({ p: scallop(312, 522, 70, 16, 9, 1.28), c: "#b8181f" });
    [[168, 480], [192, 486], [244, 486], [266, 480]].forEach(function (q) { r.push({ p: P("M" + q[0] + " " + q[1] + "h16l-2 34h-12Z"), c: "#8c5a34" }); });
    r.push({ p: scallop(292, 432, 15, 13, 6, 1.4), c: "#fff3da" });
    r.push({ p: scallop(222, 444, 68, 44, 13, 1.2), c: "#fff8ea" });
    r.push({ p: scallop(246, 440, 30, 20, 8, 1.3), c: "#ffe7bd" }); r.push({ p: scallop(196, 462, 22, 13, 7, 1.3), c: "#ffe7bd" });
    r.push({ p: P("M133 404C104 396 98 366 122 352C142 344 156 356 156 372C156 388 148 396 138 392C126 386 128 370 140 372C132 380 142 386 146 374C146 360 128 358 120 370C114 384 124 396 142 398Z"), c: "#e0a83f" });
    r.push({ p: P("M172 398C196 384 194 356 176 350C160 348 152 360 156 374C160 388 172 388 176 378C178 368 168 366 164 372C172 372 170 382 164 378C158 368 168 358 178 364C188 374 180 388 164 394Z"), c: "#e0a83f" });
    r.push({ p: ell(116, 412, 17, 8, 0.35), c: "#e9b58c" }); r.push({ p: ell(188, 410, 17, 8, -0.35), c: "#e9b58c" });
    r.push({ p: P("M126 398C126 382 178 382 178 398C182 424 170 452 152 452C134 452 122 424 126 398Z"), c: "#ffe9cf" });
    r.push({ p: scallop(152, 391, 25, 12, 7, 1.35), c: "#fff8ea" });
    r.push({ p: circle(140, 415, 4), c: "#3a1a12" }); r.push({ p: circle(164, 415, 4), c: "#3a1a12" });
    r.push({ p: ell(152, 438, 8, 5), c: "#d98a78" });
    r.push({ p: P("M126 452Q152 472 184 450L188 462Q152 486 122 464Z"), c: "#d3262a" }); r.push({ p: circle(152, 476, 9), c: "#ffd166" });
    blossom(r, 60, 408, 19, "#ff8d85", "#ffd166"); blossom(r, 346, 392, 19, "#ff8d85", "#ffd166"); blossom(r, 40, 462, 13, "#ffb3a8", "#ffd166"); blossom(r, 366, 446, 13, "#ffb3a8", "#ffd166");
    return { w: 400, h: 545, regions: r };
  }

  /* Kadomatsu under a shimenawa with the first sun behind; white, pine green and gold only. */
  function kadomatsu() {
    var r = [], i, G = ["#2f6b52", "#3f8366", "#245642"], gold = "#d8b765", straw = ["#d9bd78", "#c8a75c"];
    r.push({ p: circle(200, 214, 92), c: "#f0dca2" });
    // shimenawa: twisted rope segments
    var rope = []; for (i = 0; i <= 11; i++) { var x = 24 + i * 32; rope.push([x, 46 + 30 * Math.sin(i / 11 * Math.PI)]); }
    for (i = 0; i < 11; i++) {
      var a = rope[i], b = rope[i + 1], t = 13 + 7 * Math.sin((i + 0.5) / 11 * Math.PI);
      r.push({ p: P("M" + (a[0] + 7) + " " + (a[1] - t) + "Q" + (b[0] + 6) + " " + (b[1] - t) + " " + (b[0] + 7) + " " + (b[1] - t * 0.6) + "L" + (b[0] - 7) + " " + (b[1] + t) + "Q" + (a[0] - 4) + " " + (a[1] + t) + " " + (a[0] - 7) + " " + (a[1] + t * 0.6) + "Z"), c: straw[i % 2] });
    }
    [2, 4.5, 6.5, 9].forEach(function (k) {
      var x = 24 + k * 32, y = 62 + 30 * Math.sin(k / 11 * Math.PI);
      r.push({ p: poly([[x - 9, y], [x + 9, y], [x + 9, y + 15], [x + 19, y + 15], [x + 19, y + 32], [x + 9, y + 32], [x + 21, y + 52], [x + 3, y + 46], [x + 1, y + 29], [x - 9, y + 27]]), c: "#fbf9f0" });
    });
    // three bamboo stems with slanted cuts
    [[136, 236, 40, 0], [224, 262, 40, 1], [178, 178, 46, 2]].forEach(function (s) {
      var x = s[0], y = s[1], w = s[2], bottom = 440, n = 3, h = (bottom - y - 34) / n;
      for (var k = 0; k < n; k++) {
        var t = y + 34 + k * h, top = k ? "M" + x + " " + (t + 2) + "h" + w : "M" + x + " " + (t + 4) + "L" + (x + w) + " " + (t - 34);
        r.push({ p: P(top + "V" + (t + h - 2) + "H" + x + "Z"), c: G[(k + s[3]) % 3] });
      }
      r.push({ p: ell(x + w / 2, y + 19, w * 0.68, 9, -0.68), c: "#eef2dc" });
    });
    // pine fans
    [[104, 398, -0.5], [296, 398, 0.5], [128, 340, -0.35], [284, 346, 0.35], [200, 418, 0]].forEach(function (f, k) {
      var p = new Path2D();
      for (var q = -6; q <= 6; q++) { var a2 = f[2] - Math.PI / 2 + q * 0.2; thick(p, [[f[0], f[1]], [f[0] + Math.cos(a2) * 46, f[1] + Math.sin(a2) * 46]], 5); }
      r.push({ p: p, c: k % 2 ? "#4b8f70" : "#2f6b52", soft: true });
    });
    blossom(r, 156, 404, 17, "#fffdf5", gold); blossom(r, 246, 404, 17, "#fffdf5", gold); blossom(r, 200, 376, 14, "#fffdf5", gold);
    // straw base with rope bands
    for (i = 0; i < 6; i++) r.push({ p: P("M" + (110 + i * 30) + " 428h30L" + (113 + (i + 1) * 29) + " 520h-29Z"), c: straw[i % 2] });
    [446, 474, 502].forEach(function (y) { r.push({ p: P("M106 " + y + "h188v10h-188Z"), c: "#a9853f" }); });
    r.push({ p: P("M70 522h130v14h-140Z"), c: "#f3efe0" }); r.push({ p: P("M200 522h130l10 14h-140Z"), c: "#e6dfc8" });
    return { w: 400, h: 545, regions: r };
  }

  function coloring(figure, tones) {
    return function (env) {
      var F = figure(), free = env.h - env.safeTop - env.safeBottom - (env.overlay ? 60 : 190);
      var k = Math.min(env.w * 0.94 / F.w, free / F.h), ox = (env.w - F.w * k) / 2, oy = env.safeTop + (env.overlay ? 30 : 16) + Math.max(0, (free - F.h * k) / 2);
      var probe = document.createElement("canvas").getContext("2d"), sparks = new S.Sparks(120), order = [], demo = false, wait = 0.6, sweep = -1, hold = 0, done = false, px = null;
      var res = Math.min(2, env.dpr) * k, base, lit;
      function paint(g, q, mode) {
        g.fillStyle = q.c; g.fill(q.p);
        if (!q.soft) { g.strokeStyle = tones.lead; g.lineWidth = 1.6; g.stroke(q.p); }
      }
      function build() {
        base = S.make(F.w, F.h, res, function (g) {
          F.regions.forEach(function (q) {
            // knock out whatever lies below so overlapping shapes keep a readable outline
            g.globalCompositeOperation = "destination-out"; g.globalAlpha = q.soft ? 0.5 : 1; g.fillStyle = "#000"; g.fill(q.p);
            g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
            g.fillStyle = q.soft ? tones.softFill : tones.fill; g.fill(q.p);
            if (!q.soft) { g.strokeStyle = tones.line; g.lineWidth = 1.5; g.stroke(q.p); }
          });
        });
        lit = S.make(F.w, F.h, res, function () {});
      }
      /* Lit layer is repainted in z-order (only when a region settles) so late lower regions never cover upper ones. */
      function bake() {
        var g = lit.getContext("2d");
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lit.width, lit.height); g.scale(res, res);
        F.regions.forEach(function (q) {
          if (q.done) paint(g, q);
          else { g.globalCompositeOperation = "destination-out"; g.globalAlpha = q.soft ? 0.5 : 0.86; g.fill(q.p); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
        });
      }
      function light(q, x, y) {
        if (q.r != null) return;
        q.r = 1; q.x = x; q.y = y;
        order.push(q);
        sparks.burst(ox + x * k, oy + y * k, 4, tones.dust, 60, { gravity: 40, size: 8 });
      }
      function brush(x, y) {
        var X = (x - ox) / k, Y = (y - oy) / k, hit = false, rad = 15 / k;
        F.regions.forEach(function (q) {
          if (q.r != null) return;
          for (var i = 0; i < 7; i++) {
            var a = i * TAU / 6, bx = i ? X + Math.cos(a) * rad : X, by = i ? Y + Math.sin(a) * rad : Y;
            if (probe.isPointInPath(q.p, bx, by)) { light(q, X, Y); hit = true; break; }
          }
        });
        if (hit) env.haptic("tick");
      }
      function reset() { F.regions.forEach(function (q) { q.r = null; q.done = false; }); order.length = 0; done = false; sweep = -1; bake(); }
      build(); bake();
      var band = null;
      return {
        regions: F.regions, box: { x: ox, y: oy, k: k, w: F.w, h: F.h }, isDone: function () { return done; },
        reset: reset, demo: function () { if (done) reset(); demo = true; },
        step: function (dt) {
          sparks.step(dt);
          if ((demo || env.auto) && !done && (wait -= dt) <= 0) {
            wait = demo ? 0.09 : 0.7; // slow and calm when it plays by itself on the overlay
            var rest = F.regions.filter(function (q) { return q.r == null; });
            if (rest.length) {
              var q = rest[0], s = 0;
              // find a point inside the region by sampling the figure
              do { q.sx = Math.random() * F.w; q.sy = Math.random() * F.h; } while (!probe.isPointInPath(q.p, q.sx, q.sy) && ++s < 400);
              light(q, q.sx, q.sy);
            }
          }
          for (var i = order.length - 1, baked = false; i >= 0; i--) {
            order[i].r += dt * 420;
            if (order[i].r > 330) { order[i].done = true; order.splice(i, 1); baked = true; }
          }
          if (baked) bake();
          if (!done && !order.length && F.regions.every(function (q) { return q.done; })) {
            done = true; sweep = 0; hold = 9;
            demo = false;
            env.haptic("success"); env.event("complete");
          }
          if (sweep >= 0 && (sweep += dt / 1.7) > 1) {
            sweep = -1;
            sparks.burst(ox + F.w * k / 2, oy + F.h * k * 0.35, Math.round(60 * env.particles), tones.dust, 260, { gravity: 120, size: 14, life: 1.6 });
          }
          if (done && env.overlay && (hold -= dt) <= 0) { reset(); wait = 1; }
        },
        draw: function (c) {
          c.globalAlpha = 1;
          c.drawImage(base, ox, oy, F.w * k, F.h * k);
          if (done && env.overlay) c.globalAlpha = Math.max(0, Math.min(1, hold)); // fade out before starting over
          c.drawImage(lit, ox, oy, F.w * k, F.h * k);
          c.globalAlpha = 1;
          if (order.length) {
            c.save(); c.translate(ox, oy); c.scale(k, k);
            order.forEach(function (q) {
              c.save(); c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.clip(); paint(c, q); c.restore();
            });
            c.restore();
          }
          if (sweep >= 0) {
            // gold sweep masked by the finished picture; only alive for 1.7 s
            band = band || S.make(F.w, F.h, Math.min(1, res), function () {});
            var g = band.getContext("2d"), z = band.width, y = band.height, at = (sweep * 1.5 - 0.25) * (z + y);
            g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "copy"; g.drawImage(lit, 0, 0, z, y);
            g.globalCompositeOperation = "source-in";
            var l = g.createLinearGradient(at / 2 - z * 0.2, at / 2 - z * 0.2, at / 2 + z * 0.2, at / 2 + z * 0.2);
            l.addColorStop(0, "rgba(255,214,110,0)"); l.addColorStop(0.5, "rgba(255,226,140,.7)"); l.addColorStop(1, "rgba(255,214,110,0)");
            g.fillStyle = l; g.fillRect(0, 0, z, y);
            c.globalCompositeOperation = "lighter"; c.drawImage(band, ox, oy, F.w * k, F.h * k); c.globalCompositeOperation = "source-over";
          }
          sparks.draw(c);
        },
        pointer: function (type, x, y) {
          if (type === "up") { px = null; return; }
          if (type === "down" || !px) px = [x, y];
          demo = false;
          // interpolate fast swipes so no region is skipped
          var d = Math.hypot(x - px[0], y - px[1]), n = Math.max(1, Math.ceil(d / 14));
          for (var i = 1; i <= n; i++) brush(px[0] + (x - px[0]) * i / n, px[1] + (y - px[1]) * i / n);
          px = [x, y];
        }
      };
    };
  }
  root.Figures = { fuGoat: fuGoat, kadomatsu: kadomatsu };
  root.Effects.register("fu", coloring(fuGoat, { fill: "rgba(120,20,22,.34)", softFill: "rgba(243,201,105,.24)", line: "rgba(243,201,105,.62)", lead: "#5e0a0e", dust: ["#ffd166", "#fff0b8", "#ff8d85"] }));
  root.Effects.register("kadomatsu", coloring(kadomatsu, { fill: "rgba(40,84,68,.34)", softFill: "rgba(247,244,234,.22)", line: "rgba(230,214,160,.6)", lead: "#183b2e", dust: ["#efdca4", "#fffdf5", "#d8b765"] }));
})(window);
