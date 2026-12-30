// node tests/panel_layout_test.mjs — replays Android's measure/layout rules for the floating panel, old and new version.
// Not a device test: LinearLayout/FrameLayout/ScrollView/View/Space rules are re-implemented from the framework source and
// text size is a generous estimate (line height 1.4 em). It proves the arithmetic, not the final pixels.
import fs from 'node:fs'; import path from 'node:path';
const M = new URL('../app/src/main/', import.meta.url).pathname; let n = 0, failed = 0;
const ok = (name, v, info = '') => { n++; if (!v) failed++; console.log(v ? '  ok' : 'FAIL', name, info); };
const EX = 'EXACTLY', AM = 'AT_MOST', UN = 'UNSPECIFIED', MATCH = -1, WRAP = -2;
const childSpec = ([mode, size], used, dim) => { const left = Math.max(0, size - used); return dim >= 0 ? [EX, dim] : mode === UN ? [UN, 0] : dim === MATCH ? [mode, left] : [AM, left]; };
const resolve = (want, [mode, size]) => mode === EX ? size : mode === AM ? Math.min(want, size) : want;
const lp = (w, h, weight = 0, m = {}) => ({ w, h, weight, t: 0, b: 0, l: 0, r: 0, ...m });
const box = (o, p) => ({ pad: 0, kids: [], ...o, lp: p });
const measure = {
  view: (v, w, h) => { v.mw = w[0] === UN ? 0 : w[1]; v.mh = h[0] === UN ? 0 : h[1]; },          // View.getDefaultSize: AT_MOST takes everything
  space: (v, w, h) => { v.mw = resolve(0, w); v.mh = resolve(0, h); },                              // Space.getDefaultSize2
  text: (v, w, h) => { const width = [...v.text].reduce((s, c) => s + (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7a3\uff00-\uffef]/.test(c) ? 1 : 0.6), 0) * v.size;
    const room = Math.max(v.size, (w[0] === UN ? 1e9 : w[1]) - 2 * v.px); v.mw = resolve(Math.min(width, room) + 2 * v.px, w);
    v.mh = resolve(Math.max(v.min || 0, (v.one ? 1 : Math.ceil(width / room)) * v.size * 1.4 + 2 * v.py), h); },
  image: (v, w, h) => { v.mw = resolve(v.s, w); v.mh = resolve(v.s, h); },
  scroll: (v, w, h) => { const c = v.kids[0]; measure[c.k](c, childSpec(w, 0, MATCH), [UN, 0]); v.mw = w[1]; v.mh = resolve(c.mh, h); },
  col: (v, w, h) => { let total = 2 * v.pad, weights = 0, mw = 0;
    for (const c of v.kids) { weights += c.lp.weight; const used = weights ? 0 : total; measure[c.k](c, childSpec(w, 2 * v.pad, c.lp.w), childSpec(h, 2 * v.pad + c.lp.t + c.lp.b + (weights ? 0 : used - 2 * v.pad), c.lp.h)); total += c.mh + c.lp.t + c.lp.b; mw = Math.max(mw, c.mw); }
    v.mh = resolve(Math.max(total, v.min || 0), h); v.mw = w[0] === EX ? w[1] : resolve(mw + 2 * v.pad, w); let excess = v.mh - total;
    if (weights && excess) for (const c of v.kids) if (c.lp.weight) { const share = excess * c.lp.weight / weights; excess -= share; weights -= c.lp.weight; measure[c.k](c, [EX, c.mw], [EX, Math.max(0, c.mh + share)]); }
    let y = v.pad; if (v.center) y += Math.max(0, (v.mh - total) / 2); for (const c of v.kids) { y += c.lp.t; c.y = y; y += c.mh + c.lp.b; } },
  row: (v, w, h) => { const fixed = v.kids.reduce((s, c) => s + c.lp.r, 0), sum = v.kids.reduce((s, c) => s + c.lp.weight, 0); let free = w[1] - fixed, mh = 0;
    for (const c of v.kids) if (!c.lp.weight) { measure[c.k](c, childSpec([AM, free], 0, c.lp.w), childSpec(h, 0, c.lp.h)); free -= c.mw; mh = Math.max(mh, c.mh); }
    for (const c of v.kids) if (c.lp.weight) { measure[c.k](c, [EX, free * c.lp.weight / sum], childSpec(h, 0, c.lp.h)); mh = Math.max(mh, c.mh); }
    v.mw = w[1]; v.mh = resolve(mh, h); for (const c of v.kids) c.y = 0; }
};
const strings = d => Object.fromEntries([...fs.readFileSync(`${M}res/${d}/strings.xml`, 'utf8').matchAll(/name="(\w+)">([^<]*)</g)].map(m => [m[1], m[2]]));
const LANG = { 'zh-CN': 'values', 'zh-TW': 'values-zh-rTW', ja: 'values-ja', ko: 'values-ko' };
const pack = id => JSON.parse(fs.readFileSync(`${M}assets/web/packs/${id}/pack.json`));
function build(id, font, isNew) { // all numbers in dp, mirroring FloatingControllerView.showPanel()
  const s = strings(LANG[id]), t = (text, size, px, py, p, o = {}) => ({ k: 'text', text, size: size * font, px, py, lp: p, ...o }), W1 = (r = 0) => lp(0, WRAP, 1, { r });
  const effects = pack(id).effects, rows = [];
  for (let i = 0; i < effects.length; i += 3) rows.push(box({ k: 'row', kids: [0, 1, 2].map(c => { const e = effects[i + c], p = W1(c < 2 ? 5 : 0);
    if (!e) return { k: isNew ? 'space' : 'view', lp: p };
    return box({ k: 'col', pad: 6.5, min: 56, center: true, kids: [{ k: 'image', s: 26, lp: lp(26, 26) }, t(e.short, 11.5, 0, 0, lp(WRAP, WRAP), { one: true })] }, p); }) }, lp(MATCH, WRAP, 0, { t: 8 })));
  const chip = (key, p) => t(s[key], 11.5, 6, 8, p, { key });
  const actions = [...(isNew ? [chip('panel_interact', lp(MATCH, WRAP, 0, { b: 6 }))] : []), box({ k: 'row', kids: [chip('panel_pause', W1(6)), chip('panel_open', W1())] }, lp(MATCH, WRAP, 0, { b: 6 })), box({ k: 'row', kids: [chip('panel_hide', W1(6)), chip('panel_stop', W1())] }, lp(MATCH, WRAP))];
  const head = box({ k: 'row', kids: [t(s.panel_effects, 13.5, 0, 0, W1()), t(s.badge_running, 10.5, 7, 2, lp(WRAP, WRAP))] }, lp(MATCH, WRAP));
  const list = isNew ? [box({ k: 'scroll', kids: [box({ k: 'col', kids: rows }, lp(MATCH, WRAP))] }, lp(MATCH, WRAP, 1))] : rows;
  return { card: box({ k: 'col', pad: 12, kids: [head, ...list, { k: 'image', s: 1, lp: lp(MATCH, 1, 0, { t: 10, b: 9 }) }, ...actions] }), actions, list };
}
/* win = window height (navigation bar already excluded by the system), top/bottom = insets used as padding by the new code. */
function place(id, { screen, nav, top }, fabY, font, isNew) {
  const p = build(id, font, isNew), win = screen - nav; let cardTop;
  if (isNew) { const pt = top + 8, pb = nav + 8; measure.col(p.card, [EX, 242], [AM, win - pt - pb]); cardTop = Math.min(Math.max(fabY - 20, pt), Math.max(pt, win - pb - p.card.mh)); }
  else { cardTop = Math.min(Math.max(fabY - 20, screen * 0.08), Math.max(screen * 0.08, screen - 316 - 24)); measure.col(p.card, [EX, 242], [AM, win - cardTop]); }
  const need = 11.5 * font * 1.4 + 16, rows = p.actions.map(a => { const h = a.kids ? Math.min(...a.kids.map(c => c.mh)) : a.mh; return { top: cardTop + a.y, bottom: cardTop + a.y + a.mh, h }; });
  return { visible: rows.every(r => r.h >= need - 0.01 && r.top >= top && r.bottom <= win && r.bottom <= cardTop + p.card.mh - 11.9), rows, cardTop, height: p.card.mh, list: p.list };
}
const phone = { screen: 800, nav: 24, top: 28 }, fmt = r => `card ${r.height.toFixed(0)}dp, action rows ${r.rows.map(q => q.h.toFixed(0)).join('/')}dp high`;
console.log('360x800dp phone, ball at its default height (38 %):');
for (const id of Object.keys(LANG)) { const o = place(id, phone, 304, 1, false), w = place(id, phone, 304, 1, true), zh = id.startsWith('zh');
  ok(`${id} old panel ${zh ? 'shows' : 'loses'} the action rows (reproduces the report)`, o.visible === zh, fmt(o)); ok(`${id} new panel shows all action rows`, w.visible, fmt(w)); }
console.log('sweep of the new panel: every pack x ball height 8-86 % x font scale:');
for (const [name, d, fonts] of [['360x640 3-button nav', { screen: 640, nav: 48, top: 24 }, [1, 1.3, 2]], ['360x800 gesture nav', phone, [1, 1.3, 2]], ['412x915 cutout', { screen: 915, nav: 48, top: 48 }, [1, 1.3, 2]], ['landscape, 360 high', { screen: 360, nav: 24, top: 24 }, [1, 1.3]]]) {
  let bad = [], total = 0, minList = 1e9;
  for (const id of Object.keys(LANG)) for (const f of fonts) for (let y = 0.08; y <= 0.861; y += 0.02) { const r = place(id, d, d.screen * y, f, true); total++; minList = Math.min(minList, r.list[0].mh); if (!r.visible) bad.push(`${id}@${y.toFixed(2)}x${f}`); }
  ok(name, !bad.length && minList >= 40, `${total} layouts, effect list never under ${minList.toFixed(0)}dp ${bad.slice(0, 4).join(' ')}`);
}
console.log(failed ? `FAILED ${failed}/${n}` : `PASS ${n} checks`); process.exitCode = failed ? 1 : 0;
