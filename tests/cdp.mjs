// Minimal DevTools driver: static server + headless Chrome, no npm packages.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
export async function open(root, { w = 390, h = 844, dpr = 2, chrome = process.env.CHROME } = {}) {
  const external = [], srv = http.createServer((q, r) => {
    const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}/index.html`, dir = fs.mkdtempSync(path.join(process.env.TESTTMP || os.tmpdir(), 'cdp-'));
  const cp = spawn(chrome, ['--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--hide-scrollbars', '--disable-dev-shm-usage', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((res, rej) => { let b = ''; cp.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) res(m[0]); }); cp.once('exit', c => rej(new Error('chrome exit ' + c + b))); });
  const ws = new WebSocket(url); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), errors = []; let sid;
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.id) { const p = wait.get(m.id); wait.delete(m.id); m.error ? p[1](new Error(JSON.stringify(m.error))) : p[0](m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(JSON.stringify(m.params.args));
    else if (m.method === 'Network.requestWillBeSent' && !/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(m.params.request.url)) external.push(m.params.request.url); };
  const send = (method, params = {}, s = sid) => new Promise((a, b) => { wait.set(++id, [a, b]); ws.send(JSON.stringify({ id, method, params, sessionId: s })); });
  const t = await send('Target.createTarget', { url: 'about:blank' }, undefined);
  sid = (await send('Target.attachToTarget', { targetId: t.targetId, flatten: true }, undefined)).sessionId;
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const api = { errors, external, send, sleep,
    ev: async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; },
    go: async (q, init) => { if (api.s) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: api.s }); api.s = (await send('Page.addScriptToEvaluateOnNewDocument', { source: init || '' })).identifier;
      await send('Page.navigate', { url: base + q }); for (let i = 0; i < 100; i++) { await sleep(60); if (await api.ev('document.body&&document.body.dataset.ready==="1"').catch(() => 0)) return; } throw new Error('not ready ' + errors.join()); },
    shot: async f => fs.writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64')),
    swipe: async (x0, y0, x1, y1, n = 10, ms = 16, end = 'touchEnd') => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      for (let i = 1; i <= n; i++) { await sleep(ms); await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n }] }); }
      await send('Input.dispatchTouchEvent', { type: end, touchPoints: [] }); },
    close: async () => { try { ws.close(); } catch {} cp.kill('SIGKILL'); srv.close(); await sleep(200); fs.rmSync(dir, { recursive: true, force: true }); } };
  return api;
}
