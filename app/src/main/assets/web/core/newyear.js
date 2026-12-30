/* New Year slice: Dec 31 23:59 countdown card -> midnight fireworks + haptics; plus a 10 s rehearsal. */
(function (root) {
  "use strict";
  /* Seconds left to the local New Year if inside the last minute, 0 during the first minute after it, else null. */
  function phase(d) {
    if (d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 23 && d.getMinutes() === 59) {
      return { left: 60 - d.getSeconds() - d.getMilliseconds() / 1000, year: d.getFullYear() + 1 };
    }
    if (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() === 0) return { left: 0, year: d.getFullYear() };
    return null;
  }
  function msToCountdown(d) { return new Date(d.getFullYear(), 11, 31, 23, 59, 0).getTime() - d.getTime(); }

  function Slice(opt) { this.o = opt; this.timer = 0; this.rehearsal = null; this.showing = null; this.lastSec = null; }
  Slice.prototype.check = function () {
    clearTimeout(this.timer);
    var self = this, now = this.o.now(), p = this.rehearsal ? { left: (this.rehearsal.end - now.getTime()) / 1000, year: this.rehearsal.year } : phase(now), wait;
    if (p && p.left > 0) {
      this.showing = p;
      var sec = Math.ceil(p.left);
      if (sec !== this.lastSec) { this.lastSec = sec; this.o.tick(sec, p.year); }
      wait = (p.left - (sec - 1)) * 1000 + 8;
    } else if (p && (this.rehearsal || this.showing || !this.o.celebrated(p.year))) {
      if (!this.rehearsal) this.o.markCelebrated(p.year);
      this.o.midnight(p.year, !!this.rehearsal);
      this.rehearsal = null; this.showing = null; this.lastSec = null; wait = 61000;
    } else {
      if (this.showing) { this.showing = null; this.lastSec = null; this.o.cancel(); }
      var ms = msToCountdown(now);
      wait = ms > 0 ? Math.min(ms + 5, 15 * 60000) : 15 * 60000;
    }
    this.timer = setTimeout(function () { self.check(); }, wait);
  };
  Slice.prototype.rehearse = function (seconds) {
    var n = this.o.now();
    this.rehearsal = { end: n.getTime() + seconds * 1000, year: n.getMonth() >= 6 ? n.getFullYear() + 1 : n.getFullYear() };
    this.lastSec = null; this.check();
  };
  Slice.prototype.stop = function () {
    clearTimeout(this.timer);
    if (this.rehearsal || this.showing) { this.rehearsal = null; this.showing = null; this.lastSec = null; this.o.cancel(); }
  };
  var api = { phase: phase, msToCountdown: msToCountdown, Slice: Slice };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.NewYear = api;
})(typeof window !== "undefined" ? window : globalThis);
