// Renders the promo stills and video frames from the real web layer in headless Chrome.
//   CHROME=<chrome> node tools/promo.mjs stills <out-dir> [name ...]
//   CHROME=<chrome> node tools/promo.mjs frames <out-dir> <kids|lantern|envelope|finale> [every-nth]
//   sh tools/promo_video.sh <frames-dir> <out.mp4>
// Time, timers and random numbers are simulated, so every run gives the same pictures and no frame is ever dropped.
import fs from 'node:fs'; import path from 'node:path'; import { open } from '../tests/cdp.mjs';
const [, , job, out, ...rest] = process.argv, ROOT = new URL('../app/src/main', import.meta.url).pathname, W = ROOT + '/assets/web', FPS = 30;
fs.mkdirSync(out, { recursive: true });

// ---- simulated clock: Date, performance, timers, animation frames and CSS animations all move only in tick() ----
const CLOCK = (seed, init) => `(()=>{localStorage.clear();let T=0,id=0,q=[],raf=[],s=${seed};const D0=Date.now();
Math.random=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
Date.now=()=>D0+T;performance.now=()=>T;delete window.AudioContext;delete window.webkitAudioContext;
window.setTimeout=(f,ms=0)=>(q.push({id:++id,at:T+ms,f}),id);window.clearTimeout=i=>{q=q.filter(x=>x.id!==i)};window.setInterval=()=>0;
window.requestAnimationFrame=f=>(raf.push(f),raf.length);
window.tick=(ms,n=1)=>{for(let i=0;i<n;i++){T+=ms;for(;;){const d=q.filter(x=>x.at<=T).sort((a,b)=>a.at-b.at)[0];if(!d)break;q=q.filter(x=>x!==d);d.f()}
 const r=raf;raf=[];r.forEach(f=>f(T));document.getAnimations().forEach(a=>{if(a.playState!=='paused'){a.pause();a.currentTime=0}else a.currentTime+=ms})}};
window.AndroidHost={getInitialState:()=>${JSON.stringify(JSON.stringify(init))},syncFromWeb(){},toggleOverlay(){},haptic(){},setTiltEnabled(){},shareImage(){}};})();`;
// Fixed top quality; the canvas follows the capture scale instead of the phone cap of 2x.
const READY = dpr => `(()=>{window.E=FestivalApp.debug().engine;E.govern=()=>{};E.resize=function(){const e=this.env;this.dpr=e.dpr=${dpr};e.w=innerWidth;e.h=innerHeight;this.canvas.width=e.w*${dpr};this.canvas.height=e.h*${dpr}};E.resize();E.start(E.activeId);
window.A=()=>E.active;window.sec=s=>tick(1000/${FPS},Math.round(s*${FPS}));window.until=(f,max=60)=>{for(let i=0;i<max*${FPS};i++){if(f())return;tick(1000/${FPS})}throw new Error('scene never reached: '+f)};
window.touch=(x,y,vx=0,vy=0)=>{A().pointer('down',x,y,vx,vy);A().pointer('move',x,y,vx,vy);A().pointer('up',x,y,0,0)};
window.openOne=(lo=.24,hi=.6)=>{const p=A().field.items.filter(p=>!p.open&&!p.held&&p.x>70&&p.x<E.env.w-70&&p.y>E.env.h*lo&&p.y<E.env.h*hi).sort((a,b)=>b.k-a.k)[0];if(p)touch(p.x,p.y);return!!p};0})()`;
const state = (effect, extra = {}) => ({ systemLocale: 'zh-CN', pack: 'zh-CN', effect, autoRecommend: false, opacity: 1, opacitySet: true, safeTopPx: 30, safeBottomPx: 14, ...extra });

async function stage(b, dpr, seed, init, { mode = 'app', now = '2027-02-06T20:00:00' } = {}) {
  await b.go(`?mode=${mode}&now=${now}&effect=${init.effect}`, CLOCK(seed, init));
  await b.ev(`(FestivalApp.setScreenAwake(true),${READY(dpr)})`); await b.ev('document.fonts.ready.then(()=>0)');
}

// ---- stills, 390x844 @2x ----
const strings = Object.fromEntries([...fs.readFileSync(ROOT + '/res/values/strings.xml', 'utf8').matchAll(/<string name="(\w+)"[^>]*>([^<]*)</g)].map(m => [m[1], m[2]]));
const colors = d => Object.fromEntries([...fs.readFileSync(`${ROOT}/res/${d}/colors.xml`, 'utf8').matchAll(/name="(\w+)">(#\w+)</g)].map(m => [m[1], m[2]]));
const BALL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v2.6M12 18.4v3.6M9 4.6h6M9 18.4h6M12 6C6 6 4 9 4 11.5S6 17 12 17S20 14 20 11.5S18 6 12 6z"/><path stroke-width="1.2" d="M12 6v11M8.6 6.6C7.4 9.8 7.4 13.2 8.6 16.4M15.4 6.6C16.6 9.8 16.6 13.2 15.4 16.4"/></svg>';
/* The widget and the floating panel are native Android views, which cannot run here. These are HTML drawings of them made
 * from the same numbers: texts from strings.xml, colours from colors.xml, sizes from the layout and FloatingControllerView. */
const HOME = `position:fixed;inset:0;z-index:0;background:radial-gradient(120% 60% at 80% 100%,#f0b48a55,transparent 70%),linear-gradient(180deg,#233a5e 0%,#54648a 38%,#b98a86 72%,#e0ac86 100%)`;
const HILLS = '<svg style="position:absolute;left:0;bottom:0;width:100%" viewBox="0 0 390 300" preserveAspectRatio="none"><path d="M0 150Q80 60 170 130T390 90V300H0z" fill="#7d5a6c" opacity=".55"/><path d="M0 210Q110 120 220 190T390 160V300H0z" fill="#4d3a55" opacity=".7"/><path d="M0 260Q130 190 260 240T390 220V300H0z" fill="#2b2540"/></svg>';
const clockHtml = '<div style="position:absolute;top:64px;width:100%;text-align:center;color:#fff;text-shadow:0 1px 8px #0005"><div style="font-size:66px;line-height:1;letter-spacing:1px">20:26</div></div>';
const widgetHtml = (c, v) => `<div style="background:${c.widget_bg};border:1px solid ${c.widget_border};border-radius:20px;padding:10px 16px;min-height:112px;display:flex;flex-direction:column;justify-content:center;line-height:1.33;box-shadow:0 4px 14px #0003">
<div style="display:flex;align-items:center"><div style="flex:1"><div style="font-size:16px;color:${c.widget_text}">${v.date}</div><div style="font-size:12px;color:${c.widget_muted}">${v.lunar}</div></div>
<div style="text-align:right;margin-left:10px"><div style="font-size:12px;color:${c.widget_muted}">${v.label}</div><div style="font-size:22px;color:${c.widget_accent}">${v.days}</div></div></div>
<div style="display:flex;align-items:center;margin-top:6px"><div style="flex:1;font-size:14px;color:${c.widget_accent}">${v.bless}</div><div style="font-size:10px;margin-left:8px;color:${c.widget_muted}">${strings.app_name}</div></div></div>`;
async function home(b, html, dim, clock) {
  await b.ev(`(()=>{const d=document.createElement('div');d.style.cssText=${JSON.stringify(HOME)};d.innerHTML=${JSON.stringify(HILLS + (clock ? clockHtml : ''))};document.body.prepend(d);
   const n=document.createElement('div');n.style.cssText='position:fixed;inset:0;z-index:5;${dim ? 'background:#00000024' : ''}';n.innerHTML=${JSON.stringify(html)};document.body.append(n)})()`);
}
const widgetValues = b => b.ev(`(()=>{const p=FestivalApp.debug().pack,t=Lunar.stamp(2027,1,30),c=Festival.countdown(p,t),d=new Date(t),f=${JSON.stringify(strings)};return{date:f.widget_date.replace('%1$d',d.getUTCMonth()+1).replace('%2$d',d.getUTCDate()).replace('%3$s','日一二三四五六'[d.getUTCDay()]),lunar:'农历 '+Festival.lunarText(p,t,true),label:f.widget_to_festival.replace('%1$s',c.name),days:f.widget_days.replace('%1$d',c.days),bless:Festival.blessing(p,t)}})()`);
const chip = (t, css = '') => `<div style="flex:1;text-align:center;font-size:11.5px;line-height:1.33;padding:8px 6px;border-radius:10px;background:#ffffff1a;border:1px solid #f3c96938;color:#e8f8fc;${css}">${t}</div>`;
const STILLS = {
  '01-main': [11, state('lantern', { opacity: 0.8, opacitySet: false, autoRecommend: true }), { now: '2027-01-30T20:00:00' }, `sec(3);document.getElementById('btn-settings').click();sec(.6)`],
  '02-firecracker-light': [5, state('firecracker'), {}, `A().plan.dud=false;until(()=>A().state()==='light');sec(2.2)`],
  '03-firecracker-rocket': [5, state('firecracker'), {}, `A().plan.dud=false;until(()=>A().info().rocket);until(()=>!A().info().rocket);sec(.55)`],
  '04-lantern': [21, state('lantern'), { now: '2027-01-30T20:00:00' }, `sec(2);touch(195,260,300);sec(.35);touch(120,430,300);sec(.25)`],
  '05-envelope': [8, state('envelope'), {}, `sec(1.5);for(let i=0;i<5;i++){until(()=>openOne(.2,.7));sec(2.2)}until(()=>openOne(.3,.6));sec(.34)`],
  '06-fu': [3, state('fu'), {}, `(()=>{sec(.3);const b=A().box;for(let y=10;y<b.h*.8;y+=16)for(let x=4;x<b.w;x+=16){A().pointer(y===10&&x===4?'down':'move',b.x+x*b.k,b.y+y*b.k,300,0)}A().pointer('up',0,0,0,0);sec(1.4)})()`],
  '07-fireworks': [14, state('fireworks', { fireworksBackdrop: 'classic' }), { now: '2027-02-05T22:00:00' }, `sec(4);touch(200,250);sec(.12);touch(100,360);sec(.1);touch(300,390);sec(.78)`],
};
async function stills() {
  const b = await open(W, { w: 390, h: 844, dpr: 2 }), want = n => !rest.length || rest.includes(n);
  const save = async n => { const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 }); fs.writeFileSync(path.join(out, n + '.jpg'), Buffer.from(r.data, 'base64')); console.log(n); };
  for (const [n, [seed, init, opt, play]] of Object.entries(STILLS)) { if (!want(n)) continue; await stage(b, 2, seed, init, opt); await b.ev(`(()=>{${play};document.getElementById('toast').style.display='none'})()`); await save(n); }
  if (want('08-widget')) {
    await stage(b, 2, 1, state('lantern'), { mode: 'overlay', now: '2027-01-30T20:26:00' }); const v = await widgetValues(b);
    await home(b, `<div style="position:absolute;left:20px;right:20px;top:176px;display:grid;gap:22px">${widgetHtml(colors('values'), v)}${widgetHtml(colors('values-night'), v)}</div>`, false, true);
    await b.ev(`document.getElementById('stage').style.display='none'`); await save('08-widget');
  }
  if (want('09-overlay-panel')) {
    await stage(b, 2, 21, state('lantern'), { mode: 'overlay', now: '2027-01-30T20:26:00' });
    const fx = await b.ev(`FestivalApp.debug().pack.effects.map(e=>[e.id,e.short])`), cell = ([id, t]) => { const on = id === 'lantern'; return `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:56px;padding:7px 2px 6px;border-radius:10px;font-size:11.5px;line-height:1.33;background:${on ? '#f6c45f3d' : '#ffffff14'};border:1px solid ${on ? '#f6c45fcc' : '#f3c9692b'};color:${on ? '#fff4d4' : '#f3e6d8'}"><img src="icons/${id}.svg" width="26" height="26">${t}</div>`; };
    const top = Math.round(844 * 0.38), panel = `<div style="position:absolute;right:10px;top:${top - 20}px;width:242px;padding:12px;border-radius:18px;background:#360a0df2;border:1px solid #f3c96966;box-shadow:0 8px 24px #0006">
<div style="display:flex;align-items:center;font-size:13.5px;line-height:1.33;color:#f2faff"><span style="flex:1">${strings.panel_effects}</span><span style="font-size:10.5px;padding:2px 7px;border-radius:99px;background:#5df2b12e;border:1px solid #5df2b188;color:#c4ffe5">${strings.badge_running}</span></div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px 5px;margin-top:8px">${fx.map(cell).join('')}</div><div style="height:1px;background:#f3c9692a;margin:10px 0 9px"></div>
<div style="display:grid;gap:6px"><div style="display:flex">${chip(strings.panel_interact, 'background:#f6c45f3d;border-color:#f6c45fcc;color:#fff4d4')}</div><div style="display:flex;gap:6px">${chip(strings.panel_pause)}${chip(strings.panel_open)}</div><div style="display:flex;gap:6px">${chip(strings.panel_hide)}${chip(strings.panel_stop, 'background:#ff5e7338;border-color:#ff859480;color:#ffc2ca')}</div></div></div>`;
    // the panel opens over the ball, so a second look at the ball is not needed; the effect keeps its 80 % window
    await home(b, panel, true); await b.ev(`(()=>{FestivalApp.setInteract(false,1,50);document.getElementById('stage').style.opacity=.8;sec(2);touch(120,260,300);sec(.4)})()`); await save('09-overlay-panel');
  }
  if (want('10-overlay-ball')) {
    await stage(b, 2, 8, state('envelope'), { mode: 'overlay', now: '2027-02-06T20:26:00' });
    await home(b, `<div style="position:absolute;right:10px;top:${Math.round(844 * 0.38)}px;width:46px;height:46px;padding:11px;border-radius:50%;background:#560e12d9;border:1px solid #f3c969aa;color:#ffe4a8;opacity:.88;box-shadow:0 3px 10px #0006">${BALL}<i style="position:absolute;right:4px;bottom:4px;width:9px;height:9px;border-radius:50%;background:#5df2b1;border:1px solid #0f2434cc"></i></div>`);
    await b.ev(`(()=>{localStorage.setItem('tally.zh-CN','{"n":6,"sum":208.64}');FestivalApp.applyHostState({});FestivalApp.setInteract(false,1,40);document.getElementById('stage').style.opacity=.8;until(()=>A().labels.length>0&&A().labels[0].t>.6)})()`); await save('10-overlay-ball');
  }
  if (b.errors.length) throw new Error(b.errors.join('\n')); await b.close();
}

// ---- video frames, 432x768 @2.5x = 1080x1920, 30 fps ----
const CAPTION = (t, s) => `(()=>{const d=document.createElement('div');d.id='cap';d.style.cssText='position:fixed;left:0;right:0;bottom:0;padding:70px 0 44px;background:linear-gradient(transparent,#1a0405e6 55%);text-align:center;z-index:9;text-shadow:0 2px 10px #000a';d.innerHTML='<div style="font-size:27px;letter-spacing:3px;color:#f3c969">${t}</div><div style="font-size:14px;letter-spacing:1px;opacity:.88;margin-top:3px">${s}</div>';document.body.append(d);const c=document.createElement('style');c.textContent='#dock,#toast,#countdown{display:none!important}';document.head.append(c)})()`;
// Each scene: seed, state, caption, preparation, length in seconds, and what happens at which second.
const SCENES = {
  kids: [5, state('firecracker', { safeBottomPx: -40 }), ['小朋友放鞭炮', '点燃引信，快跑！'], `A().plan.dud=false;sec(.7)`, 11.6, { 2.2: `until(()=>A().state()==='light');sec(1.3)` }],
  lantern: [21, state('lantern'), ['红灯笼', '划一下，流光沿着灯绳传开'], `sec(1)`, 4.2, { 0.5: 'touch(110,190,320)', 1.3: 'touch(300,330,-320)', 2.2: 'touch(130,480,320)', 3: 'touch(310,200,-320)' }],
  envelope: [8, state('envelope'), ['红包雨', '拆出吉利数和祝福'], `sec(1.5)`, 5, { 0.6: 'openOne(.25,.6)', 2.7: 'openOne(.25,.6)' }],
  finale: [14, state('fireworks', { fireworksBackdrop: 'classic', safeBottomPx: 14 }), null, `document.head.insertAdjacentHTML('beforeend','<style>#dock,#toast,#countdown{display:none!important}</style>');A().strings.length=0;E.env.intensity=1.7;E.celebrate(60);sec(3)`, 7,
    { 1.6: `document.body.insertAdjacentHTML('beforeend','<div id="end" style="position:fixed;left:0;right:0;top:56%;text-align:center;z-index:9;text-shadow:0 3px 18px #000c;opacity:0"><div style="font-size:74px;letter-spacing:10px;text-indent:10px;line-height:1.15;color:#f3c969">福满屏</div><div style="font-size:18px;letter-spacing:3px;margin-top:8px">让好福气铺满手机屏幕</div></div>');window.onframe=()=>{const e=document.getElementById('end');e.style.opacity=Math.min(1,+e.style.opacity+1/18)}` }],
};
async function frames() {
  const [name, nth = 1] = rest, [seed, init, cap, prep, len, cues] = SCENES[name], b = await open(W, { w: 432, h: 768, dpr: 2.5 }), t0 = Date.now(); let n = 0;
  await stage(b, 2.5, seed, init); if (cap) await b.ev(CAPTION(...cap)); await b.ev(prep);
  const at = Object.entries(cues).map(([t, x]) => [Math.round(t * FPS), x]), total = Math.round(len * FPS);
  for (let i = 0; i < total; i++) {
    for (const [f, x] of at) if (f === i) await b.ev(`(()=>{${x}})()`);
    await b.ev(`(tick(1000/${FPS}),window.onframe&&onframe(),0)`); if (i % nth) continue;
    const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true });
    fs.writeFileSync(path.join(out, `${name}-${String(n++).padStart(4, '0')}.jpg`), Buffer.from(r.data, 'base64'));
  }
  if (b.errors.length) throw new Error(b.errors.join('\n')); await b.close(); console.log(name, n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
await (job === 'stills' ? stills() : frames());
