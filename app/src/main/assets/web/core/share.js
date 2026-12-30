/* Share card, 1080x1440. The artwork is a real effect simulated off-screen, so it needs no image assets. */
(function (root) {
  "use strict";
  var SCENES = {
    "zh-CN": { newyear: ["fireworks", "lantern"], spring: ["fu"] }, "zh-TW": { newyear: ["fireworks", "lantern"], spring: ["fu"] },
    ja: { newyear: ["kadomatsu"], spring: ["hinode"] }, ko: { newyear: ["bokjumeoni"], spring: ["saekdong"] }
  };
  function fit(g, text, size, max, weight) {
    do { g.font = weight + " " + size + "px 'Noto Serif CJK SC','Noto Serif SC','Songti SC',serif"; size -= 2; } while (g.measureText(text).width > max && size > 12);
  }
  /* The card always names the year being welcomed: second half of the year points at the next one. */
  function years(ts, pack) {
    var d = new Date(ts), y = d.getUTCFullYear(), ny = d.getUTCMonth() >= 6 ? y + 1 : y, end = root.Lunar.toSolar(y, 1, 15, pack.calendar);
    return { newyear: ny, spring: ts > end ? y + 1 : y };
  }
  function render(pack, edition, ts) {
    var c = document.createElement("canvas"), g = c.getContext("2d"), W = 360, H = 480, K = 3, t = pack.theme, noop = function () {};
    c.width = W * K; c.height = H * K; g.scale(K, K);
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, t.bg0); bg.addColorStop(0.55, t.bg1); bg.addColorStop(1, t.bg2);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    SCENES[pack.id][edition].forEach(function (id) {
      var env = { w: W, h: id === "saekdong" ? 370 : H, overlay: false, pack: pack, safeTop: 18, safeBottom: 0, intensity: 1.2, particles: 1, glow: true, dpr: K, tilt: { x: 0, y: 1 }, haptic: noop, event: noop };
      var e = root.Effects.create(id, env), n = 60;
      if (e.demo) { e.demo(); n = 420; }
      if (id === "fireworks") { e.strings.length = 0; n = 0; for (var tries = 0; tries < 900 && e.shells.filter(function (s) { return s.parts && s.t > 0.3 && s.t < 0.9; }).length < 2; tries++) e.step(1 / 30); }
      while (n-- > 0) e.step(1 / 30);
      if (id === "saekdong" || id === "bokjumeoni") g.globalAlpha = 1;
      e.draw(g);
      g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    });
    var shade = g.createLinearGradient(0, 250, 0, 345);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, t.bg2);
    g.fillStyle = shade; g.fillRect(0, 250, W, H - 250);
    var y = years(ts, pack)[edition], s = pack.share, spring = edition === "spring";
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillStyle = t.accent; fit(g, String(y), 58, 300, 700); g.fillText(String(y), W / 2, 342);
    g.fillStyle = t.text; var title = spring ? s.springTitle : s.newyearTitle; fit(g, title, 36, 316, 700); g.fillText(title, W / 2, 384);
    var sub = spring ? s.springSub : s.newyearSub; fit(g, sub, 15, 310, 400); g.fillText(sub, W / 2, 408);
    g.fillStyle = t.accent; g.fillRect(W / 2 - 18, 420, 36, 1.4);
    var line = root.Festival.blessing(pack, ts); fit(g, line, 15, 310, 400); g.fillText(line, W / 2, 441);
    g.globalAlpha = 0.72; g.fillStyle = t.text;
    var d = new Date(ts), foot = d.getUTCFullYear() + "." + (d.getUTCMonth() + 1) + "." + d.getUTCDate() + "  " + pack.ui.lunarPrefix + " " + root.Festival.lunarText(pack, ts, true) + "  ·  " + pack.appName; fit(g, foot, 11, 310, 400); g.fillText(foot, W / 2, 461);
    g.globalAlpha = 1; g.strokeStyle = t.accent; g.lineWidth = 1.2; g.strokeRect(9, 9, W - 18, H - 18);
    return c;
  }
  root.ShareCard = { render: render, years: years };
})(window);
