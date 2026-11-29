/* Owl Post: streak feathers, daily parcels. Made-up data, no network. */
const fs = require('fs'), path = require('path'), load = require('./load.js'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const real = fixture.sessions, profile = fixture.profile;
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const day = (d, mode) => ({ id: 'd' + d + (mode || ''), ts: Date.parse(d + 'T17:00:00-05:00'), mode: mode || 'guided', home: 'x', correct: 1, total: 1, secs: 1, stars: 10, items: [{ t: 'sub2', ok: 1, h: 0 }] });
const open = (date, list, av) => { const L = load(html, { now: Date.parse(date + 'T19:00:00-05:00'), storage: { 'lmath.avatar': JSON.stringify(av || profile.avatar), 'lmath.home': 'x' } }); L.ctx.__S = JSON.stringify(list.slice().sort((a, b) => b.ts - a.ts)); L.ev('S.sessions=JSON.parse(__S);S.home="x"'); return L };
const range = (a, b) => { const out = []; for (let t = Date.parse(a + 'T12:00:00Z'); t <= Date.parse(b + 'T12:00:00Z'); t += 864e5) out.push(new Date(t).toISOString().slice(0, 10)); return out };

let L = open('2026-12-20', range('2026-12-18', '2026-12-20').map(d => day(d)));
ok(L.ev('owlCard()') === '' && J(L, 'return owlWaiting()').length === 0, 'nothing from the owl before the day after Christmas');
ok(J(L, 'return stats().streak') === 3, 'streak counts as before until then');
/* Dec 23-25 practiced, then 26,27,28,29 practiced, 30 missed, 31, Jan 1 */
const list = [...range('2026-12-23', '2026-12-29'), '2026-12-31', '2027-01-01'].map(d => day(d));
L = open('2027-01-01', list);
let st = J(L, 'const s=stats(),o=owlStreak(schoolDays(),etNow().key);return[s.streak,s.best,o.feathers,o.used]');
ok(st[0] === 9 && st[2] === 0 && st[3].join() === '2026-12-30', 'one feather earned after 4 days covers the missed day: streak ' + st[0]);
ok(J(L, 'return owlWaiting().length') === 6, 'a parcel for each school day from Dec 26');
ok(L.ev('homeView()').includes('Open a parcel'), 'home shows the parcel');
st = J(open('2027-01-04', list), 'return[stats().streak,stats().best]');
ok(st[0] === 0 && st[1] === 9, 'two missed days with no feather end it; the best run is remembered ' + st);
st = J(open('2027-01-30', range('2026-12-26', '2027-01-20').map(d => day(d))), 'return owlStreak(schoolDays(),etNow().key)');
ok(st.streak === 0 && st.best === 26, 'a long break ends it even with feathers');
st = J(open('2027-01-20', range('2026-12-26', '2027-01-20').map(d => day(d))), 'return owlStreak(schoolDays(),etNow().key).feathers');
ok(st === 2, 'she can hold two feathers');
ok(J(open('2027-01-01', [day('2026-12-31', 'soc')]), 'return owlWaiting().length') === 0, 'sports alone brings no parcel');
/* opening */
const sevens = range('2026-12-26', '2027-01-09').map(d => day(d));
L = open('2027-01-09', sevens);
const stars = J(L, 'return stats().stars');
const got = J(L, 'const out=[];while(owlWaiting().length){owlOpen();out.push(S.owlShow)}return out');
ok(got.length === 15 && got.filter(k => k.startsWith('w:owlgold')).length === 2, 'parcels open one at a time; days 7 and 14 are golden: ' + got.filter(k => k.includes('gold')));
ok(new Set(got).size === 15, 'no repeats');
ok(J(L, 'return stats().stars') === stars, 'parcels give no stars');
ok(J(L, `const e=prizeEnv();return[...catalog().values()].filter(i=>i.owl&&itemOwned(i,e)).length`) === 15, 'exactly the opened things are owned');
ok(J(L, `S.room='nook';bringHere('w:owl:1');return placed().some(o=>o.key==='w:owl:1'&&o.room==='nook')`), 'she can put one on a shelf');
const secret = J(L, `S.view='closet';S.roomArea='top';S.more='top';return closetView()`);
ok(secret.includes('data-v="w:owl:13"') && !secret.includes('data-v="w:owl:14"') && !secret.includes('data-v="w:owlgold:3"'), 'unopened treasures stay hidden');
const names = J(L, 'return owlItems().map(i=>i.name)');
ok(names.length === 300 && new Set(names).size === 300, '288 treasures and 12 golden ones, all different');
const arts = J(L, 'return owlItems().filter(i=>!i.art||/undefined|NaN/.test(i.art)).length+(/undefined|NaN/.test(owlCard()+homeView())?1:0)');
ok(arts === 0, 'all drawings and the card build cleanly');
ok(J(L, 'return Object.keys(getAv()).length') <= 40, 'saved profile stays within the database rules');
/* her real history must keep every prize through the switch */
const R = open('2027-01-02', real);
ok(J(R, 'return[stats().streak,stats().best]')[1] >= 5, 'her best streak is never lowered');
console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
