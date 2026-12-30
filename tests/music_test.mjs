// node tests/music_test.mjs [dir] — checks the generated loops without a browser; with a dir it also writes them as WAV files to listen to
import { createRequire } from 'node:module'; import fs from 'node:fs';
const require = createRequire(import.meta.url), W = new URL('../app/src/main/assets/web/', import.meta.url).pathname, M = require(W + 'core/music.js'), F = require(W + 'core/festival.js'), L = require(W + 'core/lunar.js');
let n = 0; const ok = (name, v, info = '') => { console.log(v ? '  ok' : 'FAIL', name, info); if (v) n++; else process.exitCode = 1; };
const db = v => (20 * Math.log10(v)).toFixed(1) + ' dB';
// tuning: strongest frequency near the wanted one, by a fine scan of single-bin transforms
const cents = note => { const s = M.pluck(note, 1.7), f0 = 440 * 2 ** ((note - 69) / 12), N = 24000; let best = 0, at = 0;
  for (let c = -40; c <= 40; c += 2) { const w = 2 * Math.PI * f0 * 2 ** (c / 1200) / M.SR; let a = 0, b = 0; for (let i = 0; i < N; i++) { const h = s[i + 1200] * (1 - Math.cos(2 * Math.PI * i / N)); a += h * Math.cos(w * i); b += h * Math.sin(w * i); } if (a * a + b * b > best) { best = a * a + b * b; at = c; } } return at; };
const notes = [...new Set(['lively', 'calm'].flatMap(m => M.score(m).map(e => e[0]).filter(e => typeof e === 'number')))].sort((a, b) => a - b), off = notes.map(cents);
ok('every string in tune within 8 cents', off.every(c => Math.abs(c) <= 8), `${notes.length} notes, worst ${Math.max(...off.map(Math.abs))}`);
ok('melody is pentatonic', M.score('lively').filter(e => typeof e[0] === 'number').every(e => [0, 2, 4, 7, 9].includes((e[0] - 62 + 48) % 12)));
for (const mood of ['lively', 'calm']) {
  const t = performance.now(), r = new M.Render(mood); let worst = 0, more = true; while (more) { const s = performance.now(); more = r.step(); worst = Math.max(worst, performance.now() - s); } const f = performance.now(); r.finish(); const fin = performance.now() - f, ms = performance.now() - t;
  let peak = 0, sum = 0, bad = 0, dc = 0; for (const c of [r.left, r.right]) for (const x of c) { const v = x * r.gain; peak = Math.max(peak, Math.abs(v)); sum += v * v; dc += v; if (!Number.isFinite(v)) bad++; }
  const rms = Math.sqrt(sum / r.length / 2), jump = c => Math.abs(c[0] - c[r.length - 1]), steps = []; for (let i = 1; i < r.length; i += 7) steps.push(Math.abs(r.left[i] - r.left[i - 1])); steps.sort((a, b) => a - b);
  const p999 = steps[Math.floor(steps.length * .999)], has = k => M.score(mood).some(e => e[0] === k);
  // the sound still ringing at the loop end is as strong as at the other bar ends: no gap when it repeats
  const win = p => { let s = 0; for (let i = -2400; i < 0; i++) s += r.left[(p + i + r.length) % r.length] ** 2; return Math.sqrt(s / 2400); };
  const ends = []; for (let b = 1; b < 16; b++) ends.push(win(Math.round(r.length * b / 16)));
  ok(`${mood}: clean, no clipping, no seam`, !bad && peak <= .901 && Math.abs(dc / r.length) < .002 && jump(r.left) <= p999 && jump(r.right) <= p999 && win(0) > .5 * Math.min(...ends), `${(r.length / M.SR).toFixed(1)} s, played peak ${db(peak * M.MOODS[mood].volume)}, rms ${db(rms * M.MOODS[mood].volume)}, bar ends ${Math.min(...ends).toFixed(3)}-${Math.max(...ends).toFixed(3)}, loop end ${win(0).toFixed(3)}, seam step ${jump(r.left).toFixed(4)} (normal up to ${p999.toFixed(4)})`);
  ok(`${mood}: instruments`, has('drum') === (mood === 'lively') && has('gong') === (mood === 'lively') && has('block'));
  console.log(`     built in ${ms.toFixed(0)} ms here, longest single step ${worst.toFixed(1)} ms, final pass ${fin.toFixed(1)} ms, ${(r.length * 8 / 1e6).toFixed(1)} MB`);
  if (process.argv[2]) { const b = Buffer.alloc(44 + r.length * 4); b.write('RIFF'); b.writeUInt32LE(36 + r.length * 4, 4); b.write('WAVEfmt ', 8); [16].forEach(v => b.writeUInt32LE(v, 16)); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(M.SR, 24); b.writeUInt32LE(M.SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(r.length * 4, 40); for (let i = 0; i < r.length; i++) { b.writeInt16LE(r.left[i] * r.gain * 32000 | 0, 44 + i * 4); b.writeInt16LE(r.right[i] * r.gain * 32000 | 0, 46 + i * 4); } fs.writeFileSync(`${process.argv[2]}/${mood}.wav`, b); }
}
const pk = i => JSON.parse(fs.readFileSync(`${W}packs/${i}/pack.json`)), mood = (i, ...d) => F.mood(pk(i), L.stamp(...d));
const days = [[2026, 12, 20], [2027, 1, 1], [2027, 1, 29], [2027, 1, 30], [2027, 2, 6], [2027, 2, 14], [2027, 2, 21], [2027, 2, 22]].map(d => mood('zh-CN', ...d));
ok('mood follows the festival calendar', days.join() === 'calm,lively,calm,lively,lively,lively,lively,calm', days.join()); ok('ja and ko always calm', ['ja', 'ko'].every(i => mood(i, 2027, 2, 7) === 'calm' && mood(i, 2027, 1, 1) === 'calm'));
console.log(`${process.exitCode ? 'FAILED' : 'PASS'} ${n} checks`);
