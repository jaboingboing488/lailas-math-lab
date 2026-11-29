/* The private family link: off without a link, remembered with one, and the one-time copy only ever adds.
   Made-up data and a pretend database; no network. Also checks the rule templates. */
const fs = require('fs'), path = require('path'), load = require('./load.js'), fixture = require('./fixture.js');
const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const KEY = 'Abc123Abc123Abc123Abc123Abc123Ab';
const open = storage => load(html, { now: Date.parse('2026-12-05T17:00:00-05:00'), storage: Object.assign({ 'lmath.home': 'x' }, storage) });
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
(async () => {
  const A = open({});
  ok(J(A, "return[famKey(),dbPath('sessions',famKey()).join('/')]").join() === ',sessions', 'without a link the original place is used');
  ok(J(A, "location.hash='#fam=short';readFamilyLink();return famKey()") === '', 'a malformed link is ignored');
  ok(J(A, `location.hash='#fam=${KEY}';store.set('lmath.fullDay','2026-12-05');readFamilyLink();return[famKey(),dbPath('profile',famKey()).join('/'),store.get('lmath.fullDay','x')]`).join() === `${KEY},fam/${KEY}/profile,`, 'a family link is remembered, and the next launch downloads everything');
  const run = async (already, refuse) => {
    const L = open({ 'lmath.fam': JSON.stringify(KEY) });
    await new Promise(r => setTimeout(r, 200));
    L.ctx.__o = JSON.stringify(fixture.sessions.slice(0, 6)); L.ctx.__already = JSON.stringify(already); L.ctx.__refuse = refuse; L.ctx.__log = [];
    const result = await L.ev(`(async()=>{const old=JSON.parse(__o);let mine=JSON.parse(__already);
      db={save:async s=>{if(__refuse&&s.id===old[2].id)throw new Error('permission-denied');__log.push('add '+s.id)},saveProfile:async p=>__log.push('profile '+p.topics),
        legacy:{sessions:async()=>old.map(s=>({id:s.id,data:s})),mine:async()=>mine.map(id=>({id})),profile:async()=>({topics:'old'}),myProfile:async()=>null}};
      try{return[await moveToFamily(),store.get('lmath.famMoved','')]}catch(e){return['error',store.get('lmath.famMoved','')]}})()`);
    return { result, log: L.ctx.__log };
  };
  const ids = fixture.sessions.slice(0, 6).map(s => s.id);
  const first = await run([ids[0], ids[1]], false);
  ok(first.result[0] === true && first.result[1] === KEY && first.log.filter(x => x.startsWith('add')).length === 4 && first.log.includes('profile old'), 'the move adds only what is missing, then the profile, and is marked done');
  const second = await run([], true);
  ok(second.result[0] === 'error' && second.result[1] === '' && second.log.filter(x => x.startsWith('add')).length === 5, 'a refused record leaves the move unfinished (it is retried) without blocking the others');
  for (const f of ['family-step1.rules', 'family-step2.rules']) {
    const r = fs.readFileSync(path.join(root, 'rules', f), 'utf8');
    ok(r.includes("'__FAMILY_KEY__'") && !/key == '[A-Za-z0-9]{24,64}'/.test(r) && /allow update, delete: if false/.test(r), f + ': holds no real key and never allows changing history');
    ok(f.includes('step2') ? !/match \/sessions\//.test(r) : /match \/sessions\/\{id\} \{[^}]*allow write: if false/s.test(r), f + (f.includes('step2') ? ': original place closed' : ': original place read-only'));
  }
  ok(!new RegExp("lmath\\.fam['\"],\\s*['\"][A-Za-z0-9]{24}").test(html), 'no key is written into the page');
  for (const cached of [true, false]) {
    const L = open({});
    await new Promise(r => setTimeout(r, 200));
    L.ctx.__cached = cached;
    await L.ev("(async()=>{hcOpen=async()=>null;loadFirestore=async()=>({recent:(s,cb)=>cb({docs:[],metadata:{fromCache:__cached}}),older:async()=>[],save:async()=>{}});await initDb()})()");
    ok(L.ev('S.sync') === (cached ? 'local' : 'live'), cached ? 'an offline answer does not show as synced' : 'a server answer shows as synced');
  }
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
  process.exit(fail ? 1 : 0);
})();
