/* The app must open, 3D rooms included, with no connection straight after installing or updating.
   Runs the real sw.js in Node with a stand-in cache and network. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const repo = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(repo, f), 'utf8');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const ORIGIN = 'https://site.test/app/', abs = u => new URL(typeof u === 'string' ? u : u.url, ORIGIN).href;
const html = read('index.html');
const scripts = [...html.matchAll(/(?:src="|import\(')\.?\/?([\w./-]+\.js\?v=[\w-]+)/g)].map(m => m[1]);
/* every bundled 3D file the room reaches, following each file's own imports */
const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports;
const bundled = new Set();
(function follow(file) {
  for (const m of read(file).matchAll(/(?:from|import)\s*['"]([^'"\n]+)['"]/g)) {
    const spec = m[1];
    let next = null;
    if (spec === 'three') next = map.three.replace('./', '');
    else if (spec.startsWith('three/addons/')) next = spec.replace('three/addons/', map['three/addons/'].replace('./', ''));
    else if (spec.startsWith('.')) next = path.posix.join(path.posix.dirname(file), spec);
    if (next && next.startsWith('vendor/') && !bundled.has(next)) { bundled.add(next); if (!next.endsWith('three.module.min.js')) follow(next) }
  }
})('room3d.js');
async function scenario(previous) {
  let online = true; const stores = new Map(), res = u => ({ url: u, ok: true, clone() { return res(u) } });
  const net = async r => { if (!online) throw new Error('offline'); const u = abs(r), p = new URL(u).pathname.replace('/app/', ''); if (p && !fs.existsSync(path.join(repo, p))) throw new Error('no such file ' + p); return res(u) };
  const api = n => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n); return { addAll: async l => { for (const u of l) m.set(abs(u), await net(u)) }, put: async (k, v) => m.set(abs(k), v) } };
  const caches = { open: async n => api(n), keys: async () => [...stores.keys()], delete: async n => stores.delete(n), match: async k => { for (const m of stores.values()) { const v = m.get(abs(k)); if (v) return v } } };
  const on = {}, self = { addEventListener: (t, f) => on[t] = f, skipWaiting: async () => { }, clients: { claim: async () => { } } };
  vm.runInNewContext(read('sw.js'), { self, caches, fetch: net, location: new URL(ORIGIN), URL, Promise });
  const wait = async t => { let p; on[t]({ waitUntil: x => p = x }); await p };
  if (previous) await (await caches.open('labs-previous')).put('index.html', res('old'));
  await wait('install'); await wait('activate'); online = false;
  const get = async u => { let p; on.fetch({ request: { url: abs(u), method: 'GET' }, respondWith: x => p = x }); try { const r = await p; return !!r && r.url !== 'old' && r.url.split('?')[0] === abs(u).split('?')[0] } catch (e) { return false } };
  const missing = [];
  for (const u of ['index.html', 'manifest.webmanifest', ...scripts, ...bundled]) if (!await get(u)) missing.push(u);
  return { missing, caches: stores.size };
}
(async () => {
  ok(scripts.length >= 5 && bundled.size >= 8, `the page uses ${scripts.length} versioned scripts and ${bundled.size} bundled 3D files`);
  const a = await scenario(false), b = await scenario(true);
  ok(!a.missing.length, 'everything opens offline after the first install' + (a.missing.length ? ': missing ' + a.missing.join(', ') : ''));
  ok(!b.missing.length && b.caches === 1, 'and after an update, with the old cache removed' + (b.missing.length ? ': missing ' + b.missing.join(', ') : ''));
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
  process.exit(fail ? 1 : 0);
})();
