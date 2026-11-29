/* Birthday limits, star labels, decoration counting, the saved arrangement and how history is downloaded. Made-up data. */
const fs = require('fs'), path = require('path'), load = require('./load.js'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const open = (when, list, av, storage) => { const L = load(html, { now: Date.parse(when), storage: Object.assign({ 'lmath.avatar': JSON.stringify(av || fixture.profile.avatar), 'lmath.home': 'x' }, storage) }); L.ctx.__S = JSON.stringify((list || []).slice().sort((a, b) => b.ts - a.ts)); L.ev('S.sessions=JSON.parse(__S);S.home="x"'); return L };
const play = (L, mode, stars, a) => J(L, `const s={ts:Date.now(),mode:'${mode}',home:'x',correct:1,total:1,secs:1,stars:${stars},items:[{t:'sub2',w:'cat',ok:1,h:0${a ? ",a:'" + a + "'" : ''}}]};saveSession(s);return s.stars`);

/* birthday */
const bday = Object.assign({}, fixture.profile.avatar, { bday: '0202' });
const B = open('2027-02-02T17:00:00-05:00', [], bday);
ok([1, 2, 3, 4, 5, 6, 7, 8, 9].map(() => play(B, 'guided', 48)).reduce((a, b) => a + b) === 200, 'birthday: math limit doubles to 200');
ok([1, 2, 3, 4, 5, 6].map(() => play(B, 'spell', 100)).reduce((a, b) => a + b) === 200 && J(B, "return homeView().includes('of 500 stars')"), 'birthday: spelling 200, day 500');
const N = open('2027-02-03T17:00:00-05:00', [], bday);
ok([1, 2, 3, 4].map(() => play(N, 'guided', 48)).reduce((a, b) => a + b) === 100, 'the next day is back to normal');
/* labels */
const L = open('2026-12-02T17:00:00-05:00', []);
play(L, 'guided', 100, 'sk:sub2');
ok(play(L, 'guided', 24, 'sk:sub3o') === 0, 'a second math round after the limit earns nothing');
ok(J(L, "return[starTag('sk:sub2').includes('earned'),starTag('sk:sub3o').includes('limit'),starTag('sk:subz').includes('limit')]").join() === 'true,true,true', 'labels: earned, limited, limited');
/* decorations */
ok(J(L, 'return treeCounts().math') === 2, 'the limited first round still counts toward decorations');
play(L, 'guided', 0, 'sk:sub3o'); play(L, 'guided', 0, 'sk:sub3o');
ok(J(L, 'return treeCounts().math') === 2, 'repeating an activity does not add up');

/* the saved arrangement */
const R = open('2026-11-29T17:00:00-05:00', fixture.sessions);
const rooms = X => J(X, "return ['bed','nook'].map(r=>roomItems(r).map(o=>[o.id,o.x,o.y,o.on].join()).sort())");
const before = rooms(R);
ok(J(R, 'return freezeLayout()') === true && JSON.stringify(rooms(R)) === JSON.stringify(before), 'saving the arrangement moves nothing');
ok(J(R, 'return freezeLayout()') === false, 'it happens once');
J(R, "const a=getAv();a.room=Object.assign({},a.room,{dtop:[],posters:['','','','',''],rug:'none'});store.set('lmath.avatar',a);return 1");
ok(JSON.stringify(rooms(R)) === JSON.stringify(before), 'changing the old one-room settings no longer shifts anything');
J(R, "S.room='nook';bringHere('r:rug:rainbow');return 1");
ok(J(R, "return placed().filter(o=>o.key==='r:rug:rainbow').length") === 0, 'taking something out still works');
const G = open('2026-12-06T17:00:00-05:00', [...fixture.sessions, { id: 'g', ts: Date.parse('2026-12-05T12:00:00-05:00'), mode: 'guided', stars: 600, total: 1, correct: 1, items: [{ t: 'sub2', ok: 1 }] }], J(R, 'return getAv()'));
ok(J(G, "return roomItems('grad').map(o=>o.key).sort().join()") === 'w:grad:armchair,w:grad:hearth', 'a room that opens later still arrives with its first furniture');
const X = open('2027-01-10T17:00:00-05:00', fixture.sessions, J(R, 'return getAv()'));
ok(!J(X, "return placed().some(o=>o.key==='f:tree')"), 'the tree still comes down in January');
ok(J(R, 'return Object.keys(getAv()).length') <= 40 && J(R, 'const a=getAv();return Object.keys(cleanAvatar(a).put).length===Object.keys(a.put).length'), 'the saved arrangement fits the rules and survives syncing');

/* downloads */
(async () => {
  const newest = Math.max(...fixture.sessions.map(s => s.ts));
  const run = async storage => {
    const D = open('2026-11-29T17:00:00-05:00', [], null, storage);
    await new Promise(r => setTimeout(r, 300));
    D.ctx.__c = JSON.stringify(fixture.sessions); D.ctx.__asked = [];
    await D.ev(`(async()=>{const cache=JSON.parse(__c);
      hcOpen=async()=>({transaction:()=>({objectStore:()=>({getAll:()=>{const r={result:cache};Promise.resolve().then(()=>r.onsuccess());return r},put(){}})})});
      loadFirestore=async()=>({recent:(since,cb)=>{__asked.push(since);cb({docs:cache.filter(s=>s.ts>since).map(s=>({id:s.id,data:()=>s,metadata:{}})),metadata:{fromCache:false}})},older:async()=>[],save:async()=>{}});
      S.sessions=[];pending.clear();await initDb()})()`);
    return { asked: D.ctx.__asked[0], day: D.ev("store.get('lmath.fullDay','')"), n: D.ev('S.sessions.length') };
  };
  const first = await run({ 'lmath.histFull': '1' });
  ok(first.asked === 0 && first.day === '2026-11-29', 'the first launch of the day asks for the whole history');
  const again = await run({ 'lmath.histFull': '1', 'lmath.fullDay': '"2026-11-29"' });
  ok(again.asked === newest - 14 * 864e5 && again.n === fixture.sessions.length, 'later launches ask for two weeks and still show everything');
  const fresh = await run({ 'lmath.fullDay': '"2026-11-29"' });
  ok(fresh.asked === 0, 'a computer without the full history always asks for all of it');
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
  process.exit(fail ? 1 : 0);
})();
