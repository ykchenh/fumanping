/* Pre-rendered sprites. Every glow in the app is a cached radial-gradient bitmap drawn with "lighter";
 * shadowBlur and per-frame gradients for lamps/particles are deliberately not used. */
(function (root) {
  "use strict";
  var cache = {};
  function make(w, h, scale, draw) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w * scale));
    c.height = Math.max(1, Math.ceil(h * scale));
    var g = c.getContext("2d");
    g.scale(scale, scale);
    draw(g, w, h);
    c.lw = w; c.lh = h;
    return c;
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function glow(color) {
    return cache["g" + color] || (cache["g" + color] = make(64, 64, 1, function (g) {
      var r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, hexA(color, 1));
      r.addColorStop(0.18, hexA(color, 0.62));
      r.addColorStop(0.45, hexA(color, 0.16));
      r.addColorStop(1, hexA(color, 0));
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    }));
  }
  /* Bright core + short halo, for sparks. */
  function spark(color) {
    return cache["s" + color] || (cache["s" + color] = make(24, 24, 1, function (g) {
      var r = g.createRadialGradient(12, 12, 0, 12, 12, 12);
      r.addColorStop(0, "#ffffff");
      r.addColorStop(0.2, hexA(color, 1));
      r.addColorStop(0.5, hexA(color, 0.3));
      r.addColorStop(1, hexA(color, 0));
      g.fillStyle = r;
      g.fillRect(0, 0, 24, 24);
    }));
  }
  function put(ctx, img, x, y, size, alpha) {
    if (alpha <= 0.004) return;
    ctx.globalAlpha = alpha > 1 ? 1 : alpha;
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
  }
  /* Thick polyline as one fillable path: same winding everywhere so the nonzero rule gives a clean union. */
  function thick(path, pts, width) {
    var r = width / 2;
    pts.forEach(function (p) { path.moveTo(p[0] + r, p[1]); path.arc(p[0], p[1], r, 0, Math.PI * 2); });
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      var nx = -dy / l * r, ny = dx / l * r;
      path.moveTo(a[0] - nx, a[1] - ny);
      path.lineTo(b[0] - nx, b[1] - ny);
      path.lineTo(b[0] + nx, b[1] + ny);
      path.lineTo(a[0] + nx, a[1] + ny);
      path.closePath();
    }
    return path;
  }
  /* The character Fu as stroke data on a 100x100 grid: self-drawn, no font dependency. */
  var FU = [
    [[24, 7], [33, 18]],
    [[9, 30], [42, 30], [30, 47], [7, 68]],
    [[27, 50], [27, 95]],
    [[33, 51], [43, 62]],
    [[51, 11], [93, 11]],
    [[57, 25], [57, 43]], [[57, 25], [87, 25], [87, 43]], [[57, 43], [87, 43]],
    [[53, 57], [53, 93]], [[53, 57], [92, 57], [92, 93]], [[72, 57], [72, 93]], [[53, 75], [92, 75]], [[53, 93], [92, 93]]
  ];
  function fuPaths(x, y, size, weight) {
    var k = size / 100;
    return FU.map(function (s) {
      return thick(new Path2D(), s.map(function (p) { return [x + p[0] * k, y + p[1] * k]; }), (weight || 9) * k);
    });
  }
  /* Small additive particle pool shared by effects (coins, dust, sparks). */
  function Sparks(max) { this.list = []; this.max = max || 160; }
  Sparks.prototype.burst = function (x, y, n, colors, speed, opt) {
    opt = opt || {};
    for (var i = 0; i < n && this.list.length < this.max; i++) {
      var a = Math.random() * 6.283, v = speed * (0.35 + Math.random() * 0.75);
      this.list.push({ x: x, y: y, vx: Math.cos(a) * v + (opt.vx || 0), vy: Math.sin(a) * v + (opt.vy || 0), t: 0,
        life: (opt.life || 0.9) * (0.7 + Math.random() * 0.6), size: (opt.size || 9) * (0.6 + Math.random() * 0.8),
        g: opt.gravity == null ? 130 : opt.gravity, c: colors[i % colors.length] });
    }
  };
  Sparks.prototype.step = function (dt) {
    for (var i = this.list.length - 1; i >= 0; i--) {
      var p = this.list[i];
      p.t += dt;
      if (p.t > p.life) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); continue; }
      var d = Math.exp(-1.6 * dt);
      p.vx *= d; p.vy = p.vy * d + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  };
  Sparks.prototype.draw = function (ctx) {
    if (!this.list.length) return;
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i], k = 1 - p.t / p.life;
      put(ctx, spark(p.c), p.x, p.y, p.size * (0.5 + k * 0.5), k * 1.3);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  };
  root.Sprites = { make: make, glow: glow, spark: spark, put: put, thick: thick, fuPaths: fuPaths, hexA: hexA, Sparks: Sparks };
})(window);
