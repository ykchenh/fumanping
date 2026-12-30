// node tests/lunar_test.mjs — lunar, festival-window, pack and New Year logic (no browser)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), W = new URL('../app/src/main/assets/web/', import.meta.url).pathname;
const L = require(W + 'core/lunar.js'), F = require(W + 'core/festival.js'), P = require(W + 'packs/packs.js'), N = require(W + 'core/newyear.js');
let n = 0; const eq = (name, a, b) => { assert.deepEqual(a, b, name); n++; console.log('  ok', name, '=', typeof a === 'object' ? JSON.stringify(a) : a); };
const cn = (y, m, d) => L.iso(L.toSolar(y, m, d, 'cn')), kr = (y, m, d) => L.iso(L.toSolar(y, m, d, 'kr'));
eq('Spring Festival 2026', cn(2026, 1, 1), '2026-02-17'); eq('Spring Festival 2027', cn(2027, 1, 1), '2027-02-06'); eq('Lantern Festival 2026', cn(2026, 1, 15), '2026-03-03');
eq('2027 is a Goat year', '鼠牛虎兔龙蛇马羊猴鸡狗猪'[L.branch(2027)], '羊');
eq('Laba (2026-27 winter)', cn(2026, 12, 8), '2027-01-15'); eq('Xiaonian', cn(2026, 12, 23), '2027-01-30'); eq('New Year\'s Eve', L.iso(L.lunarEve(2026, 'cn')), '2027-02-05'); eq('Lantern Festival 2027', cn(2027, 1, 15), '2027-02-20');
eq('Spring Festival 1900/2000/2024/2025/2028/2100', [1900, 2000, 2024, 2025, 2028, 2100].map(y => cn(y, 1, 1)), ['1900-01-31', '2000-02-05', '2024-02-10', '2025-01-29', '2028-01-26', '2100-02-09']);
eq('Seollal 2024/2025/2026/2027', [2024, 2025, 2026, 2027].map(y => kr(y, 1, 1)), ['2024-02-10', '2025-01-29', '2026-02-17', '2027-02-07']);
for (const c of ['cn', 'kr']) { let bad = 0, days = 0; for (let t = Date.UTC(1900, 0, 31); t <= Date.UTC(2100, 11, 31); t += L.DAY) { const l = L.fromSolar(t, c); days++; if (!l || (!l.leap && L.toSolar(l.year, l.month, l.day, c) !== t)) bad++; } eq(`${c} round trip failures over ${days} days`, bad, 0); }
const packs = Object.fromEntries(P.IDS.map(i => [i, JSON.parse(fs.readFileSync(`${W}packs/${i}/pack.json`))])), at = (p, ...d) => F.active(packs[p], L.stamp(...d))?.festival;
eq('zh-CN recommendations', [[2027, 1, 15], [2027, 1, 30], [2027, 2, 5], [2027, 2, 6], [2027, 2, 20], [2027, 6, 1]].map(d => at('zh-CN', ...d)?.recommend || null), ['snow', 'lantern', 'fireworks', 'envelope', 'lantern', null]);
eq('ja Shogatsu window Jan 1-3 only', [[2026, 12, 31], [2027, 1, 1], [2027, 1, 3], [2027, 1, 4]].map(d => at('ja', ...d).id), ['omisoka', 'shogatsu', 'shogatsu', 'matsunouchi']);
eq('ko Seollal window', [at('ko', 2027, 2, 6).id, at('ko', 2027, 2, 7).recommend], ['seollal', 'bokjumeoni']);
const cd = (p, ...d) => { const c = F.countdown(packs[p], L.stamp(...d)); return c.newYear ? 'NY' + c.year : c.name + c.days; };
eq('countdown Dec 30/31/Jan 1', [cd('zh-CN', 2026, 12, 30), cd('zh-CN', 2026, 12, 31), cd('zh-CN', 2027, 1, 1)], ['春节38', 'NY2027', '春节36']); eq('ko countdown uses Korean date', cd('ko', 2027, 1, 1), '설날37');
eq('locale resolution', ['zh-Hans-CN', 'zh-TW', 'zh_HK', 'zh-Hant-MO', 'ja-JP', 'ko-KR', 'en-US'].map(l => P.resolveId('auto', l, true)), ['zh-CN', 'zh-TW', 'zh-TW', 'zh-TW', 'ja', 'ko', 'zh-CN']); eq('manual override', P.resolveId('ja', 'zh-CN', true), 'ja'); eq('ja/ko hidden: always zh-CN, others unaffected', [['ja', 'zh-CN'], ['auto', 'ja-JP'], ['auto', 'ko-KR'], ['zh-TW', 'ja-JP'], ['auto', 'zh-TW']].map(a => P.resolveId(...a, false)), ['zh-CN', 'zh-CN', 'zh-CN', 'zh-TW', 'zh-TW']);
const keys = JSON.stringify(Object.keys(packs['zh-CN'].ui).sort());
for (const i of P.IDS) { const p = packs[i]; assert.equal(JSON.stringify(Object.keys(p.ui).sort()), keys, i + ' ui keys'); assert(p.effects.length >= 2);
  for (const e of p.effects) assert(fs.existsSync(`${W}icons/${e.id}.svg`) && fs.existsSync(`${W}../../res/drawable/ic_fx_${e.id}.xml`), 'icon ' + e.id);
  for (const f of p.festivals) assert(p.effects.some(e => e.id === f.recommend), i + f.id); n++; }
const used = [...(fs.readFileSync(W + 'core/app.js', 'utf8').matchAll(/T\("(\w+)"/g)), ...(fs.readFileSync(W + 'index.html', 'utf8').matchAll(/data-t="(\w+)"/g))].map(m => m[1]); for (const k of used) assert(k in packs.ja.ui, 'missing ui ' + k); n++;
eq('New Year phase', [N.phase(new Date(2026, 11, 31, 23, 58, 59)), N.phase(new Date(2026, 11, 31, 23, 59, 0)), N.phase(new Date(2027, 0, 1, 0, 0, 5)), N.phase(new Date(2027, 0, 1, 0, 1, 0))], [null, { left: 60, year: 2027 }, { left: 0, year: 2027 }, null]);
console.log(`PASS ${n} checks`);
