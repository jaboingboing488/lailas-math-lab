/* Christmas: season dates, tree decorations, presents, journey stops. Made-up data, no network. */
const fs = require('fs'), path = require('path'), load = require('./load.js');
const baseline = require('./baseline-prizes.json'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const sessions = fixture.sessions, profile = fixture.profile;
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const at = d => Date.parse(d + 'T18:00:00-05:00');
const open = (src, list, date, av) => {
  const L = load(src, { now: at(date), storage: { 'lmath.avatar': JSON.stringify(av || profile.avatar), 'lmath.home': "Dad's home" } });
  L.ctx.__S = JSON.stringify(list.slice().sort((a, b) => b.ts - a.ts)); L.ev("S.sessions=JSON.parse(__S);S.home=\"Dad's home\""); return L;
};
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const mk = (id, date, mode, stars, items) => ({ id, ts: at(date), mode, home: 'x', correct: 1, total: 1, secs: 1, stars, items: items || [{ t: 'sub2', ok: 1, h: 0 }] });

const B = open(html, sessions, '2026-11-28');
const prices = L => L.ev(`JSON.stringify(prizeList().map(p=>[p.key,p.x.at,p.x.tr||'']))`);
ok(B.ev('prizeList().length') === 365 && prices(B) === JSON.stringify(baseline), '365 prizes, no price or track moved');
const won = L => J(L, `const e=prizeEnv();return prizeList().concat(xmasList()).filter(p=>prizeUnlocked(p.x,e)).map(p=>p.key)`);

const days = ['2026-11-26', '2026-11-27', '2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01'];
const got = days.map(d => J(B, `return[xmasKey('${d}')?1:0,xmasWinKey('${d}')?1:0]`).join(''));
ok(got.join(' ') === '00 11 11 10 10 00', 'season: decor Nov 27 to Dec 31, winning to Dec 24 (' + got.join(' ') + ')');

/* presents */
const extra = [mk('a', '2026-11-30', 'guided', 5), mk('b', '2026-12-01', 'guided', 5), mk('c', '2026-12-01', 'spell', 5, [{ w: 'cat', ok: 1 }]),
  mk('d', '2026-12-02', 'soc', 5), mk('e', '2026-12-03', 'geo', 0, [{ t: 'geo', ok: 1 }]), mk('f', '2026-12-24', 'guided', 5), mk('g', '2026-12-25', 'guided', 5)];
const all = sessions.concat(extra);
let P = open(html, all, '2026-12-24');
ok(J(P, 'return presentDays()').join() === '2026-12-01,2026-12-03,2026-12-24', 'one present per December workday; none for sports only, November or Dec 25');
ok(J(P, 'openPresents(true);return[presOpened().length,presWaiting().length,presBoxes().length]').join() === '0,3,3', 'cannot open before Christmas; three boxes under the tree');
const names = J(P, 'return GIFTS.map(g=>g.x.name)');
ok(names.length === 24 && new Set(J(P, 'return GIFTS.map(g=>g.n)')).size === 24 && new Set(J(P, 'return GIFTS.map(g=>g.x.id)')).size === 24, '24 different gifts');
const screens = `const out=[];out.push(homeView());for(const a of ['tree',...CATS.map(x=>x[0])]){S.roomArea=a;S.more=a;for(const t of ['top','head','extra']){S.closetTab=t;out.push(closetView());if(a!=='closet')break}}for(const r of openRooms()){out.push(roomSvg(r.id),JSON.stringify(scene3d(r.id)))}return out`;
const hidden = (L, own) => { const s = J(L, screens).join(' '); return names.filter((n, i) => i >= own && s.includes('<b>' + n.replace(/'/g, '&#39;') + '</b>')) };
ok(J(P,'const ids=new Set(GIFTS.map(g=>g.x.name));const other=[...ITEMS.filter(x=>!x.pres).map(x=>x.name),...ROOM_G.flatMap(g=>g.opts.filter(o=>!o.pres).map(o=>o.name))];return other.filter(n=>ids.has(n))').length===0,'gift names are not already used by another prize');
ok(hidden(P, 0).length === 0, 'no gift is named anywhere before Christmas ' + hidden(P, 0).join(', '));
let X = open(html, all, '2026-12-25');
ok(J(X, 'openPresents(false);return[presOpened().length,S.reveal.join(),presWaiting().length]').join('|') === '1|1|2', 'Christmas: open one, gift 1 appears');
ok(J(X, 'openPresents(true);return[presOpened().length,S.reveal.join(),presWaiting().length]').join('|') === '3|2,3|0', 'open all: gifts 2 and 3');
ok(J(X, 'const e=prizeEnv();return GIFTS.filter(g=>prizeUnlocked(g.x,e)).map(g=>g.n)').join() === '1,2,3', 'only opened gifts are owned');
ok(J(X, 'return[getAv().gifts.filter(g=>g.startsWith("xp:")).length,giftHas()]').join() === '3,false', 'opened presents saved; birthday gift not affected');
ok(Object.keys(J(X, 'return getAv()')).length <= 40, 'saved profile stays within the database rules');
ok(hidden(X, 3).length === 0, 'unopened gifts stay secret');
/* all 24 */
const many = sessions.concat(Array.from({ length: 24 }, (_, i) => mk('p' + i, '2026-12-' + String(i + 1).padStart(2, '0'), 'guided', 5)));
let M = open(html, many, '2026-12-26');
J(M, 'openPresents(true);return 1');
ok(J(M, 'return presOpened().length') === 24, '24 presents open');

/* tree decorations */
let T = open(html, all, '2026-12-24');
const c = J(T, 'return treeCounts()'), w = J(T, 'return decorWon().map(d=>d.id)');
console.log('   counts', JSON.stringify(c), 'won', w.length);
ok(J(T, `toggleDecor('${w[0]}');return treeHung()`).join() === w[0], 'hang one');
ok(J(T, 'hangAll();return treeHung().length') === w.length, 'hang everything');
ok(J(T, `toggleDecor('${w[0]}');return treeHung().length`) === w.length - 1, 'take one off');
ok(J(T, 'hangNone();return treeHung().length') === 0, 'take everything down');
const none = open(html, [], '2026-12-02');
ok(J(none, "toggleDecor('tr_star');return[treeHung().length,decorWon().length]").join() === '0,0', 'cannot hang what is not won');
ok(J(B, 'return decorWon().map(d=>d.id)').length > 0, 'already won today: ' + J(B, 'return decorWon().map(d=>d.name)').join(', '));
const full = []; ['guided', 'spell', 'geo', 'soc'].forEach(m => { for (let i = 0; i < 24; i++) full.push(mk(m + i, '2026-12-' + String(i % 18 + 1).padStart(2, '0'), m, 4, m === 'spell' ? [{ w: 'cat', ok: 1, a: i % 3 ? 'rev:spell' : 'x' }] : null)) });
for (let i = 0; i < 12; i++) full.push(mk('es' + i, '2026-12-' + String(i + 1).padStart(2, '0'), 'spell', 4, [{ t: 'es', w: 'sol', ok: 1 }]));
let F = open(html, full, '2026-12-20');
ok(J(F, 'return decorWon().length') === 19, 'all 19 decorations can be won (' + J(F, 'return decorWon().length') + ')');

/* every screen, every date, everything on */
const dress = `const art=[];{store.set('lmath.avatar',Object.assign(getAv(),{trim:DECOR.map(d=>d.id)}));const av=getAv();
 for(const g of GIFTS){art.push(giftThumb(g));if(g.slot){const c=Object.assign({},av,g.slot==='extra'?{extra:[g.x.id]}:{[g.slot]:g.x.id});art.push(avatarSvg(c),bodySvg(c));const sp=avatarSpec(c);art.push(sp.acc(1,1)+sp.top(1,1))}else{S.room='bed';if(prizeUnlocked(g.x,prizeEnv())&&!STYLE_G.includes(g.gk)&&!placed().some(o=>o.key==='r:'+g.gk+':'+g.x.id))bringHere('r:'+g.gk+':'+g.x.id)}}
 for(const d of DECOR)art.push(decorFlat(d.id)+'|'+decorIcon(d.id));}`;
for (const d of ['2026-11-28', '2026-12-24', '2026-12-25', '2027-01-01', '2027-01-10', '2027-03-01']) {
  const L = open(html, many.concat(full.map(s => Object.assign({}, s, { id: 'z' + s.id }))), d);
  const out = J(L, dress + screens.replace('const out=[];', 'const out=art.slice();'));
  const bad = out.map((t, i) => [i, t]).filter(([, t]) => !t || /undefined|NaN|\[object/.test(t));
  ok(!bad.length, d + ': ' + out.length + ' screens and drawings build cleanly' + (bad.length ? ' :: #' + bad[0][0] + ' ' + String(bad[0][1]).match(/.{0,80}(undefined|NaN|\[object).{0,40}/s)?.[0] : ''));
  const r = J(L, `return[roomSvg('bed').includes('data-obj="f:tree'),scene3d('bed').items.some(o=>o.model==='tree'),scene3d('bed').xmas]`);
  const season = d < '2027-01-01';
  ok(r[0] === season && r[1] === season && r[2] === season, d + ': tree ' + (season ? 'up' : 'down'));
}
/* a tree put away can always be put back: from the drawer, from the My tree tab, and into another room */
{
  const T = open(html, many, '2026-12-12');
  const back = J(T, `S.room='bed';S.view='closet';S.roomArea='furn';const out=[];
    putAway('f:tree');out.push(placed().some(o=>o.key==='f:tree'));
    out.push(drawerPanel('furn','bed').includes('data-v="f:tree"'));
    S.roomArea='tree';out.push(closetView().includes('Put my tree up here'));
    worldAct('item','f:tree');out.push(roomItems('bed').some(o=>o.key==='f:tree'&&o.y>=TREE_MINY));
    S.room='nook';out.push(closetView().includes('Move my tree here'));
    worldAct('item','f:tree');out.push(placed().filter(o=>o.key==='f:tree').map(o=>o.room).join());
    putAway('f:tree');S.room='bed';worldAct('item','f:tree');out.push(placed().filter(o=>o.key==='f:tree').length);
    return out`);
  ok(JSON.stringify(back) === JSON.stringify([false, true, true, true, true, 'nook', 1]), 'the tree comes back after being put away: ' + JSON.stringify(back));
  const off = open(html, many, '2027-01-10');
  ok(J(off, `return drawerPanel('furn','bed').includes('data-v="f:tree"')`) === false, 'January: no tree in the drawer');
}
/* Word Hunt hides words in all eight directions, backward ones included, and every word can be found */
{
  const H = open(html, many, '2026-12-12');
  const r = J(H, `sp={game:'hunt',items:[]};const dirs=new Set();let lost=0,back=0,runs=60;
    for(let i=0;i<runs;i++){const h=huntGen(['booth','exhausted','oatmeal','remaining','coach','groan','protein','toilet','couch','highlighter','release','youth']);if(!h){lost++;continue}
      sp.hunt=h;for(const w of h.words){const c=w.cells,d=[c[1][0]-c[0][0],c[1][1]-c[0][1]];dirs.add(d.join());if(d[0]<0||d[1]<0)back++;
        if(c.map(([y,x])=>h.g[y][x]).join('')!==w.w)lost++}
      for(const w of h.words)if(!huntTry(w.cells.slice().reverse()))lost++;if(!h.done)lost++}
    return[dirs.size,lost,back>runs*3]`);
  ok(r[0] === 8 && r[1] === 0 && r[2], 'Word Hunt: all 8 directions used, every word findable (forward or backward): ' + JSON.stringify(r));
}
/* games ported from the other lab: typed and map geography games, region quiz, Spanish pick-the-Spanish */
{
  const G = open(html, many, '2026-12-12');
  for (const game of ['gtest', 'gwcap', 'gwstate', 'gmap', 'grgn']) {
    const r = J(G, `const g='${game}';startQuiz(g);const out=[];
      const bad=nq.qs.some(q=>!q.prompt||!q.ans||(q.kind==='type'?false:q.kind==='map'?false:!q.opts.includes(q.ans)));
      const html0=nqRunView();out.push(/undefined|NaN|\\[object/.test(html0));
      const first=nq.qs[0];
      /* one wrong answer first */
      if(first.kind==='type')nqSubmit('zzzz');else if(first.kind==='map')nqSubmit(first.ans==='TX'?'ME':'TX');else nqPick(first.opts.findIndex(o=>o!==first.ans));
      out.push(nq.st[0].wrong.length===1,nq.st[0].done===(g==='gtest'));
      nq.qs.forEach((q,i)=>{nq.i=i;if(nq.st[i].done)return;if(q.kind==='type')nqSubmit(q.ans);else if(q.kind==='map')nqSubmit(q.ans);else nqPick(q.opts.indexOf(q.ans))});
      nq.qs.forEach((q,i)=>{nq.i=i;if(/undefined|NaN|\\[object/.test(nqRunView()))out.push('view'+i)});
      nq.i=nq.qs.length-1;finishQuiz();
      const s=S.sessions.find(x=>x.mode==='geo'&&x.items.some(i=>i.g===g));
      return[bad,out,!!s,s&&s.total,s&&s.correct]`);
    ok(r[0] === false && r[1][0] === false && r[1][1] && r[1][2] && r[2] && r[3] === 10 && r[4] >= 9, 'geography game ' + game + ' runs and saves: ' + JSON.stringify(r));
  }
  /* typed answers: case, spaces, accents of "Saint Paul" and the one-try test */
  const ty = J(G, `startQuiz('gwcap');const q={kind:'type',ans:'Saint Paul',accept:CAP_ALT.MN};nq.qs[0]=Object.assign(nq.qs[0],q);nqSubmit('  st paul ');return[nq.st[0].ok,nq.st[0].h]`);
  ok(ty[0] === true && ty[1] === false, 'a typed capital accepts St. Paul for Saint Paul');
  const sp = J(G, `startEs('en2es');const it=es.items[0],o=[ESB.en2es(it)[0].includes('data-v="'+it.es+'"')];
    esAct('esopt',it.opts.find(x=>x.es!==it.es).es);o.push(it.msg==='retry'&&!it.done);esAct('esopt',it.es);o.push(it.done&&it.ok&&it.helped);
    es.items.forEach(x=>{if(!x.done){x.done=true;x.ok=true}});finishEs();o.push(es.result.total>0);return o`);
  ok(sp.every(Boolean), 'Elige el español: choices, retry, right on the second try, and it saves: ' + JSON.stringify(sp));
}
const jan = open(html, many, '2027-01-03');
ok(J(jan, 'return homeView()').includes('presents to open'), 'January: unopened presents can still be opened');
J(jan, 'openPresents(true);return 1');
ok(J(jan, 'S.roomArea="tree";return closetView()').includes('Look what you got'), 'January: the reveal still shows');
/* results screen notes */
let N = open(html, sessions, '2026-12-01');
const news = J(N, `const sn=prizeSnap();S.sessions.unshift(${JSON.stringify(mk('n1', '2026-12-01', 'geo', 5, [{ t: 'geo', ok: 1 }]))});return prizeNew(sn)`);
ok(news.includes('A present under your tree'), 'finishing work announces: ' + news.join(', '));

/* journey */
const st = J(B, 'return STOPS.map(s=>s.at)');
ok(st.every((v, i) => !i || v > st[i - 1]) && st.includes(10000) && st.at(-1) >= 1000000, 'stops rise in order and run far past Graduation');
ok(J(B, 'return STOPS.filter(s=>s.at<=5200).length') === 14, 'the first 14 stops unchanged');
for (const n of [0, 4578, 5200, 9999, 50000, 987654]) { const t = J(B, `return journeySvg(${n})`); if (/NaN|undefined/.test(t)) ok(false, 'journey drawing at ' + n) }
const grad = J(B, `const s=stats().stars;S.sessions.unshift({id:'q',ts:Date.now(),mode:'guided',stars:5201-s,total:1,correct:1,items:[{t:'sub2',ok:1}]});const r=[journeyNew(s),homeView()];S.sessions.shift();return r`);
ok(grad[0].join().includes('Graduation Feast! A brand new path opens') && grad[1].includes('Next: the Hillside Village, only 1599 more stars'), 'Graduation opens the new path');
console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
