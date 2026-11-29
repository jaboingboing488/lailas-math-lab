/* Real-browser check:   node tests/browser/smoke.js [folder for screenshots]
   Rooms draw in 3D and flat, a mouse drag works, unchanged things are reused, the map draws, no errors. Made-up data,
   database blocked. */
const open = require('./chrome.js'), path = require('path'), os = require('os'), fixture = require('../fixture.js');
const out = process.argv[2] || path.join(os.tmpdir(), 'lab-smoke');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
(async () => {
  const B = await open({ init: "window.__csp=[];document.addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective+' '+e.blockedURI))" }); await B.view(900, 950); await B.go('2026-12-10');
  await B.ev(`(()=>{store.set('lmath.avatar',${JSON.stringify(fixture.profile.avatar)});S.home="Dad's home";S.sessions=${JSON.stringify(fixture.sessions)}.sort((a,b)=>b.ts-a.ts);S.view='closet';render()})()`);
  const wait3d = async () => { for (let i = 0; i < 60; i++) { if (await B.ev('!!document.querySelector(".roombox.is3d")')) break; await B.sleep(1000) } await B.sleep(5000) };
  await wait3d();
  ok(await B.ev('!!document.querySelector(".roombox.is3d")'), 'the bedroom draws in 3D');
  await B.shot(path.join(out, 'bed.png'));
  await B.ev('S.arrange=true;render()'); await B.sleep(4000);
  const pt = async (x, y) => JSON.parse(await B.ev(`(()=>{const e=document.querySelector('.roombox');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return JSON.stringify([r.left+(${x}+124)/604*r.width,r.top+${y}/330*r.height])})()`));
  const a = await pt(20, 200), z = await pt(60, 262);
  await B.mouse('mouseMoved', a[0], a[1]); await B.mouse('mousePressed', a[0], a[1]);
  for (let i = 1; i <= 6; i++) { await B.mouse('mouseMoved', a[0] + (z[0] - a[0]) * i / 6, a[1] + (z[1] - a[1]) * i / 6); await B.sleep(60) }
  await B.mouse('mouseReleased', z[0], z[1]); await B.sleep(7000);
  ok(await B.ev("(getAv().put||{})['f:dresser']!==undefined"), 'a mouse drag moves the dresser');
  const reuse = await B.ev("import(new URL('room3d.js?v='+document.documentElement.innerHTML.match(/room3d\\.js\\?v=([\\w]+)/)[1],location.href)).then(m=>m.reusedCount())");
  ok(reuse > 5, 'unchanged things are reused when the room is redrawn (' + reuse + ')');
  /* many redraws must not pile up graphics memory */
  const memory = () => B.ev("import(new URL('room3d.js?v='+document.documentElement.innerHTML.match(/room3d\\.js\\?v=([\\w]+)/)[1],location.href)).then(m=>JSON.stringify(m.graphicsMemory()))").then(JSON.parse);
  const nudge = async from => { for (let k = from; k < from + 6; k++) { await B.ev(`(()=>{const a=getAv(),v=a.put['f:dresser'].split('|');v[1]=String(10+${k}*3);a.put['f:dresser']=v.join('|');store.set('lmath.avatar',a);render()})()`); await B.sleep(1800) } await B.sleep(3000); return memory() };
  const first = await nudge(0), last = await nudge(6);
  console.log('     graphics memory after 6 redraws', JSON.stringify(first), 'after 12', JSON.stringify(last));
  ok(last.textures <= first.textures + 1 && last.geometries <= first.geometries + 2, 'graphics memory stays level across redraws');
  await B.shot(path.join(out, 'dragged.png'));
  await B.ev("S.arrange=false;S.room='nook';render()"); await wait3d(); await B.shot(path.join(out, 'nook.png'));
  await B.ev("L3=false;lab3d=()=>Promise.resolve(false);S.room='bed';render()"); await B.sleep(2500);
  ok(await B.ev('!!document.querySelector(".roombox svg [data-obj]")&&!document.querySelector(".roombox.is3d")'), 'the flat room draws without 3D');
  await B.shot(path.join(out, 'flat.png'));
  await B.ev("S.view='geo';render()"); await B.sleep(800);
  ok(await B.ev('document.querySelectorAll(".usmap")[0].querySelectorAll("path").length') === 50, 'the map shows 50 states');
  ok((await B.ev('__csp')).length === 0, 'the security policy blocked nothing');
  const errors = B.logs.filter(l => !/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(l));
  ok(!errors.length, 'no errors in the browser' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  console.log('screenshots in', out); console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
  B.close(); setTimeout(() => process.exit(fail ? 1 : 0), 1200);
})().catch(e => { console.log('ERR', e.message); process.exit(1) });
