/* When the database asks for sign-in, the page says so, keeps practice safe, and a parent can sign in.
   Made-up data and a stand-in database; no network. */
const fs = require('fs'), path = require('path'), load = require('./load.js'), fixture = require('./fixture.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
console.warn = () => {};
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const J = (L, code) => JSON.parse(L.ev(`JSON.stringify((()=>{${code}})())`));
const tick = () => new Promise(r => setTimeout(r, 30));
const open = dom => load(html, { now: Date.parse('2026-12-05T17:00:00-05:00'), dom, storage: { 'lmath.home': 'x', 'lmath.avatar': JSON.stringify(fixture.profile.avatar) } });
/* a database that refuses everything until someone signs in with the right password */
const STAND_IN = `globalThis.__calls=[];globalThis.__who='';globalThis.__right=false;
  const denied=()=>Object.assign(new Error('no'),{code:'permission-denied'});
  hcOpen=async()=>null;
  loadFirestore=async()=>({canSignIn:true,user:()=>__who,signOut:async()=>{__calls.push('out')},
    signIn:async(e,p)=>{__calls.push([e,p]);if(!__right)throw Object.assign(new Error('no'),{code:__code});__who=e},
    fetchPage:async()=>{throw denied()},recent:(s,ok,err)=>err(denied()),save:async()=>{__calls.push('save');throw denied()},
    profile:(ok,err)=>err(denied()),saveProfile:async()=>{__calls.push('profile')}});`;
(async () => {
  const dom = { signEmail: { value: ' family@example.com ' }, signPass: { value: 'wrong-pass-123' } };
  const L = open(dom); await tick();
  L.ev(STAND_IN); L.ev("globalThis.__code='auth/invalid-credential';location.reload=()=>{}");
  await L.ev('initDb()');
  ok(L.ev('S.sync') === 'signin' && L.ev('syncPill()').includes('Sign in needed'), 'a refused read shows "Sign in needed"');
  L.ev("saveSession({ts:Date.now(),mode:'guided',home:'x',total:1,correct:1,secs:5,stars:6,items:[{t:'sub2',ok:1,h:0}]})"); await tick();
  const id = L.ev('S.sessions[0].id');
  ok(L.ev(`pending.has('${id}')`) && L.mem['lmath.pending'].includes(id) && L.mem['lmath.sessions'].includes(id), 'practice done meanwhile is kept on the device to send later');
  ok(L.ev('S.sync') === 'signin', 'a refused upload does not change the label');
  L.ev('touchProfile()');
  ok(!J(L, "return __calls.includes('profile')"), 'settings are not uploaded over a copy this device has not seen');
  L.ev("S.view='parent';S.tab='settings';S.unlocked=false");
  const card = L.ev('parentView()');
  ok(card.includes('id="signEmail"') && /id="signPass" type="password"/.test(card) && card.includes('has to sign in'), 'the Parent area asks for sign-in with no PIN, with the password hidden');
  ok(card.includes('id="pin"') && !card.includes('id="examLen"') && !card.includes('data-act="famout"'), 'settings stay behind the PIN');
  L.ev("act('famsign')"); await tick();
  ok(J(L, 'return __calls.filter(Array.isArray)').join() === 'family@example.com,wrong-pass-123', 'it sends what was typed, with spaces trimmed from the email');
  ok(L.ev('signCard()').includes('That email or password is not right.'), 'a wrong password gets a plain message');
  L.ev("__code='auth/requests-from-referer-<b>-are-blocked.'"); await L.ev('signIn()'); await tick();
  const msg = L.ev('signCard()');
  ok(msg.includes('auth/requests-from-referer-') && !msg.includes('<b>-are'), 'any other refusal shows its code, as text');
  L.ev('__right=true'); await L.ev('signIn()'); await tick();
  ok(L.ev('signCard()').includes('Signed in as') && L.ev('signCard()').includes('cannot open the family history'), 'an account the rules do not list is explained');
  ok(!Object.values(L.mem).some(v => String(v).includes('wrong-pass-123')), 'the password is never stored by the page');
  L.ev("act('famout')"); await tick();
  ok(J(L, "return __calls.includes('out')"), 'an account that cannot open the history can be signed out with no PIN');
  L.ev('S.sync="live";S.signMsg="";__calls.length=0'); ok(!L.ev('signCard()').includes('cannot open'), 'a listed account shows only that it is signed in');
  ok(!/signEmail|signcard/.test(L.ev('parentView()')), 'a signed-in, working device shows only the PIN');
  L.ev("act('famout')"); await tick();
  ok(!J(L, "return __calls.includes('out')"), 'signing it out needs the PIN');
  L.ev("S.unlocked=true;act('famout')"); await tick();
  ok(J(L, "return __calls.includes('out')"), 'with the PIN it signs out');
  const E = open({ signEmail: { value: '' }, signPass: { value: '' } }); await tick(); E.ev(STAND_IN); await E.ev('initDb()');
  await E.ev('signIn()');
  ok(J(E, 'return __calls.filter(Array.isArray).length') === 0 && E.ev('S.signMsg') === 'Enter the email and the password.', 'nothing is sent when a box is empty');
  const O = open(); await tick(); O.ev('db={canSignIn:false,user:()=>""}');
  ok(!O.ev('signCard()').includes('signEmail') && O.ev('signCard()').includes('when this device is online'), 'no form while sign-in is unavailable');

  /* the page may reach only what it needs */
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const hosts = d => (new RegExp(d + ' ([^;]+)').exec(csp) || ['', ''])[1].split(' ').filter(x => x.startsWith('https:')).sort().join(' ');
  ok(csp.startsWith("default-src 'none'") && hosts('connect-src') === 'https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com', 'connections are limited to the database and sign-in');
  /* the database library tests the connection with one tiny picture when it cannot reach the database */
  ok(hosts('script-src') === 'https://www.gstatic.com' && hosts('img-src') === 'https://www.google.com/images/cleardot.gif' && html.indexOf('Content-Security-Policy') < html.indexOf('<script'), 'the policy comes before any script and allows no other script host');
  ok(html.includes('<meta name="referrer" content="no-referrer">'), 'the page sends no referrer');

  /* the stand-in switch works only on this computer */
  const at = host => J(O, `window.__EMU={project:'demo'};location.hostname='${host}';return !!emuSetup()`);
  ok(at('127.0.0.1') && at('localhost') && !at('jaboingboing488.github.io') && !at('localhost.example.com'), 'test services can only be switched on from this computer');
  ok(!/fam\//.test(html) && !/lmath\.fam/.test(html), 'the unused family link is gone');
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
  process.exit(fail ? 1 : 0);
})();
