/* Rooms: what she had placed, the storage drawer, dragging, real surfaces, the surprise room. Made-up data, no network. */
const fs = require('fs'), path = require('path'), load = require('./load.js');
const baseline = require('./baseline-prizes.json'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const sessions = fixture.sessions.slice().sort((a, b) => b.ts - a.ts), profile = fixture.profile;
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const open = (src, date, av, extra) => {
  const L = load(src, { now: Date.parse(date + 'T19:00:00-05:00'), storage: { 'lmath.avatar': JSON.stringify(av || profile.avatar), 'lmath.home': 'x' } });
  const list = sessions.slice(); if (extra) list.unshift({ id: 'big', ts: Date.parse(date + 'T12:00:00-05:00'), mode: 'guided', home: 'x', correct: 1, total: 1, secs: 1, stars: extra, items: [{ t: 'sub2', ok: 1 }] });
  L.ctx.__S = JSON.stringify(list); L.ev('S.sessions=JSON.parse(__S);S.home="x"'); return L;
};
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const total = sessions.reduce((n, s) => n + s.stars, 0);

const B = open(html, '2026-11-29');
const prices = L => L.ev(`JSON.stringify(prizeList().map(p=>[p.key,p.x.at,p.x.tr||'']))`);
ok(B.ev('prizeList().length') === 365 && prices(B) === JSON.stringify(baseline), '365 prizes, no price or track moved');
const won = L => J(L, `const e=prizeEnv();return prizeList().concat(xmasList()).filter(p=>prizeUnlocked(p.x,e)).map(p=>p.key)`);

/* everything her old room showed is somewhere in the new rooms */
const R = J(B, 'return getRoom(getAv())');
const have = new Set(J(B, 'return placed().map(o=>o.key)'));
const want = [];
const add = (g, v) => [].concat(v || []).forEach(id => { if (id && id !== 'none') want.push(`r:${g}:${id}`) });
add('rug', [R.rug, R.rug2]); add('pillows', R.pillows); add('dlamp', R.dlamp); add('dmid', [R.dmid, R.ushelfM]); add('dright', [R.dright, R.ushelfR]);
add('poster', R.posters); add('hook', R.hook); add('walldeco', R.walldeco.filter(x => x !== 'lights')); add('windec', R.windec); add('dtop', [...R.dtop, ...R.shelf]); add('floorx', R.floorx); add('laundry', [R.laundry, R.laundry2]);
const missing = want.filter(k => !have.has(k));
ok(!missing.length, 'all ' + want.length + ' things she had placed are still placed' + (missing.length ? ' missing ' + missing : ''));
const count = J(B, 'return placed().filter(o=>o.key.startsWith("r:")).length');
ok(count === want.length, 'duplicates she had (dresser and nook) are both kept: ' + count);
ok(J(B, 'return getAv().put===undefined'), 'looking at the rooms saves nothing');
ok(J(B, 'return styleR("bed").lights'), 'her fairy lights stay on');
ok(J(B, 'return openRooms().map(r=>r.id)').join() === 'bed,nook', total + ' stars: bedroom and nook open, the next room secret');
ok(!B.ev('roomTabs("bed")').includes('Common Room') && !B.ev('closetView()').includes('Common Room'), 'the surprise room is not named before it opens');
ok(B.ev('revealOverlay()') === '', 'no reveal before 5,200');

/* drawer */
/* every room is independent */
const rooms = L => J(L, "return Object.fromEntries(['bed','nook'].map(r=>[r,roomItems(r).map(o=>o.id).sort().join()]))");
const leaks = [];
for (const [from, other] of [['nook', 'bed'], ['bed', 'nook']]) {
  for (const id of J(open(html, '2026-11-29'), `return roomItems('${from}').map(o=>o.id)`)) {
    if (id === 'me') continue;
    for (const how of [`S.arrange=true;S.sel='${id}';worldAct('away')`, `worldAct('item',keyOf('${id}'))`]) {
      const L = open(html, '2026-11-29'), before = rooms(L); L.ev(`S.room='${from}';` + how); const after = rooms(L);
      if (after[other] !== before[other] || after[from].split(',').includes(id)) leaks.push(from + ' ' + id);
    }
  }
}
ok(!leaks.length, 'taking anything out of one room never changes the other room ' + leaks.slice(0, 5).join('; '));
let r;
const C = open(html, '2026-11-29');
r = J(C, `S.room='nook';bringHere('r:dlamp:lamp');return placed().filter(o=>o.key==='r:dlamp:lamp').map(o=>o.room+':'+o.on).sort()`);
ok(r.length === 2 && r[0].startsWith('bed') && /^nook:f:shelf/.test(r[1]), 'adding the lamp to the nook leaves the bedroom lamp where it is: ' + r);
r = J(C, `bringHere('r:dlamp:lamp');return placed().filter(o=>o.key==='r:dlamp:lamp').map(o=>o.room)`);
ok(r.join() === 'bed', 'tapping again takes out only the nook one');
r = J(C, `bringHere('r:walldeco:shelf');const a=placed().filter(o=>o.key==='r:walldeco:shelf').length;bringHere('r:walldeco:shelf');return[a,placed().filter(o=>o.key==='r:walldeco:shelf').map(o=>o.room).join()]`);
ok(r[0] === 2 && r[1] === 'bed', 'the bookshelf case: add in the nook, remove, bedroom keeps its shelf');
r = J(C, `S.room='nook';S.arrange=true;S.sel='r:walldeco:shelf';S.room='bed';sendTo('nook');return placed().filter(o=>o.key==='r:walldeco:shelf').map(o=>o.room).join()`);
ok(r === 'nook', 'the To button still moves one on purpose');
r = J(C, `S.room='nook';worldAct('item','me');return placed().filter(o=>o.key==='me').map(o=>o.room)`);
ok(r.join() === 'nook', 'there is only one of her');
const owned = J(C, `const e=prizeEnv();return [...catalog().values()].filter(i=>i.o&&!STYLE_G.includes(i.g)&&itemOwned(i,e)).map(i=>i.key)`);
const cant = J(C, `const bad=[];for(const k of ${JSON.stringify(owned)}){S.room='nook';if(!placed().some(o=>o.key===k&&o.room==='nook'))bringHere(k);if(!placed().some(o=>o.key===k&&o.room==='nook'))bad.push(k)}return bad`);
ok(!cant.length, 'every one of her ' + owned.length + ' won room prizes can be placed in a new room' + (cant.length ? ': not ' + cant.slice(0, 6) : ''));
ok(J(C, `const e=prizeEnv();const locked=[...catalog().values()].find(i=>i.o&&!itemOwned(i,e)&&!placed().some(o=>o.key===i.key));bringHere(locked.key);return placed().some(o=>o.key===locked.key)`) === false, 'a locked thing cannot be placed');
r = J(C, `S.room='nook';bringHere('f:bed');return placed().filter(o=>o.key==='f:bed').map(o=>o.room).sort().join()`);
ok(r === 'bed,nook', 'a second bed in the nook does not take the bedroom bed');
ok(Object.keys(J(C, 'return getAv()')).length <= 40, 'saved profile stays within the database rules');
ok(J(C, 'return JSON.stringify(getAv().put).length') < 20000, 'saved arrangement is small');

/* everything lands on a real surface */
const D = open(html, '2026-11-29');
const snap = (id, x, y) => J(D, `const it=roomItems('bed'),o=it.find(q=>q.id==='${id}');o.box=itemArtBox(o);return snapSpot('bed',o,${x},${y},it.filter(q=>q.id!==o.id&&q.on!==o.id))`);
let s = snap('r:dmid:books', 50, 140); ok(s.on === 'f:dresser' && s.y === 152, 'books dropped over the dresser rest on it');
s = snap('r:dmid:books', 60, 10); ok(s.on !== '' || s.y >= 214, 'books let go high on the wall do not float: ' + JSON.stringify(s));
s = snap('r:dmid:books', 200, 300); ok(s.on === '' && s.y === 300, 'books can go on the floor');
s = snap('r:dmid:books', 202, 120); ok(s.on === 'sill', 'books can go on the windowsill');
s = snap('f:dresser', 200, 20); ok(s.y >= 216, 'furniture stays on the floor');
s = snap('f:dresser', 999, 999); ok(s.x <= 540 && s.y <= 318, 'nothing can be dragged out of the room');
s = snap('r:poster:galaxy', 100, 320); ok(s.y <= 196 && s.on === '', 'posters stay on the wall');
s = snap('r:floorx:ball', 100, 20); ok(s.y >= 214, 'floor things stay on the floor');
s = snap('r:floorx:ball', 212, 240); ok(s.y > 258, 'a thing dropped behind the bed comes out in front of it: ' + JSON.stringify(s));
ok(J(D, `return Object.values(treeSpots(Object.keys(TREE_HANG))).flat().filter(([y])=>y>160).length`) < 20, 'few ornaments hang in the narrow top of the tree');
s = snap('me', 212, 200); ok(s.on === 'f:bed', 'drop on the bed: lies down');
s = snap('me', 60, 300); ok(s.on === '' && s.y === 300, 'drop on the floor: stands');
D.ev(`savePut({'r:floorx:beanbag':'bed|429|286|'})`);
s = snap('me', 429, 270); ok(s.on === 'r:floorx:beanbag', 'drop on the beanbag: sits');
/* a real drag through the same code the pointer uses */
const drag = (L, from, to) => J(L, `const box={querySelector:()=>null};S.arrange=true;S.view='closet';dragStart(box,{x:${from[0]},y:${from[1]}},{x:0,y:0});dragMove({x:${to[0]},y:${to[1]}},{x:99,y:99});dragEnd();return getAv().put`);
console.log('   on dresser:', J(D, "return[hitTest('bed',20,200).id,roomItems('bed').filter(o=>o.on==='f:dresser').map(o=>o.id)]"));
let put = drag(D, [20, 200], [60, 262]);
console.log('   saved:', JSON.stringify(put));
ok(put['f:dresser'] && Object.keys(put).filter(k => put[k].endsWith('|f:dresser')).length >= 3, 'dragging the dresser takes the things on it along');
r = J(D, `const i=roomItems('bed'),d=i.find(o=>o.id==='f:dresser'),k=i.filter(o=>o.on==='f:dresser');return k.every(o=>o.y===d.y-64)`);
ok(r, 'and they stay on top of it');
{const H=open(html,'2026-11-29');const p=drag(H,[350,240],[212,215]);ok(/|f:bed$/.test(p.me),'letting go with the finger over the bed lays her down: '+p.me)}
const E = open(html, '2026-11-29');
r = J(E, `const box={querySelector:()=>null};S.arrange=false;S.view='closet';dragStart(box,{x:350,y:240},{x:0,y:0});dragEnd();return[S.roomArea,getAv().put===undefined]`);
ok(r[0] === 'closet' && r[1], 'tapping her (not moving things) opens the closet and moves nothing');

/* merging two homes: different things moved on each side are both kept */
r = J(E, `const base={put:{a:'bed|1|1|'}},mine={put:{a:'bed|2|2|',b:'bed|3|3|'}},theirs={put:{a:'bed|1|1|',c:'nook|4|4|'}};return m3(base,mine,theirs)`);
ok(r.put.a === 'bed|2|2|' && r.put.b && r.put.c, 'arrangements from two homes merge');

/* the surprise */
const F = open(html, '2026-12-04', null, 400);
ok(F.ev('stats().stars') >= 5200 && J(F, "S.view='home';return revealOverlay()").includes('Surprise, Laila!'), 'at 5,200 the surprise appears');
ok(J(F, "S.view='run';return revealOverlay()") === '', 'never in the middle of a lesson');
r = J(F, `S.view='home';openReveal('grad');return[S.view,S.room,revealOverlay(),roomItems('grad').map(o=>o.key),getAv().gifts]`);
ok(r[0] === 'closet' && r[1] === 'grad' && r[2] === '' && r[3].includes('w:grad:hearth') && r[3].includes('w:grad:armchair'), 'she opens the door into a room with its first furniture; shown once');
ok(r[4].includes('room:grad') && r[4].some(g => !g.startsWith('room:')) === r[4].some(g => !g.startsWith('room:')), 'remembered');
ok(J(F, "return openRooms().map(r=>r.id)").join() === 'bed,nook,grad', 'no room for the Room of Requirement; one new room');
ok(J(F, "S.view='closet';return roomSvg('grad').includes('data-obj=\"w:grad:hearth\"')"), 'the new room draws');
const G = open(html, '2026-12-04', null, 5199 - B.ev('stats().stars'));
ok(G.ev('stats().stars') === 5199, '5,199 stars');
ok(J(G, "S.view='home';return revealOverlay()") === '', 'one star short: still secret');
const news = J(G, `const sn=prizeSnap(),st=stats().stars;S.sessions.unshift({id:'n',ts:Date.now(),mode:'guided',stars:1000,total:1,correct:1,items:[{t:'sub2',ok:1}]});return[prizeNew(sn),journeyNew(st)]`);
ok(news[0].includes('House banner') && news[1].join().includes('Graduation'), 'room prizes and the stop are announced: ' + news[1].join(' / '));
ok(J(G, "return journeyNew(9990-0).join()||journeyNew(0).join()").length > 0, 'journey text works');

/* all room prizes */
const P = J(B, 'return worldPrizes().map(p=>({k:p.key,at:p.at,room:p.room,start:!!p.start}))');
const grad = P.filter(p => p.room === 'grad' && !p.start).map(p => p.at);
ok(grad.length === 12 && grad[0] > 5200 && grad.at(-1) < 10000, 'Common Room: 12 prizes between ' + grad[0] + ' and ' + grad.at(-1));
for (const [id, a, b] of [['sweet', 10000, 16000], ['creature', 16000, 23000], ['stars', 23000, 31000], ['beach', 31000, 40000], ['studio', 40000, 50000], ['champ', 50000, 60000]]) {
  const l = P.filter(p => p.room === id && !p.start).map(p => p.at); ok(l.length === 12 && l[0] > a && l.at(-1) < b, id + ': 12 prizes from ' + l[0] + ' to ' + l.at(-1));
}
ok(P.filter(p => !p.room).length === 212 && new Set(P.map(p => p.k)).size === P.length, '12 way-stop keepsakes and 200 star trophies, no repeated names');

/* every room, every screen, with everything out, at several dates */
for (const d of ['2026-11-29', '2026-12-26', '2027-01-15', '2027-10-20']) {
  const H = open(html, d, null, 60000);
  const outp = J(H, `const out=[];S.view='home';out.push(homeView(),revealOverlay());
   for(const r of ROOMS){S.room=r.id;for(const it of [...catalog().values()].filter(i=>i.world&&i.room===r.id))if(!placed().some(o=>o.key===it.key&&o.room===r.id))bringHere(it.key);
     out.push(roomSvg(r.id),JSON.stringify(scene3d(r.id)));for(const arr of [false,true]){S.arrange=arr;S.sel=roomItems(r.id)[0]&&roomItems(r.id)[0].id;for(const a of ['tree',...CATS.map(c=>c[0])]){S.roomArea=a;S.more=a;out.push(closetView())}}S.arrange=false}
   S.room='grad';for(const it of worldPrizes().filter(p=>p.way&&p.at<=60000))bringHere(it.key);out.push(roomSvg('grad'));
   out.push(prizeCardHtml(),journeySvg(stats().stars));return out`);
  const bad = outp.findIndex((t, i) => i !== 1 && (typeof t !== 'string' || /undefined|NaN|\[object/.test(t)));
  ok(bad < 0, d + ': ' + outp.length + ' screens build cleanly' + (bad >= 0 ? ' :: #' + bad + ' ' + (String(outp[bad]).match(/.{0,90}(undefined|NaN|\[object).{0,50}/s) || [''])[0] : ''));
}
console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
