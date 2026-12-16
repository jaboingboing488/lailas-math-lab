/* Levels, refreshers, football positions, picture words, test-first screens. Made-up data, no network. */
const fs = require('fs'), path = require('path'), load = require('./load.js');
const fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const DAY = 86400000, NOW = Date.parse('2027-02-10T18:00:00-05:00');
const open = (list, now) => {
  const L = load(html, { now: now || NOW, storage: { 'lmath.avatar': JSON.stringify(fixture.profile.avatar), 'lmath.home': "Dad's home" } });
  L.ctx.__S = JSON.stringify((list || []).slice().sort((a, b) => b.ts - a.ts)); L.ev("S.sessions=JSON.parse(__S);S.home=\"Dad's home\""); return L;
};
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const view = (L, v) => L.ev(`S.view='${v}';buildView()`);
let n = 0;
const mk = (mode, ago, items, extra) => Object.assign({ id: 's' + (++n), ts: NOW - ago * DAY, mode, home: 'x', correct: items.filter(i => i.ok).length, total: items.length, secs: 1, stars: 0, items }, extra || {});

/* 1. a fresh start: everything at Level 2 is locked and out of the mix */
let L = open([]);
ok(J(L, 'return[spOpen(),esOpen(),fbOpen(),mathOpen()]').join() === 'false,false,false,false', 'Level 2 is locked at the start');
ok(!J(L, "return spLists().some(l=>l.id==='g4silent')"), 'locked spelling lists are not in the lists');
ok(!J(L, "return activeTypes().some(t=>t.startsWith('g4'))"), 'locked math skills are not in the mix');
ok(!J(L, 'return rulePool().some(r=>RULES2.includes(r))'), 'locked football rules are not in the pool');
for (const v of ['spell', 'es', 'fb', 'math']) ok(/Locked/.test(view(L, v)), v + ': the Level 2 card says Locked');

/* 2. content is well formed */
ok(J(L, 'return GRADE4.every(l=>l.words.length===10&&l.words.every(w=>SENT[w]&&new RegExp("\\\\b"+w+"\\\\b","i").test(SENT[w])))'), 'every Grade 4 word has a sentence that contains it');
ok(J(L, 'const all=GRADE4.flatMap(l=>l.words).concat(UNIT3.flatMap(l=>l.words),HP_LISTS.flatMap(l=>l.words));return new Set(all).size===all.length'), 'no Grade 4 word repeats an earlier word');
ok(J(L, 'return ES_L2.length===6&&ES_L2.every(l=>l.words.every(w=>w.es&&w.en&&w.e))&&!ES_L2.some(l=>l.words.some(w=>ES_ALL.some(x=>x.es===w.es)))'), 'Spanish Level 2 words have pictures and are new');
ok(J(L, 'return RULES2.length===12&&RULES2.every(r=>r.opts.includes(r.a)&&new Set(r.opts).size===r.opts.length)&&RULES2.every(r=>!RULES.some(x=>x.id===r.id))'), 'Pro Rules are well formed and new');

/* 3. spelling opens at 60% of the school words passed on the Practice Test, and never closes */
const ws = J(L, 'return LV_UNIT3()'), need = Math.ceil(ws.length * .6);
const passSp = (k) => mk('spell', 3, ws.slice(0, k).map(w => ({ t: 'sp', g: 'test', w, ok: 1, h: 0 })));
L = open([passSp(need - 1)]);
ok(!J(L, 'return spOpen()'), 'one word short: spelling Level 2 stays locked');
L = open([passSp(need)]);
ok(J(L, 'return spOpen()') && J(L, "return spLists().some(l=>l.id==='g4silent')") && J(L, "return allWords().includes('knuckle')"), 'at 60% the Grade 4 spelling lists open');
L = open([passSp(need), mk('spell', 1, ws.slice(0, need).map(w => ({ t: 'sp', g: 'test', w, ok: 0, h: 0 })))]);
ok(J(L, 'return spOpen()'), 'later misses never lock it again');
L = open([passSp(need)]); L.ev('spOpen()'); L.ev('S.sessions=[]');
ok(J(L, 'return spOpen()'), 'once open it stays open even if the history is gone');
ok(/Grade 4|Level 2: Silent letters/.test(view(L, 'spell')) && /Open/.test(view(L, 'spell')), 'the spelling screen shows the open Level 2');

/* 4. Spanish */
L = open([]);
const es1 = J(L, 'return ES_L1.map(w=>w.es)'), m = Math.ceil(es1.length * .6);
L = open([mk('spell', 2, es1.slice(0, m).map(w => ({ t: 'es', g: 'quiz', w, ok: 1, h: 0 })))]);
ok(J(L, 'return esOpen()'), 'Spanish Level 2 opens at 60% of the words passed on the Examen');
view(L, 'es');
ok(J(L, "return ES_LISTS.some(l=>l.id==='ropa')&&ES_ALL.some(w=>w.es==='camisa')&&ES_BY['camisa']"), 'Spanish Level 2 lists join the lists');
ok(J(L, "const w=ES_BY['camisa'];const o=esOpts(w);return o.length===4&&o.some(x=>x.es==='camisa')&&new Set(o.map(x=>x.es)).size===4"), 'a Level 2 word makes a good set of choices');
ok(/Nivel 2: La ropa/.test(view(L, 'es')), 'the Level 2 lists show on the Spanish screen');

/* 5. football */
L = open([]);
const rules = J(L, 'return RULES.map(r=>r.id)'), rk = Math.ceil(rules.length * .6);
const fbs = (k) => [mk('nfl', 2, rules.slice(0, k).flatMap(id => [{ k: 'r:' + id, c: 'rules', ok: 1, h: 0 }, { k: 'r:' + id, c: 'rules', ok: 1, h: 0 }]), { stars: 0 })];
ok(!open(fbs(rk - 1)).ev('fbOpen()'), 'one rule short: Pro Rules stay locked');
L = open(fbs(rk));
ok(L.ev('fbOpen()') && J(L, 'return rulePool().length===RULES.length+RULES2.length'), 'Pro Rules open after 60% of the Rookie Rules');

/* 6. math: five clean answers on 60% of the Grade 3 skills opens the Grade 4 skills */
L = open([]);
const g3 = J(L, 'return TYPE_KEYS.filter(k=>!G4[k])'), mk3 = Math.ceil(g3.length * .6);
const mathS = (k, hint) => [mk('smart', 2, g3.slice(0, k).flatMap(t => [1, 2, 3, 4, 5].map(() => ({ t, k: t, ok: 1, h: hint ? 1 : 0 }))))];
ok(!open(mathS(mk3 - 1)).ev('mathOpen()'), 'one skill short: Grade 4 math stays locked');
ok(!open(mathS(mk3, true)).ev('mathOpen()'), 'answers with hints do not open Grade 4 math');
L = open(mathS(mk3));
ok(L.ev('mathOpen()') && J(L, "return activeTypes().includes('g4round')"), 'Grade 4 math opens and joins the mix');
ok(/Level 2: Grade 4 skills/.test(view(L, 'math')), 'the Grade 4 skills show on the Math screen');
const bad = J(L, `const out=[];for(const t of G4TYPES){for(const f of ['mc','type']){for(let i=0;i<150;i++){const q=makeQ(t,f,1);
  const s=steps(q),h=hintSteps(q);
  if(q.choices.length!==4||new Set(q.choices).size!==4||!q.choices.includes(q.ans)||s.length<3||h.length<2||/NaN|undefined|Infinity/.test(q.text+q.ans+q.choices.join()+s.join())||!Number.isInteger(q.ans)||q.ans<0){out.push(t+': '+JSON.stringify(q).slice(0,200));break}}}}return out`);
ok(!bad.length, 'the five Grade 4 skills make good questions' + (bad.length ? ' ' + bad[0] : ''));
ok(J(L, `const q=makeQ('g4rem','type',1);return classify(q,String(q.ans+1))==='slip'&&classify(q,'abc')==='other'`), 'a wrong Grade 4 answer is classified');
ok(J(L, `start('guided','g4area');const q=run.qs[0];guidedSubmit(String(q.ans));return run.st[0].ok===true`), 'a Grade 4 skill can be practiced and answered');

/* 7. refreshers: mastered things come back after 2 weeks, 1 month, 3 months; a miss puts them on the short schedule */
const sp = (ago, ok, w) => mk('spell', ago, [{ t: 'sp', g: 'cards', w: w || 'alarm', ok: ok ? 1 : 0, h: 0 }]);
const due = (list, w) => J(open(list), `const r=revAll().sp.due.find(x=>x.k==='${w || 'alarm'}');return r?[1,r.fresh?1:0]:[0,0]`).join('');
ok(due([sp(15, 1), sp(16, 1)]) === '11', 'two clean answers come back after 14 days');
ok(due([sp(10, 1), sp(11, 1)]) === '00', 'not yet at 10 days');
ok(due([sp(20, 1), sp(34, 1), sp(35, 1)]) === '00', 'after three clean answers it waits 30 days');
ok(due([sp(31, 1), sp(45, 1), sp(46, 1)]) === '11', 'three clean answers come back after 30 days');
ok(due([sp(80, 1), sp(120, 1), sp(121, 1), sp(122, 1)]) === '00', 'four clean answers wait 90 days');
ok(due([sp(91, 1), sp(120, 1), sp(121, 1), sp(122, 1)]) === '11', 'four clean answers come back after 90 days');
ok(due([sp(1, 1)]) === '00', 'one clean answer is not mastered yet');
ok(due([sp(0, 0), sp(15, 1), sp(16, 1)]) === '00', 'a miss today waits for its own 1-day schedule, not the refresher');
ok(due([sp(5, 0), sp(15, 1), sp(16, 1)]) === '10', 'a miss puts it on the short schedule (due, not a refresher)');
ok(/stay fresh|keeps them fresh/.test(view(open([sp(15, 1), sp(16, 1)]), 'home') + view(open([sp(15, 1), sp(16, 1)]), 'spell')), 'the review card says it is a refresher');

/* 8. football positions and roles */
L = open([]);
ok(J(L, 'const q=pickFpos(10);return q.length===10&&q.every(x=>x.opts.length===4&&new Set(x.opts).size===4&&x.opts.includes(x.ans)&&x.k.startsWith("p:"))'), 'Positions quiz: ten four-choice questions with the answer included');
ok(J(L, 'return FPOS.length===16&&FPOS.every(p=>p.role&&p.ask)&&["off","def","st"].every(s=>fpField(s,"").includes("<svg"))'), 'every position has a role and the field diagrams draw');
ok(/Quarterback/.test(view(L, 'fbpos')) && /glowing|Positions and roles/.test(view(L, 'fbpos')), 'the Positions and Roles screen shows');
L.ev("S.fbPosTab='def'");
ok(/Linebacker/.test(view(L, 'fbpos')) && !/Quarterback<\/h3>/.test(view(L, 'fbpos')), 'the Defense tab shows defenders');
ok(/Positions and Roles/.test(view(L, 'fb')) && /Positions Quiz/.test(view(L, 'fb')), 'the football screen lists Positions and Roles and the Positions Quiz');
L.ev("startQuiz('fpos')");
ok(J(L, 'return nq&&nq.game==="fpos"&&nq.qs.length===10'), 'the Positions quiz starts');
ok(J(L, `for(let i=0;i<nq.qs.length;i++){nq.i=i;const q=nq.qs[i];nqPick(q.opts.indexOf(q.ans))}finishQuiz();const s=S.sessions[0];return s.mode==='nfl'&&s.items.length===10&&s.items.every(x=>x.k.startsWith('p:')&&x.ok)&&s.items[0].g==='fpos'`), 'a Positions quiz is saved with its questions as football items');
ok(J(L, "return nflInfo(nflSess()).mastered.size===0&&nflSess().length===1"), 'one run does not master a position (needs two clean runs)');

/* 9. soccer role diagrams */
ok(J(L, "return SOC_LESSONS.pos.filter(x=>/^Goalkeeper|^Defenders|^Midfielders|^Forward/.test(x.h)).every(x=>x.svg&&x.svg.includes('<svg'))"), 'each soccer role lesson has a field diagram');

/* 10. picture words in spelling: shown while practicing, never in the test */
L = open([]);
ok(J(L, "return picSp('alarm')&&picSp('KNUCKLE')&&!picSp('zzz')"), 'picture lookup works');
ok(/Picture words/.test(view(L, 'spell')) && /picgrid/.test(view(L, 'spell')), 'the spelling screen has a Picture words card');
L.ev("startSpell('cards')");
ok(/picbox/.test(L.ev("S.view='sprun';buildView()")), 'a practice game shows the picture');
L.ev("startSpell('test')");
ok(!/picbox/.test(L.ev("S.view='sprun';buildView()")), 'the Practice Test shows no picture');

/* 11. the test goes first on Math and Geography */
const mv = view(L, 'math');
ok(mv.indexOf('examtop') > -1 && mv.indexOf('examtop') < mv.indexOf('Practice one skill') && (mv.match(/data-v="exam"/g) || []).length === 1, 'Math: the Practice Exam comes first, once');
const gv = view(L, 'geo');
ok(gv.indexOf('examtop') > -1 && gv.indexOf('examtop') < gv.indexOf('Florida spotlight') && (gv.match(/data-v="gtest"/g) || []).length === 1, 'Geography: the Capitals Test comes first, once');

process.exit(fail ? 1 : 0);
