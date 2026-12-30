/* Render loop: one canvas, fps caps, adaptive quality, effect lifecycle.
 * env.auto is true only while nobody can touch the effect (overlay passthrough): interactive effects then play by themselves.
 * Effect contract: factory(env) -> { step(dt), draw(ctx), pointer?(type,x,y,vx,vy), reset?(), demo?(), usesTilt? } */
(function (root) {
  "use strict";
  var LEVELS = [
    { dpr: 2, particles: 1, glow: true, fps: 60 },
    { dpr: 1.5, particles: 0.75, glow: true, fps: 60 },
    { dpr: 1.25, particles: 0.55, glow: true, fps: 30 },
    { dpr: 1, particles: 0.4, glow: false, fps: 30 }
  ];
  var registry = {};
  function Engine(canvas, overlay) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.overlay = overlay;
    this.level = overlay ? 1 : 0;
    this.active = null; this.activeId = null; this.celebration = null;
    this.paused = false; this.awake = true;
    this.raf = 0; this.last = 0; this.cost = 0; this.gap = 0; this.samples = 0; this.calm = 0;
    this.env = {
      w: 1, h: 1, overlay: overlay, auto: overlay, gift: function () { return null; }, pack: null, safeTop: 24, safeBottom: 12, intensity: 1, particles: 1, glow: true,
      tilt: { x: 0, y: 1 }, haptic: function () {}, event: function () {}
    };
    this.tiltTarget = { x: 0, y: 1 };
    var self = this;
    this.tick = function (now) { self.frame(now); };
    this.applyLevel();
  }
  Engine.prototype.fps = function () { return this.overlay ? 30 : LEVELS[this.level].fps; };
  Engine.prototype.applyLevel = function () {
    var q = LEVELS[this.level];
    this.env.particles = q.particles; this.env.glow = q.glow;
    this.resize();
  };
  Engine.prototype.resize = function () {
    var w = Math.max(1, root.innerWidth), h = Math.max(1, root.innerHeight);
    var dpr = Math.min(root.devicePixelRatio || 1, LEVELS[this.level].dpr);
    var changed = w !== this.env.w || h !== this.env.h;
    this.dpr = dpr; this.env.dpr = dpr; this.env.w = w; this.env.h = h;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    if (changed && this.activeId) this.start(this.activeId);
    else this.drawOnce();
  };
  Engine.prototype.start = function (id) {
    if (!registry[id]) return false;
    this.active = registry[id](this.env); this.activeId = id;
    this.drawOnce(); this.kick();
    return true;
  };
  Engine.prototype.celebrate = function (seconds) {
    var c = registry.fireworks(this.env, { finale: true });
    c.left = seconds; this.env.celebrating = true; this.celebration = c; this.kick();
  };
  Engine.prototype.running = function () { return this.awake && (!this.paused || !!this.celebration); };
  Engine.prototype.kick = function () {
    if (!this.raf && this.running()) { this.last = 0; this.raf = requestAnimationFrame(this.tick); }
  };
  Engine.prototype.setPaused = function (v) { this.paused = v; this.kick(); };
  Engine.prototype.setAwake = function (v) { this.awake = v; this.kick(); };
  Engine.prototype.setTilt = function (x, y) { this.tiltTarget.x = x; this.tiltTarget.y = y; };
  Engine.prototype.render = function () {
    var c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, this.env.w, this.env.h);
    if (this.active) this.active.draw(c);
    if (this.celebration) { c.globalAlpha = 1; this.celebration.draw(c); }
  };
  Engine.prototype.drawOnce = function () { if (this.active) this.render(); };
  Engine.prototype.frame = function (now) {
    this.raf = 0;
    if (!this.running()) return;
    this.raf = requestAnimationFrame(this.tick);
    var target = 1000 / this.fps();
    if (this.last && now - this.last < target - 3) return;
    var gap = this.last ? now - this.last : target, dt = Math.min(0.05, gap / 1000);
    this.last = now;
    var t = this.env.tilt, k = Math.min(1, dt * 5);
    t.x += (this.tiltTarget.x - t.x) * k; t.y += (this.tiltTarget.y - t.y) * k;
    var t0 = performance.now();
    if (this.active && !this.paused) this.active.step(dt);
    if (this.celebration) {
      this.celebration.step(dt); this.celebration.left -= dt;
      if (this.celebration.left <= 0 && this.celebration.idle()) { this.celebration = null; this.env.celebrating = false; }
      else if (this.celebration.left <= 0) this.celebration.stopLaunching();
    }
    this.render();
    this.govern(performance.now() - t0, gap, target);
  };
  /* Step quality down when script cost or real frame gaps exceed budget; recover slowly, never on a single spike. */
  Engine.prototype.govern = function (cost, gap, target) {
    this.cost += (cost - this.cost) * 0.05;
    if (gap < 250) this.gap += (gap - this.gap) * 0.05;
    if (++this.samples < 90) return;
    this.samples = 0;
    if ((this.cost > target * 0.55 || this.gap > target * 1.45) && this.level < 3) {
      this.level++; this.calm = -10; this.gap = 0; this.applyLevel();
    } else if (this.cost < target * 0.2 && this.gap < target * 1.12) {
      if (++this.calm >= 12 && this.level > (this.overlay ? 1 : 0)) { this.level--; this.calm = 0; this.applyLevel(); }
    } else this.calm = Math.min(this.calm, 0);
  };
  root.Effects = { register: function (id, f) { registry[id] = f; }, create: function (id, env) { return registry[id](env); }, has: function (id) { return !!registry[id]; }, ids: function () { return Object.keys(registry); } };
  root.Engine = Engine;
})(window);
