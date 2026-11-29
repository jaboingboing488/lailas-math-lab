/* Two computers: what one saves must arrive intact on the other, through the page's own receiving path.
   Made-up data, no network. (A test that skips cleanProfile does not count.) */
const fs = require('fs'), path = require('path'), load = require('./load.js'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const computer = storage => {
  const L = load(html, { now: Date.parse('2026-11-29T18:00:00-05:00'), storage: Object.assign({ 'lmath.home': 'x', 'lmath.avatar': JSON.stringify(fixture.profile.avatar) }, storage) });
  L.ctx.__S = JSON.stringify(fixture.sessions); L.ev('S.sessions=JSON.parse(__S);S.home="x"'); return L;
};
/* exactly what the page does with a profile that arrives from the database (through JSON, as Firestore would) */
const receive = (L, avatar, updated) => { L.ctx.__p = JSON.stringify({ avatar, topics: ['num'], splist: '', lists: [], updated: updated || Date.parse('2026-11-29T18:00:00-05:00') }); return J(L, 'reconcileProfile(cleanProfile(JSON.parse(__p)));return getAv()') };
const places = L => J(L, "return Object.fromEntries(['bed','nook'].map(r=>[r,roomItems(r).map(o=>[o.id,o.x,o.y,o.on].join()).sort()]))");

const A = computer();
J(A, "S.room='bed';S.view='closet';S.arrange=true;const box={querySelector:()=>null};dragStart(box,{x:20,y:200},{x:0,y:0});dragMove({x:60,y:262},{x:99,y:99});dragEnd();S.room='nook';bringHere('r:pillows:heart');bringHere('f:bed');setStyle('wallcol','lilac');toggleLights();return 1");
const sent = J(A, 'return getAv()');
ok(Object.keys(sent.put).length >= 5 && Object.keys(sent.put).some(k => k.includes('~nook')), 'computer A moves the dresser and adds copies to the nook');
const B = computer(), got = receive(B, sent);
ok(JSON.stringify(got.put) === JSON.stringify(sent.put), 'every saved place arrives unchanged');
ok(JSON.stringify(got.look) === JSON.stringify(sent.look), 'room colours and lights arrive unchanged');
ok(JSON.stringify(places(B)) === JSON.stringify(places(A)), 'both computers show the same rooms');
/* long lists */
const many = { gifts: ['bday2027', 'room:grad', ...Array.from({ length: 400 }, (_, i) => 'owl:' + new Date(Date.UTC(2026, 11, 26) + i * 864e5).toISOString().slice(0, 10))], put: Object.fromEntries(Array.from({ length: 300 }, (_, i) => ['r:dtop:cup~nook_' + i, 'nook|' + i + '|200|'])), trim: ['lt_warm', 'tr_star'] };
const big = receive(computer(), Object.assign({}, fixture.profile.avatar, many));
ok(big.gifts.length === 402 && Object.keys(big.put).length === 300 && big.trim.length === 2, '402 opened things and 300 places all arrive');
/* junk is still refused */
const mark = '"><img src=x onerror=1>';
const bad = receive(computer(), Object.assign({}, fixture.profile.avatar, { put: { ['f:bed~' + mark]: 'bed|1|1|', 'f:desk': 'bed|1|1|' + mark, 'f:dresser': mark, 'me': 'bed|10|290|' }, look: { 'bed.wallcol': '#' + mark, [mark]: 'a' }, gifts: [mark, 'room:grad'], trim: [mark] }));
ok(JSON.stringify(bad).indexOf('<') < 0 && Object.keys(bad.put).join() === 'me' && bad.gifts.join() === 'room:grad' && !bad.trim.length, 'markup and malformed entries are dropped');
/* a computer damaged by the old filter heals on first contact */
const damaged = Object.assign({}, sent, { put: Object.fromEntries(Object.keys(sent.put).filter(k => !k.includes('~')).map(k => [k, ''])) });
const ts = Date.parse('2026-11-29T10:00:00-05:00');
const C = computer({ 'lmath.avatar': JSON.stringify(damaged), 'lmath.profileTs': String(ts), 'lmath.profileBase': JSON.stringify({ avatar: damaged, topics: ['num'], splist: '', lists: [] }) });
ok(JSON.stringify(receive(C, sent, ts).put) === JSON.stringify(sent.put), 'a damaged computer with nothing unsent takes the good copy back');
const D = computer({ 'lmath.avatar': JSON.stringify(Object.assign({}, damaged, { head: 'gradcap' })), 'lmath.profileTs': String(ts + 5000), 'lmath.profileDirty': 'true', 'lmath.profileBase': JSON.stringify({ avatar: damaged, topics: ['num'], splist: '', lists: [] }) });
const healed = receive(D, sent, ts);
ok(JSON.stringify(healed.put) === JSON.stringify(sent.put) && healed.head === 'gradcap', 'with an unsent change, both the change and the good places survive');
/* two computers add the same thing to different rooms while apart */
const base = fixture.profile.avatar;
const E = computer(), F = computer();
F.ev("S.sessions.unshift({id:'z',ts:Date.now(),mode:'guided',stars:400,total:1,correct:1,items:[{t:'sub2',ok:1}]})");
const e = J(E, "S.room='nook';bringHere('r:pillows:heart');return getAv()"), f = J(F, "S.room='grad';bringHere('r:pillows:heart');return getAv()");
E.ctx.__a = JSON.stringify([base, e, f]);
const merged = J(E, 'const[b,l,r]=JSON.parse(__a);return m3(b,l,r)');
ok(Object.values(merged.put).filter(v => v).map(v => v.split('|')[0]).sort().join() === 'grad,nook', 'both copies survive the merge');
console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
