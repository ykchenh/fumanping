// CHROME=/path/to/chrome node tests/web_test.mjs <effects|fireworks|kids|overlay|shell|music|packs|cost> [screenshot-dir] — drives the real page in headless Chrome.
// All parts except "cost" are independent and may run side by side; run "cost" on its own so timings are not disturbed.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { open } from './cdp.mjs';
const part = process.argv[2], out = process.argv[3], W = new URL('../app/src/main/assets/web', import.meta.url).pathname, b = await open(W); let n = 0;
const ok = (name, v, info = '') => { console.log(v ? '  ok' : 'FAIL', name, info); if (!v) process.exitCode = 1; else n++; };
const D = 'FestivalApp.debug()', eff = () => b.ev(`${D}.state.effect`), shot = f => out ? b.shot(`${out}/${f}.jpg`) : null;
const HOST = `window.calls=[];window.AndroidHost={getInitialState:()=>JSON.stringify(window.INIT||{systemLocale:'zh-CN',safeTopPx:40,safeBottomPx:24}),syncFromWeb:s=>calls.push(['sync',JSON.parse(s)]),toggleOverlay:()=>calls.push(['overlay']),haptic:k=>calls.push(['haptic',k]),setTiltEnabled:v=>calls.push(['tilt',v]),shareImage:(u,t)=>calls.push(['share',u.slice(0,23),u.length,t])};`;
// the service wakes the overlay page once it is on screen
const WAKE = 'FestivalApp.setScreenAwake(true)';
const Q = '?mode=app&now=2027-01-10T10:00:00';

if (part === 'effects') {
await b.go(Q, 'localStorage.clear();' + HOST);
ok('default effect', await eff() === 'lantern'); const r = await b.ev('(()=>{const r=document.getElementById("switcher").getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}})()');
ok('switch strip clear of back edges and home area', r.x >= 48 && 390 - r.x - r.w >= 48 && 844 - r.y - r.h > 80, JSON.stringify(r));
await b.swipe(280, r.y + 30, 150, r.y + 34); await b.sleep(120); ok('strip swipe left -> next effect', await eff() === 'envelope');
await b.swipe(120, r.y + 30, 260, r.y + 34); await b.sleep(120); ok('strip swipe right -> previous', await eff() === 'lantern');
await b.swipe(60, 140, 330, 150); ok('canvas swipe does not switch', await eff() === 'lantern'); ok('canvas swipe starts lantern waves', await b.ev(`${D}.engine.active.nodes.some(n=>n.cable.waves.length>0)`)); await b.sleep(150); await shot('lantern_wave');
await b.swipe(2, 400, 120, 400, 5, 16, 'touchCancel'); ok('edge gesture cancelled by system is harmless', await eff() === 'lantern' && !b.errors.length);
ok('wick glow stays below Fu', await b.ev(`(()=>{const l=${D}.engine.active.lantern;return l.wickY-l.wickGlow>l.fu/2})()`));

await b.go(Q + '&effect=envelope', HOST); await b.sleep(300);
await b.ev(`(()=>{const f=${D}.engine.active.field.items;f.forEach((p,i)=>{p.x=60+(i%5)*65;p.y=120+Math.floor(i/5)*110;p.speed=0;p.sway=0;p.held=false})})()`);
await b.swipe(60, 120, 330, 125, 24, 40); await b.sleep(200);
const t = await b.ev(`JSON.parse(localStorage.getItem('tally.zh-CN'))`); ok('envelopes open on swipe and accumulate', t && t.n >= 2 && t.sum > 0, JSON.stringify(t)); ok('envelope haptic', await b.ev(`calls.some(c=>c[0]==='haptic'&&c[1]==='open')`));
ok('reward shows amount + blessing', await b.ev(`/^¥[\\d.,]+$/.test(document.querySelector('#reward strong').textContent)&&document.querySelector('#reward span').textContent.length>3`)); await shot('envelope_open');
ok('tilt requested for envelopes', await b.ev(`calls.some(c=>c[0]==='tilt'&&c[1]===true)`));
await b.go(Q + '&effect=envelope', HOST);
const drift = async x => b.ev(`(()=>{const e=${D}.engine;e.setAwake(false);e.env.tilt.x=${x};const f=e.active.field;let s=0;for(let i=0;i<60;i++)e.active.step(1/30);f.items.forEach(p=>s+=p.vx);e.setAwake(true);return s/f.items.length})()`);
const rgt = await drift(0.7), lft = await drift(-0.7); ok('tilt steers falling direction', rgt > 20 && lft < -20, `${rgt.toFixed(0)} / ${lft.toFixed(0)} px/s`);

await b.go(Q + '&effect=fu', HOST); await b.sleep(200); await b.swipe(90, 230, 300, 240); await b.sleep(100);
const part = await b.ev(`${D}.engine.active.regions.filter(r=>r.r!=null).length`); ok('Fu swipe lights part of the picture', part > 3 && part < 40, part); await shot('fu_partial');
const box = await b.ev(`${D}.engine.active.box`);
for (let y = 6; y < box.h; y += 22) await b.swipe(box.x + 2, box.y + y * box.k, box.x + box.w * box.k - 2, box.y + y * box.k, 14, 4);
for (let i = 0; i < 30 && !await b.ev(`${D}.engine.active.isDone()`); i++) await b.sleep(100);
ok('Fu completes by swiping only', await b.ev(`${D}.engine.active.isDone()`)); await b.sleep(650); await shot('fu_sweep'); ok('completion haptic', await b.ev(`calls.some(c=>c[1]==='success')`));

await b.go(Q + '&effect=fireworks', HOST); await b.sleep(150); await b.swipe(27, 200, 27, 201, 1); await b.sleep(900); ok('firecracker string lights and pops', await b.ev(`${D}.engine.active.strings[0].left<13&&calls.some(c=>c[1]==='pop')`)); await shot('firecracker');
await b.swipe(200, 300, 201, 300, 1); await b.sleep(900); await shot('firework_tap'); ok('firework burst haptic', await b.ev(`calls.some(c=>c[1]==='burst')`));
}
// Steps the engine by hand, so a 20 s story takes milliseconds.
const MANUAL = `window.E=${D}.engine;E.setAwake(false);window.A=E.active;window.adv=s=>{for(let i=0;i<s*30;i++)A.step(1/30);E.render()};window.until=(f,max=60)=>{let i=0;for(;i<max*30&&!f();i++)A.step(1/30);E.render();return f()?i/30:-1};window.hap=k=>calls.filter(c=>c[0]==='haptic'&&c[1]===k).length;0`;
// The automatic fireworks show: 3 simulated minutes per mode and quality level.
if (part === 'fireworks') {
for (const [mode, lv] of [['app', 0], ['app', 2], ['app', 3], ['overlay', 1], ['overlay', 3]]) {
  await b.go(`?mode=${mode}&now=2027-01-10T10:00:00&effect=fireworks`, 'localStorage.clear();' + HOST); await b.ev(MANUAL); if (mode === 'app' && lv === 0) { await b.ev('adv(6)'); await shot('fireworks_app'); }
  if (mode === 'overlay' && lv === 1) { await b.ev('adv(6)'); await shot('fireworks_overlay'); }
  const r = await b.ev(`(()=>{E.level=${lv};E.applyLevel();const seen=new Set(),at=[],up=[],ys=[],ks=[];let empty=0,run=0;for(let i=0;i<5400;i++){A.step(1/30);A.shells.forEach(s=>{if(!seen.has(s)){seen.add(s);at.push(i/30);ys.push(s.y/E.env.h);ks.push(s.k)}});up.push(A.shells.length);run=A.shells.length?0:run+1;empty=Math.max(empty,run/30)}
    const g=at.slice(1).map((t,i)=>t-at[i]).sort((a,b)=>a-b),q=p=>+g[Math.floor(p*(g.length-1))].toFixed(2),m=g.reduce((a,b)=>a+b)/g.length,sd=Math.sqrt(g.reduce((a,b)=>a+(b-m)**2,0)/g.length);up.sort((a,b)=>a-b);
    return{perMin:Math.round(at.length/3),gap:[q(.05),q(.5),q(.95),q(1)],cv:+(sd/m).toFixed(2),inAir:[up[270],up[2700],up[5130],up[5399]],empty:+empty.toFixed(1),y:[Math.min(...ys),Math.max(...ys)].map(v=>+v.toFixed(2)),size:+(Math.max(...ks)/Math.min(...ks)).toFixed(1),buzz:hap('burst')}})()`);
  ok(`${mode} level ${lv}: dense, irregular, silent`, r.perMin >= 60 && r.gap[3] < 4 && r.cv > 0.45 && r.inAir[1] >= 3 && r.empty < 1.5 && r.size > 1.8 && r.y[1] - r.y[0] > .3 && !r.buzz, JSON.stringify(r));
}
await b.go(Q + '&effect=fireworks', HOST); await b.ev(MANUAL);
ok('taps launch on top of a full sky', await b.ev(`(()=>{let miss=0;for(let i=0;i<40;i++){A.step(.05);for(let j=0;j<8;j++)A.step(1/30);const x=80+i*5;A.pointer('down',x,300);if(!A.shells.some(s=>s.byTouch&&s.x===x))miss++}return miss===0&&A.shells.filter(s=>s.byTouch).length<=6})()`));
ok('taps do not slow the show', await b.ev(`(()=>{const s=new Set();for(let i=0;i<900;i++){if(i%8===0)A.pointer('down',200,300);A.step(1/30);A.shells.forEach(q=>q.byTouch||s.add(q))}return s.size>=30})()`));
ok('midnight show takes over, then hands back', await b.ev(`(()=>{E.celebrate(2);adv(5);const quiet=!A.shells.some(s=>!s.byTouch);let t=performance.now();E.paused=false;E.awake=true;for(let i=0;i<400&&E.celebration;i++){E.last=t;t+=50;E.frame(t)}cancelAnimationFrame(E.raf);E.raf=0;E.awake=false;adv(3);return quiet&&!E.celebration&&A.shells.length>0})()`));
}
if (part === 'kids') {
const start = async (q = Q) => { await b.go(q + '&effect=firecracker', HOST); await b.ev(MANUAL); };
await start(); await b.ev('A.plan.dud=false');
const seq = await b.ev(`(()=>{const s=[A.state()];for(let i=0;i<30*40&&s.length<7;i++){A.step(1/30);if(A.state()!==s[s.length-1])s.push(A.state())}return s})()`);
ok('cycle order', seq.join() === 'gather,light,fuse,bang,back,gather,light', seq.join(' > ')); ok('bang and rocket haptics', await b.ev(`hap('pop')>=17&&hap('burst')>=2`));
await start(); const hid = await b.ev(`(()=>{A.plan.dud=false;until(()=>A.state()==='bang');return A.kids.map(k=>k.mode==='peek'&&(k.x<45||k.x>345))})()`); ok('everyone is at a screen edge before the bang', hid.every(Boolean));
const v = await b.ev(`(()=>{const L=new Set(),P=new Set(),N=new Set();let duds=0,prev='',poked=0;for(let i=0;i<30*60*8;i++){A.step(1/30);const s=A.state();if(s!==prev){if(s==='light'){L.add(A.info().lead);N.add(A.kids.filter(k=>!k.gone).length)}if(s==='dud')duds++;prev=s}if(s==='bang')A.kids.forEach(k=>P.add(k.spot.side+':'+k.spot.h));if(s==='dud'&&A.kids.some(k=>k.reach>.5))poked++}return{leads:L.size,spots:P.size,counts:[...N].sort(),duds,poked,cycles:A.info().cycle}})()`);
ok('8 minutes: every kid lights it, all 6 hiding spots, 2-4 kids, duds get poked', v.leads === 4 && v.spots === 6 && v.counts.join() === '2,3,4' && v.duds > 0 && v.poked > 0, JSON.stringify(v));
await start(); await b.ev(`until(()=>A.state()==='gather'&&A.info().left===18);A.plan.dud=true;A.pointer('down',200,300);A.pointer('up',200,300)`); // the running cycle keeps its own plan
ok('tap lights the fuse', await b.ev(`A.state()==='fuse'&&hap('tick')>0`));
await b.ev(`until(()=>A.state()==='dud')`); ok('dud: poked, then wakes up', await b.ev(`(A.plan.wakes=true,A.state()==='dud'&&until(()=>A.state()==='bang')>2)`));
await b.ev(`A.plan.dud=true;until(()=>A.state()==='back');until(()=>A.state()==='gather');until(()=>A.state()==='dud');A.pointer('down',200,300);A.pointer('up',200,300)`); ok('tap relights a dud', await b.ev(`A.state()==='fuse'&&until(()=>A.state()==='bang')>0`));
await start(); await b.ev(`until(()=>A.state()==='light');adv(.5)`);
ok('tap a kid: jumps, fuse stays unlit', await b.ev(`(()=>{const k=A.kids.find(k=>!k.gone&&k.i!==A.info().lead);A.pointer('down',k.x,k.y-78*A.info().k);A.pointer('up',k.x,k.y);A.step(1/30);A.step(1/30);return k.j>5&&A.state()==='light'})()`));
await start(); await b.ev('E.setAwake(true)'); await b.swipe(120, 250, 230, 300, 8, 16); const tossed = await b.ev('A.extras.length'); await b.ev('E.setAwake(false)');
ok('real swipe tosses one firecracker without lighting the fuse', tossed === 1 && await b.ev(`A.state()!=='fuse'`)); ok('tossed firecracker bangs', await b.ev(`(()=>{const n=hap('burst');until(()=>!A.extras.length,4);return hap('burst')===n+1})()`));
await b.go(Q + '&pack=zh-TW&effect=firecracker', HOST); ok('zh-TW has it too', await eff() === 'firecracker');
}
if (part === 'overlay') {
const O = '?mode=overlay&now=2027-01-10T10:00:00', on = async (p, e) => { await b.go(`${O}&pack=${p}&effect=${e}`, 'localStorage.clear();' + HOST); await b.ev(MANUAL); };
for (const [p, e] of [['zh-CN', 'envelope'], ['ko', 'bokjumeoni']]) {
  await on(p, e); const r = await b.ev(`(()=>{let n=0,seen=new Set();for(let i=0;i<30*30;i++){A.step(1/30);A.labels.forEach(l=>seen.add(l))}E.render();return{opened:seen.size,tally:localStorage.getItem('tally.${p}'),hap:calls.filter(c=>c[0]==='haptic').length}})()`);
  ok(`${e} opens by itself, no tally, no vibration`, r.opened >= 4 && r.opened <= 12 && r.tally === null && !r.hap, JSON.stringify(r)); await b.ev('until(()=>A.labels.length>0&&A.labels[0].t>.5)'); await shot('auto_' + e);
}
for (const [p, e] of [['zh-CN', 'fu'], ['ja', 'kadomatsu']]) { await on(p, e); const fill = await b.ev('until(()=>A.isDone())'), back = await b.ev(`until(()=>!A.isDone()&&A.regions.every(q=>q.r==null))`); ok(`${e} colours itself, sweeps, resets`, fill > 15 && back > 5, `${fill.toFixed(0)} s + ${back.toFixed(0)} s`); }
await on('ja', 'hinode'); const up = await b.ev('until(()=>A.progress()>.97)'); await shot('auto_hinode'); const down = await b.ev('until(()=>A.progress()<.05)'), again = await b.ev('until(()=>A.progress()>.97)'); ok('sun rises, falls, rises again', up > 5 && down > 10 && again > 5, `${up.toFixed(0)} / ${down.toFixed(0)} / ${again.toFixed(0)} s`);
await on('ko', 'saekdong'); const sw = await b.ev(`(()=>{let m=0;for(let i=0;i<900;i++){A.step(1/30);m=Math.max(m,...A.kites.map(q=>Math.abs(q.x-q.hx)))}return m})()`); ok('kites sway', sw > 40, sw.toFixed(0) + ' px');
await on('zh-CN', 'firecracker'); ok('firecracker scene runs silently', await b.ev(`until(()=>A.state()==='back')>5&&!calls.some(c=>c[0]==='haptic')`));
// running total
const pill = `(()=>{const n=document.getElementById('counter'),r=n.getBoundingClientRect();return{on:getComputedStyle(n).display!=='none',text:n.textContent,top:r.top,bottom:r.bottom,w:r.width}})()`;
for (const [p, e, sum, re] of [['zh-CN', 'envelope', 88.66, /已拆 3 个 · 累计 ¥88\.66/], ['zh-TW', 'envelope', 88, /已拆 3 個 · 累計 .*88/], ['ko', 'bokjumeoni', 21, /3개 열었어요 · 복 \+21/]]) {
  await on(p, e); await b.ev(`localStorage.setItem('tally.${p}','{"n":3,"sum":${sum}}');FestivalApp.applyHostState({});FestivalApp.setInteract(false,0.8,50)`); await b.sleep(250);
  const c = await b.ev(pill), after = await b.ev(`(()=>{let seen=new Set(),high=999;for(let i=0;i<1200;i++){A.step(1/30);A.labels.forEach(l=>{seen.add(l);high=Math.min(high,l.y-27)})}E.render();return{high,auto:seen.size,text:document.getElementById('counter').textContent}})()`);
  ok(`${p} total shown, clear of the centre, still during auto-play`, c.on && re.test(c.text) && c.top === 50 && c.bottom < 110 && c.w < 300 && after.auto > 3 && after.high > c.bottom && after.text === c.text, JSON.stringify(c)); await shot('total_' + p);
}
for (const [p, e] of [['zh-CN', 'fu'], ['zh-CN', 'fireworks'], ['ja', 'hinode']]) { await on(p, e); ok(`no total on ${e}`, !(await b.ev(pill)).on); }
// opacity: window alpha x page opacity = the setting
const seen = async (st, a) => b.ev(`(FestivalApp.applyHostState(${JSON.stringify(st)}),FestivalApp.setInteract(${a === 1},${a},50),+(getComputedStyle(document.getElementById('stage')).opacity*${a}).toFixed(3))`);
await on('zh-CN', 'envelope'); ok('default is 80 % in both overlay modes', await seen({}, 0.8) === 0.8 && await seen({}, 1) === 0.8);
ok('own value is what is seen, up to the window limit', await seen({ opacity: 0.5, opacitySet: true }, 0.8) === 0.5 && await seen({}, 1) === 0.5 && await seen({ opacity: 1 }, 0.8) === 0.8 && await seen({}, 1) === 1);
// interact mode
await on('zh-CN', 'envelope'); await b.ev('E.setAwake(true)');
const park = `(()=>{A.field.items.forEach((p,i)=>{p.x=60+(i%4)*85;p.y=200+Math.floor(i/4)*130;p.vx=p.vy=p.speed=p.sway=0;p.held=false})})()`;
await b.ev(park + ';A.step(0)'); await b.swipe(60, 200, 62, 200, 1); ok('passthrough ignores stray touches', await b.ev(`localStorage.getItem('tally.zh-CN')===null`));
await b.ev('FestivalApp.setInteract(true)'); await b.ev(park); await b.swipe(145, 200, 146, 200, 1); await b.sleep(120);
ok('interact: real tap opens, reward shows, counts, vibrates', await b.ev(`JSON.parse(localStorage.getItem('tally.zh-CN')||'{}').n>=1&&getComputedStyle(document.getElementById('reward')).display!=='none'&&calls.some(c=>c[1]==='open')`)); await b.ev('FestivalApp.setInteract(true,1,116)'); await b.sleep(250); await shot('interact');
ok('interact: total updated live and moved below the hint chip', await b.ev(`(()=>{const t=JSON.parse(localStorage.getItem('tally.zh-CN')),c=document.getElementById('counter');return c.textContent.includes('已拆 '+t.n+' 个')&&c.textContent.includes(t.sum.toFixed(2))&&c.getBoundingClientRect().top===116})()`));
ok('interact: no auto-play', await b.ev(`(()=>{E.setAwake(false);A.labels.length=0;adv(20);return A.labels.length===0&&!E.env.auto})()`));
ok('leaving interact restores auto-play', await b.ev(`(()=>{FestivalApp.setInteract(false);let seen=0;for(let i=0;i<600;i++){A.step(1/30);seen+=A.labels.length}return E.env.auto&&seen>0&&document.getElementById('reward').hidden&&!document.body.classList.contains('interact')})()`));
await on('ja', 'hinode'); await b.ev('FestivalApp.setInteract(true);E.setAwake(true)'); for (let i = 0; i < 4; i++) await b.swipe(200, 650, 200, 250); await b.ev('E.setAwake(false);adv(3.5)'); ok('interact: dragging up raises the sun', await b.ev('A.progress()>.9')); // simulated time: a busy machine must not matter
await on('zh-CN', 'fu'); await b.ev('FestivalApp.setInteract(true);E.setAwake(true)'); await b.swipe(90, 380, 300, 390); await b.sleep(100); ok('interact: swipe colours Fu', await b.ev('A.regions.filter(r=>r.r!=null).length>3'));
// fullscreen app never plays by itself
await b.go(Q + '&effect=envelope', HOST); await b.ev(MANUAL); ok('fullscreen: envelopes wait for the user', await b.ev(`(adv(30),!E.env.auto&&A.labels.length===0&&!A.field.items.some(p=>p.open))`));
await b.go(Q + '&pack=ja&effect=kadomatsu', HOST); await b.ev(MANUAL); ok('fullscreen: colouring waits for the user', await b.ev(`(adv(30),A.regions.every(q=>q.r==null))`));
await b.go(Q + '&pack=ja&effect=hinode', HOST); await b.ev(MANUAL); ok('fullscreen: sun waits for the user', await b.ev(`(adv(40),A.progress()<.45)`));
}
if (part === 'shell') {
for (const [p, title] of [['zh-CN', '设置'], ['zh-TW', '設定'], ['ja', '設定'], ['ko', '설정']]) {
  await b.go(Q + '&pack=' + p, HOST); await b.ev(`document.getElementById('btn-settings').click()`); await b.sleep(350);
  const g = await b.ev(`({t:document.getElementById('sheet-title').textContent,n:document.querySelectorAll('#effect-grid button').length,i:[...document.querySelectorAll('#effect-grid img')].filter(i=>i.naturalWidth>0||i.complete).length,all:document.body.innerText})`);
  ok(`${p} settings text and icons`, g.t === title && g.n === g.i && g.n >= 4, g.n + ' effects');
  if (p === 'ko') ok('Korean UI has no Han/Kana leftovers', !/[\u3040-\u30ff\u4e00-\u9fff]/.test(g.all.replace(/简体中文|繁體中文|日本語|中国 · 春节|台灣 · 春節|日本 · お正月/g, '')));
  if (p === 'ja') ok('Japanese UI has no Hangul or simplified Chinese', !/[\uac00-\ud7a3设闭开关灯烟]/.test(g.all.replace(/简体中文|한국어|한국 · 설날/g, '')));
  await shot('sheet_' + p); await b.ev(`document.querySelector('.scroll').scrollTop=520`); await b.sleep(80); await shot('sheet2_' + p);
}
await b.ev(`document.querySelector('[data-pack="ja"]').click()`); await b.sleep(150); ok('switching pack swaps language and effect', await b.ev(`document.documentElement.lang==='ja'&&${D}.pack.id==='ja'&&calls.some(c=>c[0]==='sync'&&c[1].pack==='ja')`), await eff());
ok('back closes the sheet first', await b.ev(`FestivalApp.onBack()===true&&FestivalApp.onBack()===false`));

await b.go('?mode=app&now=2027-02-06T09:00:00', HOST); ok('Spring Festival recommends envelopes', await eff() === 'envelope'); await b.ev(`document.querySelector('[data-effect="snow"]').click()`); await b.ev(`FestivalApp.setScreenAwake(false);FestivalApp.setScreenAwake(true)`); ok('manual choice is kept afterwards', await eff() === 'snow');

await b.go('?mode=app&now=2026-12-31T23:59:55', 'localStorage.removeItem("celebrated");' + HOST); await b.sleep(500); ok('23:59 countdown card', await b.ev(`!document.getElementById('countdown').hidden&&+document.querySelector('#countdown strong').textContent<=5`)); await shot('countdown'); await b.sleep(6200);
ok('midnight: fireworks + haptic', await b.ev(`!!${D}.engine.celebration&&calls.some(c=>c[1]==='midnight')&&document.querySelector('#countdown strong').textContent==='2027'`)); await shot('midnight');
await b.go(Q, HOST); await b.ev(`document.getElementById('btn-rehearse').click()`); await b.sleep(250); ok('rehearsal starts at 10', await b.ev(`document.querySelector('#countdown strong').textContent==='10'`)); await b.sleep(10300); ok('rehearsal reaches midnight show', await b.ev(`!!${D}.engine.celebration`));

await b.go(Q, 'localStorage.clear();' + HOST); ok('fullscreen default opacity 80 %', await b.ev(`document.getElementById('stage').style.opacity==='0.8'&&document.getElementById('opacity-out').textContent==='80%'&&!${D}.state.opacitySet`));
ok('moving the slider is remembered as a choice', await b.ev(`(()=>{const s=document.getElementById('opt-opacity');s.value=100;s.oninput();s.onchange();const c=calls.filter(c=>c[0]==='sync').pop()[1];return c.opacity===1&&c.opacitySet===true&&document.getElementById('stage').style.opacity==='1'})()`));
await b.go('?mode=overlay&now=2027-01-10T10:00:00', HOST);
ok('overlay hides controls, stays transparent', await b.ev(`getComputedStyle(document.getElementById('dock')).display==='none'&&getComputedStyle(document.getElementById('backdrop')).backgroundImage==='none'&&getComputedStyle(document.body).backgroundColor==='rgba(0, 0, 0, 0)'`));
await b.ev(WAKE); const fps = await b.ev(`new Promise(r=>{const e=${D}.engine,o=e.render;let n=0;e.render=function(){n++;o.call(e)};setTimeout(()=>{e.render=o;r(n/3)},3000)})`); ok('overlay frame cap', fps <= 31, fps.toFixed(1) + ' fps');
await b.ev('FestivalApp.setScreenAwake(false)'); await b.sleep(100); ok('screen off stops the loop', await b.ev(`(()=>{const e=${D}.engine;return e.raf===0||!e.running()})()`));

for (const p of ['zh-CN', 'ja', 'ko']) for (const e of ['newyear', 'spring']) { await b.go(Q + '&pack=' + p, HOST); const s = await b.ev(`(()=>{const p=${D}.pack,c=ShareCard.render(p,'${e}',Lunar.stamp(2027,1,10));return{w:c.width,h:c.height,u:c.toDataURL('image/jpeg',.9)}})()`); ok(`share card ${p}/${e}`, s.w === 1080 && s.h === 1440 && s.u.length > 50000, Math.round(s.u.length / 1365) + ' KB'); if (out) fs.writeFileSync(`${out}/share_${p}_${e}.jpg`, Buffer.from(s.u.split(',')[1], 'base64')); }
ok('share years', await b.ev(`(()=>{const p=${D}.pack,f=(...d)=>{const y=ShareCard.years(Lunar.stamp(...d),p);return y.newyear+'/'+y.spring};return f(2026,12,30)==='2027/2027'&&f(2027,1,5)==='2027/2027'})()`));
await b.go(Q, HOST); await b.ev(`document.getElementById('btn-share').click()`); await b.sleep(1500); ok('one tap hands a JPEG to the host', await b.ev(`(()=>{const c=calls.find(c=>c[0]==='share');return !!c&&c[1]==='data:image/jpeg;base64,'})()`));

}
if (part === 'music') {
const P = `${D}.music`, st = () => b.ev(`({on:${P}.on,ctx:${P}.ctx&&${P}.ctx.state,mood:${P}.mood})`), last = () => b.ev(`calls.filter(c=>c[0]==='sync').pop()[1]`);
const until = async (x, ms = 8000) => { for (let t = 0; t < ms; t += 100) { if (await b.ev(x)) return true; await b.sleep(100); } return false; };
const running = `${P}.ctx&&${P}.ctx.state==='running'`, silent = `!${P}.ctx||${P}.ctx.state==='suspended'`;
// real output level, measured behind the master gain
const loud = () => b.ev(`new Promise(r=>{const m=${P},a=m.ctx.createAnalyser(),d=new Float32Array(2048);a.fftSize=2048;m.master.connect(a);let p=0,n=0;const t=setInterval(()=>{a.getFloatTimeDomainData(d);d.forEach(v=>p=Math.max(p,Math.abs(v)));if(++n>20){clearInterval(t);r(p)}},50)})`);
const tap = () => b.swipe(200, 300, 201, 300, 1);
await b.go(Q, 'localStorage.clear();' + HOST); await tap();
ok('fullscreen: on by default and playing', await until(running) && await until(`!!${P}.current`)); const v = await loud(); ok('sound comes out, no clipping', v > .01 && v < .9, 'peak ' + v.toFixed(2)); ok('calm loop on an ordinary day', (await st()).mood === 'calm'); await shot('dock');
ok('loop is one repeating buffer', await b.ev(`${P}.current.src.loop&&${P}.current.src.buffer.duration>30`));
await b.ev('FestivalApp.setScreenAwake(false)'); ok('app in background: silent', await until(silent, 1000)); await b.ev('FestivalApp.applyHostState({musicApp:true})'); await b.sleep(200); ok('state updates do not wake it', await b.ev(silent));
await b.ev('FestivalApp.setScreenAwake(true)'); ok('back in the app: plays again', await until(running, 1500));
await b.ev(`document.getElementById('btn-pause').click()`); ok('pause: silent', await until(silent, 1000)); await b.ev(`document.getElementById('btn-pause').click()`); ok('resume: plays', await until(running, 1500));
await b.ev(`document.getElementById('btn-music').click()`); const s1 = await last(); ok('main-screen button: off, saved, overlay choice untouched', await until(silent, 1000) && s1.musicApp === false && s1.musicOverlay === true && await b.ev(`document.getElementById('btn-music').getAttribute('aria-pressed')==='false'&&!document.getElementById('opt-musicApp').checked`)); await shot('dock_off');
await b.ev('FestivalApp.setScreenAwake(false);FestivalApp.setScreenAwake(true)'); await b.sleep(300); ok('stays off after returning', await b.ev(silent));
await b.ev(`document.getElementById('opt-musicOverlay').click()`); const s2 = await last(); ok('overlay switch is separate and silent in the app', s2.musicOverlay === false && s2.musicApp === false && await b.ev(silent));
await b.ev(`document.getElementById('btn-pause').click();document.getElementById('opt-musicApp').click()`); ok('turning music on while paused resumes', await until(running, 1500) && !(await last()).paused);
await b.ev(`FestivalApp.applyHostState({effect:'snow'})`); await b.go('?mode=app&now=2027-02-06T09:00:00', HOST); await tap(); ok('lively loop at Spring Festival', (await st()).mood === 'lively' && await until(`!!${P}.current`)); await b.ev(`window.old=${P}.current;FestivalApp.applyHostState({pack:'ja',extraPacks:true})`); ok('Japan pack fades over to the calm loop', (await st()).mood === 'calm' && await until(`${P}.current!==old`));
const O = '?mode=overlay&now=2027-01-10T10:00:00'; await b.go(O, HOST); await b.sleep(300); ok('overlay: silent until the service shows it, nothing created', await b.ev(`!${P}.on&&!${P}.ctx&&!${P}.job`));
await b.ev(WAKE); await tap(); ok('overlay: on by default and playing', await until(running) && await until(`!!${P}.current`) && (await loud()) > .01 && (await st()).mood === 'calm');
await b.go(O, HOST.replace("systemLocale:'zh-CN',", "systemLocale:'zh-CN',musicOverlay:false,")); await b.ev(WAKE); await b.sleep(300); ok('overlay: a saved off is kept', await b.ev(`!${P}.on&&!${P}.ctx`));
await b.go(O.replace('2027-01-10T10', '2027-02-06T09'), HOST); await b.ev(WAKE); await tap(); ok('overlay: lively at Spring Festival', (await st()).mood === 'lively' && await until(running));
await b.go(O, HOST.replace("systemLocale:'zh-CN',", "systemLocale:'zh-CN',musicOverlay:true,musicApp:false,")); await b.ev(WAKE); await tap(); ok('overlay: plays when enabled, whatever the app setting', await until(running) && await until(`!!${P}.current`));
await b.ev('FestivalApp.setScreenAwake(false)'); ok('overlay hidden (screen off, low battery, app open): silent', await until(silent, 1000)); await b.ev('FestivalApp.setScreenAwake(true)'); ok('overlay back: plays', await until(running, 1500)); await b.ev('FestivalApp.applyHostState({paused:true})'); ok('overlay paused: silent', await until(silent, 1000));
// hand-over: the app page with the overlay page beside it in a frame (same origin, like the two web views)
await b.go(Q, 'localStorage.clear();' + HOST); await tap(); await until(running);
await b.ev(`new Promise(r=>{const f=document.createElement('iframe');f.src='index.html${O}';f.style.cssText='position:fixed;inset:0;width:100%;height:100%;opacity:.01;pointer-events:none';f.allow='autoplay';document.body.append(f);const t=setInterval(()=>{try{if(f.contentDocument.body.dataset.ready==='1'){clearInterval(t);window.F=f.contentWindow;r()}}catch(e){}},50)})`);
const probe = `(()=>{const mk=w=>{const m=w.FestivalApp.debug().music,d=new Float32Array(1024);let a=null,c=null;return()=>{if(!m.ctx||!m.current||m.ctx.state!=='running')return 0;if(c!==m.ctx){c=m.ctx;a=c.createAnalyser();a.fftSize=1024;m.master.connect(a)}a.getFloatTimeDomainData(d);let p=0;for(const v of d)p=Math.max(p,Math.abs(v));return p}};window.lv=[mk(window),mk(F)];window.S={both:0,a:0,b:0,held:0};window.T=setInterval(()=>{const[x,y]=lv.map(f=>f());S.both+=x>.002&&y>.002;S.a+=x>.002;S.b+=y>.002;S.held+=FestivalApp.debug().music.held&&F.FestivalApp.debug().music.held},10)})()`;
ok('overlay loading behind the app is silent', await b.ev('!F.FestivalApp.debug().music.on')); await until(`!!${P}.current`); await b.ev(probe);
const pair = async (first, then, late) => { await b.ev(`Object.assign(S,{both:0,a:0,b:0,held:0});${first}`); await b.sleep(late); const early = await b.ev('({...S})'); await b.ev(then); await b.sleep(3500); return { early, end: await b.ev('({...S})') }; };
const A1 = 'FestivalApp.setScreenAwake(true)', A0 = 'FestivalApp.setScreenAwake(false)', B1 = 'F.FestivalApp.setScreenAwake(true)', B0 = 'F.FestivalApp.setScreenAwake(false)';
let h = await pair(A0, B1, 5); ok('app to overlay: overlay takes over, never both', h.end.b > 20 && !h.end.both && !h.end.held, JSON.stringify(h.end));
h = await pair(A1, B0, 1500); ok('overlay to app, overlay told 1.5 s late: app waits, then plays, never both', h.early.a === 0 && h.early.b > 5 && h.end.a > 20 && !h.end.both && !h.end.held, JSON.stringify(h));
h = await pair(B1, A0, 1500); ok('app to overlay, app told 1.5 s late: same', h.early.b === 0 && h.end.b > 20 && !h.end.both && !h.end.held, JSON.stringify(h));
await b.ev(`${A1};for(let i=0;i<6;i++){${A0};${B1};${B0};${A1}}`); await b.sleep(1500); await b.ev('Object.assign(S,{both:0,a:0,b:0,held:0})'); await b.sleep(1500); h = await b.ev('({...S})'); ok('rapid switching ends with only the app playing', h.a > 20 && !h.b && !h.both, JSON.stringify(h));
await b.ev(`clearInterval(T);${A1};${B1};${A0}`); await b.sleep(800); await b.ev(A1); await b.sleep(300); await b.ev(`document.querySelector('iframe').remove()`); ok('overlay stopped while playing: the app is not locked out', await until(`${P}.held&&${running}`, 3000));
}
if (part === 'packs') {
const ids = () => b.ev(`[...document.querySelectorAll('#pack-list button')].map(x=>x.dataset.pack).join()`), pk = () => b.ev(`${D}.pack.id`), last = () => b.ev(`calls.filter(c=>c[0]==='sync').pop()[1]`), sys = l => HOST.replace("systemLocale:'zh-CN'", `systemLocale:'${l}'`), flip = () => b.ev(`document.getElementById('opt-extraPacks').click()`);
await b.go(Q, 'localStorage.clear();' + HOST); await b.ev(`document.getElementById('btn-settings').click()`); await b.sleep(350);
const order = await b.ev(`[...document.querySelectorAll('.scroll h3')].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(h=>h.dataset.t).join()`); ok('sheet order', order === 'festivalSection,effects,musicSection,display,packTitle', order);
ok('last control is the extra-pack switch', await b.ev(`document.querySelector('.scroll').lastElementChild.querySelector('input').id==='opt-extraPacks'`));
ok('festival card: countdown and recommendation', await b.ev(`/春节还有 27 天/.test(document.querySelector('#festival-now b').textContent)&&/腊八节推荐：瑞雪/.test(document.querySelector('#festival-now span').textContent)`), await b.ev(`document.getElementById('festival-now').innerText`)); ok('app name in title', await b.ev(`document.title==='福满屏'&&document.getElementById('brand').textContent==='福满屏'`));
await shot('sheet_top'); await b.ev(`document.querySelector('.scroll').scrollTop=9999`); await b.sleep(80); await shot('sheet_bottom');
ok('only China and Taiwan by default', await ids() === 'auto,zh-CN,zh-TW'); await flip(); ok('switch shows Japan and Korea and is saved', await ids() === 'auto,zh-CN,zh-TW,ja,ko' && (await last()).extraPacks === true && await pk() === 'zh-CN'); await shot('sheet_bottom_all');
for (const p of ['ja', 'ko']) { await b.ev(`document.querySelector('[data-pack="${p}"]').click()`); ok(`${p} selected`, await pk() === p); await flip(); const s = await last(); ok(`hiding ${p} in use falls back to zh-CN`, await pk() === 'zh-CN' && s.pack === 'zh-CN' && s.extraPacks === false && await b.ev(`document.documentElement.lang==='zh-CN'&&!!Packs.effect(${D}.pack,${D}.state.effect)&&${D}.engine.activeId===${D}.state.effect`) && await ids() === 'auto,zh-CN,zh-TW', s.effect); await b.ev(`document.getElementById('btn-share').click()`); await b.sleep(900); ok('share still works', await b.ev(`calls.some(c=>c[0]==='share')`)); await flip(); }
await b.go(Q, sys('ja-JP')); ok('new user, Japanese phone: zh-CN until enabled', await pk() === 'zh-CN'); await flip(); ok('then follows the system', await pk() === 'ja' && (await last()).pack === 'auto'); await flip(); ok('and back', await pk() === 'zh-CN');
await b.go(Q, HOST.replace("systemLocale:'zh-CN',", "systemLocale:'zh-CN',pack:'ko',extraPacks:true,")); ok('restart keeps an enabled Korea pack', await pk() === 'ko' && await ids() === 'auto,zh-CN,zh-TW,ja,ko' && await b.ev(`document.title==='복 가득'`));
await b.go('?mode=overlay&now=2027-01-10T10:00:00', HOST.replace("systemLocale:'zh-CN',", "systemLocale:'zh-CN',pack:'ja',effect:'hinode',extraPacks:true,")); const before = await pk(); await b.ev(`FestivalApp.applyHostState({pack:'zh-CN',effect:'lantern',extraPacks:false})`); ok('overlay follows a fallback', before === 'ja' && await pk() === 'zh-CN' && await eff() === 'lantern');
}
if (part === 'cost') {
console.log('frame cost, 390x844 @2x, script time per frame (step + draw, software canvas):');
for (const [p, e] of [['zh-CN', 'firecracker'], ['zh-CN', 'lantern'], ['zh-CN', 'envelope'], ['zh-CN', 'snow'], ['zh-CN', 'fireworks'], ['zh-CN', 'fu'], ['ja', 'hinode'], ['ko', 'saekdong']]) {
  await b.go(`${Q}&pack=${p}&effect=${e}`, HOST); if (e === 'fireworks') await b.ev(`(()=>{const e=${D}.engine;e.setAwake(false);for(let i=0;i<240;i++)e.active.step(1/30)})()`); // full sky
  const m = await b.ev(`(()=>{const e=${D}.engine;e.setAwake(false);if('${e}'==='firecracker')for(let i=0;i<900&&e.active.state()!=='bang';i++)e.active.step(1/30);const x=e.ctx,o=x.drawImage;let n=0,add=0,px=0;x.drawImage=function(i,...a){n++;if(x.globalCompositeOperation==='lighter'){add++;px+=(a[2]||0)*(a[3]||0)}return o.call(x,i,...a)};const T=[];for(let i=0;i<150;i++){const t=performance.now();e.active.step(1/30);e.render();T.push(performance.now()-t)}T.sort((a,b)=>a-b);delete x.drawImage;return{median:+T[75].toFixed(2),p95:+T[142].toFixed(2),draws:Math.round(n/150),additive:Math.round(add/150),glowFill:+(px/150/(390*844)).toFixed(2)}})()`);
  console.log('  ' + e.padEnd(10), JSON.stringify(m));
}
}
ok('no JS errors', !b.errors.length, b.errors.join('\n')); ok('no external requests', !b.external.length, b.external.join());
console.log(`${process.exitCode ? 'FAILED' : 'PASS'} ${n} checks`); await b.close();
