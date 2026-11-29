/* Two computers with different unsent changes must agree and then stop writing, and prizes must stay won.
   Made-up data, no network. The stand-in database hands maps back with their keys in another order, as the real one may. */
const fs = require('fs'), path = require('path'), load = require('./load.js'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const NOW = Date.parse('2026-12-05T17:00:00-05:00');
const computer = () => load(html, { now: NOW, storage: { 'lmath.home': 'x', 'lmath.avatar': JSON.stringify(fixture.profile.avatar) } });

const A = computer(), B = computer();
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = l => l[Math.floor(rnd() * l.length)], some = l => l.filter(() => rnd() < .5);
const shuffled = v => Array.isArray(v) ? v.map(shuffled) : v && typeof v === 'object' ? Object.keys(v).sort(() => rnd() - .5).reduce((o, k) => (o[k] = shuffled(v[k]), o), {}) : v;
function changed(base) {
  const a = JSON.parse(JSON.stringify(base));
  if (rnd() < .7) a.head = pick(['none', 'gradcap', 'bow']);
  if (rnd() < .7) a.extra = some(['glasses', 'bdaysash', 'g_gift']);
  if (rnd() < .7) a.gifts = [...(a.gifts || []), ...some(['room:grad', 'owl:2027-01-04', 'xp:2026-12-02', 'xp:2026-12-03'])].sort(() => rnd() - .5);
  if (rnd() < .7) a.put = Object.assign({}, a.put, { ['r:pillows:heart~' + pick(['nook', 'grad'])]: pick(['nook', 'grad']) + '|' + pick([10, 40]) + '|200|' });
  if (rnd() < .5) a.look = Object.assign({}, a.look, { 'nook.wallcol': pick(['lilac', 'mint']) });
  if (rnd() < .5) a.trim = some(['lt_warm', 'tr_star']);
  return a;
}
let worst = 0; const bad = [];
for (let round = 0; round < 120; round++) {
  const base = fixture.profile.avatar, core = av => ({ avatar: av, topics: ['num'], splist: '', lists: [] });
  const setUp = (L, av, t) => { L.ctx.__c = JSON.stringify({ av, base: core(base), t }); L.ev("(()=>{const c=JSON.parse(__c);store.set('lmath.avatar',c.av);S.topics=['num'];S.splist='';store.set('lmath.lists',[]);store.set('lmath.cleanVer',2);store.set(PBASE,c.base);store.set('lmath.profileTs',c.t);store.set(PDIRTY,true);remoteSeen=true;globalThis.__out=null;db={saveProfile:p=>{__out=JSON.stringify(p);return{then:f=>{f();return{catch(){}}}}}}})()") };
  setUp(A, changed(base), NOW + 1000); setUp(B, changed(base), NOW + pick([500, 1000, 1500]));
  /* A writes first; then each computer in turn receives the shared copy until nobody writes */
  A.ev('pushProfile()'); let cloud = A.ev('__out'), writes = 1, quiet = 0, who = B;
  while (writes < 30 && quiet < 2) {
    who.ctx.__p = JSON.stringify(shuffled(JSON.parse(cloud)));
    who.ev('__out=null;reconcileProfile(cleanProfile(JSON.parse(__p)))');
    const out = who.ev('__out');
    if (out) { cloud = out; writes++; quiet = 0 } else quiet++;
    who = who === A ? B : A;
  }
  worst = Math.max(worst, writes);
  if (quiet < 2) { bad.push('round ' + round + ' never settles'); continue }
  const a = A.ev('JSON.stringify(pCore(profileData()))'), b = B.ev('JSON.stringify(pCore(profileData()))');
  /* compared with the test's own ordering, so it judges any version of the page the same way */
  const ordered = v => Array.isArray(v) ? v.map(ordered) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => (o[k] = ordered(v[k]), o), {}) : v;
  const norm = t => { const d = JSON.parse(t); for (const k of ['gifts', 'extra', 'trim']) if (d.avatar[k]) d.avatar[k].sort(); return JSON.stringify(ordered(d)) };
  if (norm(a) !== norm(b)) bad.push('round ' + round + ' ends different');
}
ok(!bad.length, 'two computers settle on the same settings in 120 mixed cases' + (bad.length ? ': ' + bad.slice(0, 3).join('; ') : ''));
ok(worst <= 3, 'they settle in few writes (most: ' + worst + ')');
/* the same settings in another key order count as the same */
ok(J(A, "return[pSame({a:1,b:{c:[1,2],d:3}},{b:{d:3,c:[1,2]},a:1}),pSame({a:[1,2]},{a:[2,1]})]").join() === 'true,false', 'key order does not matter; list order still does');

/* prizes won by mastery stay won after later wrong answers */
const R = computer();
R.ev(`(()=>{let n=0;const mk=(day,mode,items)=>({id:'k'+(++n),ts:Date.parse(day+'T15:00:00-05:00')+n,mode,total:items.length,correct:items.filter(i=>i.ok).length,stars:20,home:'x',items});
  const states=STATES.slice(0,40).map(s=>'g:'+s.ab),fl=FLQ.map(q=>'f:'+q.id),words=Array.from({length:12},(_,i)=>'word'+String.fromCharCode(97+i));
  const both=(keys,mode)=>{const out=[];for(let i=0;i<keys.length;i+=20){const part=keys.slice(i,i+20).map(k=>({k,g:'gcap',ok:1,h:0}));out.push(mk('2026-11-01',mode,part),mk('2026-11-02',mode,part))}return out};
  const spell=day=>mk(day,'spell',words.map(w=>({w,g:'test',ok:1,h:0})));
  globalThis.__good=[...both(states,'geo'),...both(fl,'geo'),spell('2026-11-01'),spell('2026-11-02')];
  globalThis.__miss=[mk('2026-11-20','geo',[...states.slice(0,10),...fl.slice(0,10)].map(k=>({k,g:'gcap',ok:0,h:0}))),mk('2026-11-20','spell',words.map(w=>({w,g:'test',ok:0,h:0})))];
  S.sessions=__good.slice()})()`);

const list = () => J(R, `return Object.keys(REQ).filter(k=>REQ[k][1]())`);
const before = list();
R.ev('S.sessions=__miss.concat(__good)');
const after = list();
ok(before.includes('geo10') && before.includes('sp10') && before.includes('fl5'), 'mastery prizes are won: ' + before.join(', '));
ok(before.every(k => after.includes(k)), 'nothing locks again after later mistakes');
ok(J(R, 'return geoInfo().st.length') === 40 && J(R, 'return spMastered()') === 12, 'everything ever mastered still counts');
console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
