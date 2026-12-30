/* Background music. One loop is synthesised in memory (plucked strings, drum, woodblock, small gong; original pentatonic
 * tune, no audio files) and then simply repeated by a single buffer source, so playing it costs almost nothing.
 * "lively" is for festival days, "calm" (slower, no drum or gong) for the rest of the year and for the Japan and Korea packs. */
(function (root) {
  "use strict";
  var SR = 24000, SLICE_MS = 5;
  // numbered notation, eighth notes: , = octave down, ' = octave up, ~ = tremolo, . = let it ring
  var TUNE = [
    "5 . 6 5 3 . 5 .", "1' . 6 5 3 2 3 .", "5 . 3 2 1 2 3 5", "2~ . . 3 2 . . .",
    "5 . 6 5 3 . 5 .", "1' . 2' 1' 6 5 6 .", "5 3 2 3 5 . 2 3", "1~ . . 5, 1 . . .",
    "1' . 1' 2' 3' . 2' 1'", "6 . 1' 6 5 . . .", "6 . 6 1' 2' . 1' 6", "5~ . . 6 5 . 3 .",
    "3 . 5 . 6 . 1' .", "2' 1' 6 1' 5 . 3 .", "2 3 5 3 2 . 1 2", "1~ . . . 5, . . ."
  ];
  var BASS = "1 6 1 5 1 6 5 1 1 6 2 1 6 5 5 1".split(" ");
  var STEP = { 1: 0, 2: 2, 3: 4, 5: 7, 6: 9 };
  var MOODS = { lively: { bpm: 112, volume: 0.6 }, calm: { bpm: 84, volume: 0.5 } };

  function midi(token) { return 62 + STEP[token.charAt(0)] + (token.indexOf("'") > 0 ? 12 : 0) - (token.indexOf(",") > 0 ? 12 : 0); }
  function noise(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; }; }

  /* ---------- Instruments: each returns one mono Float32Array ---------- */
  /* Karplus-Strong string; the all-pass gives the fractional delay, without it the high notes are out of tune. */
  function pluck(note, seconds) {
    var freq = 440 * Math.pow(2, (note - 69) / 12), period = SR / freq, n = Math.floor(period - 0.6), d = period - 0.5 - n, a = (1 - d) / (1 + d);
    var rnd = noise(note * 7919 + 1), raw = new Float32Array(n), line = new Float32Array(n), out = new Float32Array(Math.round(SR * seconds));
    var i, k, x, y, low = 0, mean = 0, prev = 0, inPrev = 0, outPrev = 0, loss = Math.pow(0.001, period / SR / (seconds * 2.2)), pick = Math.max(1, Math.round(n * 0.14));
    for (i = 0; i < n; i++) { low += (rnd() - low) * 0.42; raw[i] = low; }
    for (i = 0; i < n; i++) { line[i] = raw[i] - raw[(i - pick + n) % n]; mean += line[i] / n; }
    for (i = 0; i < n; i++) line[i] -= mean;
    for (i = 0, k = 0; i < out.length; i++) {
      x = line[k]; y = loss * 0.5 * (x + prev); prev = x;
      outPrev = a * y + inPrev - a * outPrev; inPrev = y; line[k] = outPrev;
      out[i] = x * Math.min(1, i / 24) * Math.min(1, (out.length - i) / (out.length * 0.25));
      if (++k === n) k = 0;
    }
    return level(out);
  }
  function tones(seconds, attack, parts, glide) {
    var out = new Float32Array(Math.round(SR * seconds));
    parts.forEach(function (p) {
      var amp = p[1], decay = Math.exp(-1 / (p[2] * SR)), turn = 0;
      for (var i = 0, ph = 0; i < out.length && amp > 0.0004; i++, amp *= decay) {
        if (i % 32 === 0) turn = 2 * Math.PI * p[0] * glide(i / SR) / SR;
        ph += turn; out[i] += Math.sin(ph) * amp * Math.min(1, i / (attack * SR));
      }
    });
    for (var j = 0, f = Math.round(SR * 0.02); j < f; j++) out[out.length - 1 - j] *= j / f;
    return level(out);
  }
  function level(a) { var m = 1e-9, i; for (i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); for (i = 0; i < a.length; i++) a[i] /= m; return a; }
  var KIT = {
    drum: function () { return tones(0.5, 0.002, [[74, 1, 0.13], [128, 0.35, 0.05]], function (t) { return 1 + 0.9 * Math.exp(-t / 0.025); }); },
    block: function () { return tones(0.16, 0.001, [[880, 1, 0.022], [1460, 0.45, 0.014]], function () { return 1; }); },
    // a small opera gong: inharmonic, and its pitch creeps up after the stroke
    gong: function () { return tones(2.6, 0.008, [[392, 1, 0.8], [588, 0.5, 0.55], [811, 0.42, 0.4], [1127, 0.25, 0.25], [1493, 0.14, 0.14]], function (t) { return 1.05 - 0.07 * Math.exp(-t / 0.16); }); }
  };

  /* ---------- Score: [instrument or MIDI note, time in eighths, gain, pan -1..1] ---------- */
  function score(mood) {
    var ev = [], lively = mood === "lively";
    TUNE.forEach(function (bar, b) {
      var at = b * 8, root_ = midi(BASS[b]) - 12;
      bar.split(" ").forEach(function (tok, i) {
        if (tok === ".") return;
        var note = midi(tok), g = (i % 4 === 0 ? 0.62 : 0.5) * (lively ? 1 : 0.85);
        ev.push([note, at + i, g, -0.12]);
        ev.push([note, at + i + 0.75, g * 0.16, 0.5]); // a little room
        if (lively && b >= 12 && i % 2 === 0) ev.push([note + 12, at + i, g * 0.22, 0.3]);
        if (lively && tok.indexOf("~") > 0) for (var k = 1; k < 6; k++) ev.push([note, at + i + k / 2, 0.2 + 0.03 * k, -0.12]);
      });
      ev.push([root_, at, lively ? 0.5 : 0.42, 0.1]);
      ev.push([root_ + 7, at + 4, lively ? 0.36 : 0.26, 0.1]);
      (lively ? [2, 3, 6, 7] : [2, 6]).forEach(function (i, n) { ev.push([root_ + (n % 2 ? 19 : 12), at + i, lively ? 0.17 : 0.15, 0.38]); });
      if (!lively) { if (b % 2) ev.push(["block", at + 6, 0.07, -0.4]); return; }
      ev.push(["drum", at, 0.42, 0]); ev.push(["drum", at + 5, 0.2, 0]);
      if (b % 4 === 3) { ev.push(["drum", at + 6, 0.24, 0]); ev.push(["drum", at + 7, 0.3, 0]); }
      [2, 3, 6].forEach(function (i) { ev.push(["block", at + i, i === 3 ? 0.09 : 0.14, -0.4]); });
      if (b % 8 === 0) ev.push(["gong", at, 0.2, 0.25]);
      if (b % 8 === 4) ev.push(["gong", at, 0.11, 0.25]);
    });
    return ev;
  }

  /* Renders in small steps. Notes that ring past the end are written to the start, so the loop has no seam. */
  function Render(mood) {
    this.eighth = 30 / MOODS[mood].bpm; this.length = Math.round(TUNE.length * 8 * this.eighth * SR);
    this.left = new Float32Array(this.length); this.right = new Float32Array(this.length);
    this.events = score(mood); this.next = 0; this.cache = {};
  }
  Render.prototype.step = function () {
    var e = this.events[this.next], key = e[0], s = this.cache[key], L = this.left, R = this.right, n = this.length;
    if (!s) { this.cache[key] = typeof key === "number" ? pluck(key, key < 58 ? 2.4 : 1.7) : KIT[key](); return true; }
    this.next++;
    var p = Math.round(e[1] * this.eighth * SR) % n, gl = e[2] * Math.sqrt((1 - e[3]) / 2), gr = e[2] * Math.sqrt((1 + e[3]) / 2);
    for (var i = 0; i < s.length; i++) { L[p] += s[i] * gl; R[p] += s[i] * gr; if (++p === n) p = 0; }
    return this.next < this.events.length;
  };
  Render.prototype.finish = function () {
    var m = 0, L = this.left, R = this.right, i;
    for (i = 0; i < this.length; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]));
    this.gain = 0.9 / m; // applied by the gain node, so the samples need no second pass
    this.cache = null;
  };

  /* ---------- Player ---------- */
  /* The app and the overlay are two pages, each with its own player. Only the page holding this lock makes sound, so a
   * hand-over cannot double up, however late the other page hears that it is hidden. A closed page loses the lock. */
  var LOCK = "festival-music", FADE_OUT = 0.06;
  function Player() { this.on = false; this.held = false; this.release = null; this.turn = 0; this.mood = null; this.ctx = null; this.master = null; this.current = null; this.timer = 0; this.job = 0; }
  /* Safe to call at any time with the wanted state. Nothing is created until music is first wanted. */
  Player.prototype.set = function (on, mood) {
    var was = this.on, self = this; this.on = !!on;
    if (!on) {
      if (!was || !this.ctx) return;
      this.fade(this.master.gain, 0, FADE_OUT); this.yield(); clearTimeout(this.timer);
      this.timer = setTimeout(function () { if (!self.on) quiet(self.ctx.suspend()); }, 90); // a suspended context uses no CPU
      return;
    }
    if (!this.ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) { this.on = false; return; }
      try { this.ctx = new AC({ latencyHint: "playback" }); } catch (e) { this.on = false; return; }
      this.master = this.ctx.createGain(); this.master.gain.value = 0; this.master.connect(this.ctx.destination);
    }
    if (!was) { clearTimeout(this.timer); this.claim(); } else this.unlock();
    if (mood !== this.mood) this.load(mood);
  };
  Player.prototype.claim = function () {
    var self = this, turn = ++this.turn, locks = root.navigator && root.navigator.locks;
    function begin() {
      self.held = true; self.unlock();
      var g = self.master.gain, t = self.ctx.currentTime + FADE_OUT + 0.04; // the other page may still be fading out
      g.cancelScheduledValues(0); g.setValueAtTime(0, self.ctx.currentTime); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + 0.5);
    }
    if (!locks) { begin(); return; }
    quiet(locks.request(LOCK, function () {
      if (!self.on || turn !== self.turn) return null; // no longer wanted
      return new Promise(function (done) { self.release = done; begin(); });
    }));
  };
  Player.prototype.yield = function () { this.held = false; if (this.release) { this.release(); this.release = null; } };
  Player.prototype.unlock = function () { if (this.on && this.held && this.ctx && this.ctx.state !== "running") quiet(this.ctx.resume()); };
  Player.prototype.fade = function (param, to, seconds) {
    var t = this.ctx.currentTime; param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param.linearRampToValueAtTime(to, t + seconds);
  };
  Player.prototype.load = function (mood) {
    var self = this, job = ++this.job, r = new Render(mood); this.mood = mood;
    (function slice() {
      if (job !== self.job) return; // the mood changed again meanwhile
      var end = Date.now() + SLICE_MS, more = true;
      while (more && Date.now() < end) more = r.step();
      if (more) { setTimeout(slice, 4); return; }
      r.finish(); self.start(r, MOODS[mood].volume * r.gain);
    })();
  };
  Player.prototype.start = function (r, volume) {
    var c = this.ctx, b = c.createBuffer(2, r.length, SR), src = c.createBufferSource(), g = c.createGain(), old = this.current;
    b.copyToChannel(r.left, 0); b.copyToChannel(r.right, 1);
    src.buffer = b; src.loop = true; src.connect(g); g.connect(this.master); g.gain.value = 0; this.fade(g.gain, volume, 0.4); src.start();
    if (old) { this.fade(old.gain.gain, 0, 0.6); old.src.onended = function () { old.gain.disconnect(); }; old.src.stop(c.currentTime + 0.7); }
    this.current = { src: src, gain: g };
  };
  function quiet(promise) { if (promise && promise.catch) promise.catch(function () {}); }

  var api = { Player: Player, Render: Render, score: score, pluck: pluck, midi: midi, SR: SR, MOODS: MOODS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Music = api;
})(typeof window !== "undefined" ? window : globalThis);
