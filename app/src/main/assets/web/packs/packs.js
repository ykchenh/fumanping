/* Country/language pack registry. A pack is one folder: packs/<id>/pack.json (text, theme, calendar, effects, festivals).
 * The Kotlin side reads the same JSON through PackRepo, so names and festival rules have a single source. */
(function (root) {
  "use strict";
  var IDS = ["zh-CN", "zh-TW", "ja", "ko"], EXTRA = ["ja", "ko"], packs = {};

  /* Extra packs stay out of sight until the user enables them; while hidden, anything pointing at one means zh-CN. */
  function resolveId(setting, locale, extraPacks) {
    var id = wanted(setting, locale);
    return isExtra(id) && !extraPacks ? "zh-CN" : id;
  }
  function isExtra(id) { return EXTRA.indexOf(id) >= 0; }
  function wanted(setting, locale) {
    if (IDS.indexOf(setting) >= 0) return setting;
    var l = String(locale || "").replace(/_/g, "-").toLowerCase();
    if (/^zh/.test(l)) return /hant|-tw|-hk|-mo/.test(l) ? "zh-TW" : "zh-CN";
    if (/^ja/.test(l)) return "ja";
    if (/^ko/.test(l)) return "ko";
    return "zh-CN";
  }
  function format(text, vars) {
    return String(text == null ? "" : text).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? vars[k] : m;
    });
  }
  var api = {
    IDS: IDS, isExtra: isExtra, resolveId: resolveId, format: format,
    load: function () {
      return Promise.all(IDS.map(function (id) {
        return fetch("packs/" + id + "/pack.json").then(function (r) { return r.json(); }).then(function (p) { packs[id] = p; });
      }));
    },
    get: function (id) { return packs[id]; },
    effect: function (pack, id) { return pack.effects.filter(function (e) { return e.id === id; })[0] || null; }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Packs = api;
})(typeof window !== "undefined" ? window : globalThis);
