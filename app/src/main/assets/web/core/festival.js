/* Festival dates, countdowns, recommendation windows and lunar text, all driven by pack data. */
(function (root) {
  "use strict";
  var L = root.Lunar || require("./lunar.js"), DAY = L.DAY;

  function occurrences(f, ts, cal) {
    var y = new Date(ts).getUTCFullYear(), out = [];
    for (var i = -1; i <= 2; i++) {
      out.push(f.type === "solar" ? L.stamp(y + i, f.month, f.day)
        : f.type === "lunarEve" ? L.lunarEve(y + i, cal) : L.toSolar(y + i, f.month, f.day, cal));
    }
    return out.filter(function (v) { return v != null; });
  }
  function next(pack, f, ts) {
    var t = occurrences(f, ts, pack.calendar).filter(function (v) { return v >= ts; })[0];
    return t == null ? null : { festival: f, date: t, days: Math.round((t - ts) / DAY) };
  }
  function list(pack, ts) {
    return pack.festivals.map(function (f) { return next(pack, f, ts); }).filter(Boolean)
      .sort(function (a, b) { return a.days - b.days; });
  }
  /* Active window closest to its festival day wins; pack order breaks ties. */
  function active(pack, ts) {
    var best = null;
    pack.festivals.forEach(function (f) {
      occurrences(f, ts, pack.calendar).forEach(function (t) {
        var off = Math.round((ts - t) / DAY);
        if (off < -f.before || off > f.after) return;
        if (!best || Math.abs(off) < Math.abs(best.offset)) best = { festival: f, date: t, offset: off, key: pack.id + ":" + f.id + ":" + L.iso(t) };
      });
    });
    return best;
  }
  /* Dec 31 always counts down to New Year; otherwise to the pack's main festival. */
  function countdown(pack, ts) {
    var d = new Date(ts);
    if (d.getUTCMonth() === 11 && d.getUTCDate() === 31) return { newYear: true, year: d.getUTCFullYear() + 1, days: 1 };
    var f = pack.festivals.filter(function (x) { return x.id === pack.primary; })[0], n = next(pack, f, ts);
    return n && { newYear: false, name: f.name, days: n.days, date: n.date };
  }
  /* Music mood: lively on festival days and from Xiaonian to the day after the Lantern Festival, calm otherwise.
   * The Japan and Korea packs always use the calm loop, which has no gong or drum. */
  function mood(pack, ts) {
    if (pack.primary !== "spring") return "calm";
    var l = L.fromSolar(ts, pack.calendar), season = l && !l.leap && ((l.month === 12 && l.day >= 23) || (l.month === 1 && l.day <= 16));
    return season || active(pack, ts) ? "lively" : "calm";
  }
  var DIGITS = "一二三四五六七八九十";
  function cnDay(d) {
    if (d === 10) return "初十";
    if (d === 20) return "二十";
    if (d === 30) return "三十";
    return ["初", "十", "廿"][Math.floor(d / 10)] + DIGITS[d % 10 - 1];
  }
  function yearText(pack, year) {
    var t = pack.lunar, s = L.stem(year), b = L.branch(year);
    return t.yearFmt.replace("{ganzhi}", t.stems[s] + t.branches[b]).replace("{zodiac}", t.zodiac[b]);
  }
  function lunarText(pack, ts, withYear) {
    var l = L.fromSolar(ts, pack.calendar), t = pack.lunar;
    if (!l) return "";
    var day = t.days === "cn" ? cnDay(l.day) : t.dayFmt.replace("{d}", l.day), sep = pack.id === "ko" ? " " : "";
    var text = (l.leap ? t.leap : "") + t.months[l.month - 1] + sep + day;
    // Japan has counted zodiac years from January 1 since 1873
    return withYear ? yearText(pack, t.zodiacSolar ? new Date(ts).getUTCFullYear() : l.year) + " " + text : text;
  }
  function blessing(pack, ts) {
    var n = Math.floor(ts / DAY);
    return pack.blessings[((n * 7) % pack.blessings.length + pack.blessings.length) % pack.blessings.length];
  }
  var api = { next: next, list: list, active: active, countdown: countdown, lunarText: lunarText, yearText: yearText, blessing: blessing, mood: mood };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Festival = api;
})(typeof window !== "undefined" ? window : globalThis);
