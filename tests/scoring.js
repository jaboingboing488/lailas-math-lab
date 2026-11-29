/* Star formulas and daily limits. Made-up data, no network. */
const fs = require('fs'), path = require('path'), load = require('./load.js'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const open = (when, list, av) => { const L = load(html, { now: Date.parse(when), storage: { 'lmath.avatar': JSON.stringify(av || fixture.profile.avatar), 'lmath.home': 'x' } }); L.ctx.__S = JSON.stringify((list || []).slice().sort((a, b) => b.ts - a.ts)); L.ev('S.sessions=JSON.parse(__S);S.home="x"'); return L };
/* play one session through the same save step the app uses */
const play = (L, mode, stars, es) => J(L, `const s={ts:Date.now(),mode:'${mode}',home:'x',correct:1,total:1,secs:1,stars:${stars},items:[{t:'${es ? 'es' : 'sub2'}',w:'sol',ok:1,h:0}]};saveSession(s);return[s.stars,capNotes()]`);
const A = open('2026-12-02T17:00:00-05:00');
ok(J(A, "return[starsFor('math',10),starsFor('spell',10),starsFor('exam',20),starsFor('spelltest',10),starsFor('es',10),starsFor('estest',10)]").join() === '24,24,66,36,36,50', 'math and spelling n*2+4, tests n*3+6, Spanish n*3+6 and n*4+10');
ok(J(A, "return[starsFor('math',7.5),starsFor('exam',7.5),starsFor('es',0.5)]").join() === '19,29,8', 'half credit is not rounded up before multiplying');
ok(J(A, "const clean=Array.from({length:10},()=>({ok:1,h:0}));return[geoAward(clean).total,geoAward(clean.map((x,i)=>i<2?{ok:0,h:0}:x)).total]").join() === '18,11', 'geography n+3, plus 5 for a perfect game');
let got = [];
for (let i = 0; i < 5; i++) got.push(play(A, 'guided', 24)[0]);
ok(got.join() === '24,24,24,24,4', 'math stops at 100 a day: ' + got);
let last = play(A, 'guided', 24);
ok(last[0] === 0 && last[1][0].includes('math star limit (100)'), 'she is told why: ' + last[1][0]);
ok(J(A, "return[starTag('sk:sub2').includes('limit'),starTag('sp:test').includes('limit')]").join() === 'true,false', 'the math games show the limit, spelling does not');
ok([40, 40, 40].map(n => play(A, 'spell', n)[0]).join() === '40,40,20', 'spelling 100');
last = [60, 60, 60].map(n => play(A, 'spell', n, true)[0]);
ok(last.join() === '50,0,0', 'the 250 daily total caps Spanish after math and spelling: ' + last);
ok(play(A, 'geo', 18)[0] === 0 && J(A, 'return dayStars(Date.now()).all') === 250, 'nothing past 250 in a day');
const B = open('2026-12-02T17:00:00-05:00');
ok([60, 60, 60].map(n => play(B, 'spell', n, true)[0]).join() === '60,60,30', 'Spanish 150');
ok([40, 40].map(n => play(B, 'geo', n)[0]).join() === '40,30', 'geography 70');
ok([play(B, 'nfl', 50)[0], play(B, 'soc', 50)[0]].join() === '30,0', '220 already earned: sports get only the 30 left of the day');
const C = open('2026-12-02T17:00:00-05:00');
ok([play(C, 'nfl', 50)[0], play(C, 'soc', 50)[0]].join() === '50,20', 'sports 70 together');
const D = open('2026-11-28T17:00:00-05:00');
ok([1, 2, 3, 4, 5, 6].reduce(n => n + play(D, 'guided', 90)[0], 0) === 540, 'no limits before November 29');
/* Eastern days */
const late = { id: 'l', ts: Date.parse('2026-12-02T23:50:00-05:00'), mode: 'guided', home: 'x', correct: 1, total: 1, secs: 1, stars: 100, items: [{ t: 'sub2', ok: 1 }] };
ok(play(open('2026-12-03T00:10:00-05:00', [late]), 'guided', 24)[0] === 24, 'a new Eastern day starts fresh');
/* history is never re-priced */
const E = open('2026-12-02T17:00:00-05:00', fixture.sessions);
ok(J(E, 'return S.sessions.reduce((n,s)=>n+s.stars,0)') === fixture.sessions.reduce((n, s) => n + s.stars, 0), 'earlier stars are untouched');
ok(J(E, "S.view='home';return homeView().includes('of 250 stars earned today')"), 'home shows today’s total');
console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
