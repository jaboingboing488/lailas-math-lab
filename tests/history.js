/* The whole history loads however long it is, late uploads arrive, and practice done offline is sent later.
   Made-up data and a stand-in database; no network. */
const fs = require('fs'), path = require('path'), load = require('./load.js'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const tick = () => new Promise(r => setTimeout(r, 30));
const NOW = Date.parse('2026-12-05T17:00:00-05:00'), DAY = 864e5;
const one = (id, ts, stars) => ({ id, ts, mode: 'guided', home: 'x', correct: 1, total: 1, secs: 5, stars: stars || 1, items: [{ t: 'sub2', ok: 1, h: 0 }] });
/* a visit: what the shared database holds, and whether there is a connection. `disk` and `memory` outlive the visit. */
const server = new Map(), disk = new Map();
let memory = { 'lmath.home': 'x', 'lmath.avatar': JSON.stringify(fixture.profile.avatar) };
async function visit(online, when) {
  const L = load(html, { now: when || NOW, storage: Object.assign({}, memory) }); await tick();
  L.ctx.__server = server; L.ctx.__disk = disk; L.ctx.__online = online; L.ctx.__log = { pages: 0, asked: [], sent: [] };
  await L.ev(`(async()=>{
    const doc=(s,waiting)=>({id:s.id,metadata:{hasPendingWrites:!!waiting},data:()=>{const o=Object.assign({},s);delete o.id;return o}});
    const sorted=()=>[...__server.values()].sort((a,b)=>b.ts-a.ts);
    hcOpen=async()=>({transaction:()=>({objectStore:()=>({getAll:()=>{const r={result:[...__disk.values()]};Promise.resolve().then(()=>r.onsuccess());return r},put:s=>__disk.set(s.id,Object.assign({},s))})})});
    let listener=null;const queued=[];
    loadFirestore=async()=>({
      fetchPage:async(after,size)=>{if(!__online)throw Object.assign(new Error('offline'),{code:'unavailable'});__log.pages++;const all=sorted(),from=after?all.findIndex(s=>s.id===after.id)+1:0;return all.slice(from,from+size).map(s=>doc(s))},
      recent:(since,cb)=>{__log.asked.push(since);listener=cb;cb({docs:__online?sorted().filter(s=>s.ts>since).slice(0,1000).map(s=>doc(s)):[],metadata:{fromCache:!__online}})},
      save:s=>{__log.sent.push(s.id);
        if(__online){if(__server.has(s.id))return Promise.reject(Object.assign(new Error('no'),{code:'permission-denied'}));__server.set(s.id,Object.assign({},s));return Promise.resolve()}
        /* offline, the real library shows the write to listeners at once and the promise never settles */
        queued.push(s);if(listener)listener({docs:queued.map(x=>doc(x,true)),metadata:{fromCache:true}});return new Promise(()=>{})},
      profile:()=>{},saveProfile:async()=>{}});
    S.sessions=store.get('lmath.sessions',[]);await initDb()})()`);
  await tick();
  return { L, log: L.ctx.__log, keep: () => { memory = Object.assign({}, L.mem) } };
}
(async () => {
  const N = 2700;
  for (let i = 0; i < N; i++) server.set('h' + String(i).padStart(5, '0'), one('h' + String(i).padStart(5, '0'), NOW - i * 3600000));
  let v = await visit(true); v.keep();
  ok(v.L.ev('S.sessions.length') === N && v.log.pages === Math.ceil((N + 1) / 500), `a new device reads all ${N} sessions in pages (${v.log.pages})`);
  ok(v.log.asked[0] === NOW - 14 * DAY && v.log.sent.length === 0, 'then listens from two weeks back, and sends nothing');
  v = await visit(true); v.keep();
  ok(v.log.pages === 0 && v.L.ev('S.sessions.length') === N, 'the same day reads only the recent two weeks and still shows everything');
  server.set('late1', one('late1', NOW - 40 * DAY, 9));
  v = await visit(true, NOW + DAY); v.keep();
  ok(v.log.pages > 0 && J(v.L, "return S.sessions.some(s=>s.id==='late1')"), 'an upload 40 days late arrives with the next day’s full read, past the 1000 newest');
  /* offline practice */
  v = await visit(false, NOW + DAY);
  v.L.ev("saveSession({ts:Date.now(),mode:'guided',home:'x',total:1,correct:1,secs:5,stars:6,items:[{t:'sub2',ok:1,h:0}]})"); await tick(); v.keep();
  const id = v.L.ev('S.sessions[0].id');
  ok(v.L.ev('S.sync') === 'local' && v.L.ev(`pending.has('${id}')`) && !server.has(id), 'practice done offline waits on the device');
  v = await visit(true, NOW + 2 * DAY); v.keep();
  ok(server.has(id) && !v.L.ev(`pending.has('${id}')`) && v.L.ev('S.sync') === 'live', 'it is sent on the next visit and leaves the queue');
  ok(v.log.sent.filter(x => x === id).length === 1, 'it is sent once, even though two checks notice it');
  v = await visit(true, NOW + 2 * DAY); v.keep();
  ok(v.log.sent.length === 0, 'nothing is sent twice');
  /* something only this device holds, found by the daily full read */
  disk.set('old1', one('old1', NOW - 10 * DAY)); disk.set('old2', one('old2', NOW - 200 * DAY));
  v = await visit(true, NOW + 3 * DAY); v.keep();
  ok(v.log.sent.includes('old1') && !v.log.sent.includes('old2'), 'a recent stranded session is sent; a very old one the database lacks is not brought back');
  /* the full read fails offline: it is tried again, not skipped for the day */
  v = await visit(false, NOW + 4 * DAY); v.keep();
  ok(v.L.mem['lmath.fullDay'] !== JSON.stringify('2026-12-09'), 'a failed full read is not counted');
  v = await visit(true, NOW + 4 * DAY);
  ok(v.log.pages > 0 && v.L.mem['lmath.fullDay'] === JSON.stringify('2026-12-09'), 'it runs as soon as there is a connection');
  /* a present must never vanish: practice saved before the history had loaded stays when an older read arrives */
  {
    const L = load(html, { now: NOW, storage: { 'lmath.home': 'x' } });
    const days = ['01', '02', '03'].map(d => one('p' + d, Date.parse('2026-12-' + d + 'T18:00:00-05:00')));
    L.ctx.__d = JSON.stringify(days); L.ev("S.sessions=JSON.parse(__d).reverse();store.set('lmath.sessions',S.sessions)");
    L.ev("saveSession({ts:Date.now(),mode:'guided',home:'x',total:1,correct:1,secs:5,stars:6,items:[{t:'sub2',ok:1,h:0}]})");
    L.ev('pending.clear();saveLocalCopy()');
    L.ev('takeDocs(JSON.parse(__d).map(s=>({id:s.id,data:()=>s,metadata:{}})))');
    ok(L.ev('presBoxes().length') === 4, "today's present stays when a read that started earlier arrives without it");
  }
  /* the device's history store lacks a day that its saved copy still holds: nothing shown may go away when the history loads */
  {
    const L = load(html, { now: NOW, storage: { 'lmath.home': 'x' } });
    const days = ['01', '02', '03', '04'].map(d => one('q' + d, Date.parse('2026-12-' + d + 'T18:00:00-05:00')));
    L.ctx.__d = JSON.stringify(days); L.ev("S.sessions=JSON.parse(__d).reverse();store.set('lmath.sessions',S.sessions)");
    const before = L.ev('presBoxes().length');
    L.ev('takeDocs(JSON.parse(__d).slice(0,3).map(s=>({id:s.id,data:()=>s,metadata:{}})))');
    ok(before === 4 && L.ev('presBoxes().length') === 4, 'a present shown from the saved copy stays after the history loads without that day');
  }
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
  process.exit(fail ? 1 : 0);
})();
