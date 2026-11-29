/* A throwaway headless Chrome on a local copy of the site with the database blocked. Needs Node 22+ and Chrome.
   Set CHROME to the browser's path if it is not found. LAB_URL points the same checks at a published copy.
   Options for the sign-in tests: hostRules (what stays blocked), rewrite (change the served page), init (script run
   before the page), allowLive (stand-in services only, where "Synced" is expected), onEvent (browser events). */
const { spawn } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BLOCK = '--host-resolver-rules=MAP *.googleapis.com 0.0.0.0, MAP *.gstatic.com 0.0.0.0, MAP *.firebaseio.com 0.0.0.0, MAP *.google.com 0.0.0.0';
function findChrome() {
  return [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && fs.existsSync(p));
}
module.exports = async function open(opts) {
  opts = opts || {};
  const root = opts.root || path.join(__dirname, '..', '..'), port = opts.port || 8790;
  const srv = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
    const file = path.join(root, u); if (!file.startsWith(path.resolve(root))) { res.writeHead(403); return res.end() }
    fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); res.end() } else { if (opts.rewrite && u === '/index.html') d = opts.rewrite(String(d)); res.writeHead(200, { 'content-type': MIME[path.extname(u)] || 'application/octet-stream' }); res.end(d) } });
  });
  await new Promise(r => srv.listen(port, '127.0.0.1', r));
  const exe = findChrome(); if (!exe) throw new Error('Chrome not found: set CHROME');
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'labtest-'));
  const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=' + (port + 600), '--user-data-dir=' + prof, '--window-size=900,900', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', opts.hostRules ? '--host-resolver-rules=' + opts.hostRules : BLOCK, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let targets; for (let i = 0; i < 60; i++) { try { targets = await (await fetch('http://127.0.0.1:' + (port + 600) + '/json')).json(); if (targets.length) break } catch (e) { } await sleep(250) }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const pend = {}, logs = [], requests = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id] }
    else if (d.method === 'Runtime.consoleAPICalled') { if (['error', 'warning'].includes(d.params.type)) logs.push(d.params.type + ': ' + d.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300)) }
    else if (d.method === 'Runtime.exceptionThrown') logs.push('EXC: ' + JSON.stringify(d.params.exceptionDetails).slice(0, 500));
    else if (d.method === 'Log.entryAdded') { if (d.params.entry.level === 'error') logs.push('log: ' + d.params.entry.text.slice(0, 300)) }
    else if (d.method === 'Network.requestWillBeSent') requests.push({ id: d.params.requestId, url: d.params.request.url, method: d.params.request.method });
    if (d.method && opts.onEvent) opts.onEvent(d, send);
  };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })) });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 700)); return r.result.result.value };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');
  if (opts.init) await send('Page.addScriptToEvaluateOnNewDocument', { source: opts.init });
  /* ?d=YYYY-MM-DD pretends it is that evening */
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "(()=>{const R=Date;const q=new URLSearchParams(location.search).get('d');if(!q)return;const off=R.parse(q+'T18:00:00-05:00')-R.now();window.Date=class extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+off)}static now(){return R.now()+off}};localStorage.clear()})()" });
  const view = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(400) };
  const shot = async file => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')) };
  const go = async date => {
    await send('Page.navigate', { url: (opts.url || process.env.LAB_URL || 'http://127.0.0.1:' + port + '/index.html') + (date ? '?d=' + date : '') });
    for (let k = 0; k < 40; k++) { await sleep(700); try { if (await ev('typeof S') === 'object' && await ev('typeof worldInit') === 'function') break } catch (e) { } }
    await sleep(1500);
    if (!opts.allowLive && await ev('S.sync') === 'live') throw new Error('STOP: the database is reachable');
  };
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
  const close = () => { ws.close(); chrome.kill(); srv.close(); setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }) } catch (e) { } }, 800) };
  return { send, ev, view, shot, go, mouse, close, logs, requests, sleep };
};
