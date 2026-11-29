/* The locked rules, the data jobs and the page's own sign-in, against Google's local stand-in database and sign-in
   service with made-up records. Nothing reaches the real project.
       node tests/emulator/run.js [folder for screenshots]
   Needs Chrome, plus a tools folder (LAB_EMULATOR, default ../emulator beside the repository) holding
   jre/<java runtime>, cache/<firestore emulator jar> and node/node_modules/firebase-tools.
   If ../private/RULES-signin-ready-to-paste.txt exists, that exact file is tested too. */
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const root = path.join(__dirname, '..', '..'), fixture = require('../fixture.js'), openBrowser = require('../browser/chrome.js');
const tool = f => require(path.join(root, 'tools', f));
const { createClient, curlHttp } = tool('firestore.js'), { backup } = tool('backup.js'), { restore } = tool('restore.js'), weekly = tool('weekly-report.js');
const TOOLS = process.env.LAB_EMULATOR || path.join(root, '..', 'emulator'), shots = process.argv[2] || path.join(os.tmpdir(), 'lab-signin');
const PROJECT = 'demo-lailas', FS = 'http://127.0.0.1:8086', AUTH = 'http://127.0.0.1:9098';
const DOCS = `${FS}/v1/projects/${PROJECT}/databases/(default)/documents`;
let fail = 0, count = 0;
const ok = (c, m) => { count++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const enc = v => typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : v === null ? { nullValue: null } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: fields(v) } };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));

async function call(method, url, body, token) {
  const r = await fetch(url, { method, headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}), body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null; try { json = await r.json() } catch (e) { }
  return { status: r.status, json };
}
function startEmulators() {
  const jre = path.join(TOOLS, 'jre', fs.readdirSync(path.join(TOOLS, 'jre'))[0], 'bin');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'labemu-'));
  fs.copyFileSync(path.join(root, 'firestore.rules'), path.join(work, 'firestore.rules'));
  fs.writeFileSync(path.join(work, 'firebase.json'), JSON.stringify({ firestore: { rules: 'firestore.rules' }, emulators: { auth: { host: '127.0.0.1', port: 9098 }, firestore: { host: '127.0.0.1', port: 8086 }, ui: { enabled: false } } }));
  const env = Object.assign({}, process.env, { FIREBASE_EMULATORS_PATH: path.join(TOOLS, 'cache') });
  const pathKey = Object.keys(env).find(k => k.toLowerCase() === 'path') || 'PATH'; env[pathKey] = jre + path.delimiter + env[pathKey];
  const p = spawn(process.execPath, [path.join(TOOLS, 'node', 'node_modules', 'firebase-tools', 'lib', 'bin', 'firebase.js'), 'emulators:start', '--only', 'auth,firestore', '--project', PROJECT], { cwd: work, env });
  let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  const ready = (async () => { for (let i = 0; i < 180; i++) { if (/All emulators ready/.test(out)) return; if (p.exitCode !== null) break; await sleep(500) } throw new Error('the emulators did not start:\n' + out.slice(-2000)) })();
  const stop = () => { if (process.platform === 'win32') require('child_process').spawnSync('taskkill', ['/pid', String(p.pid), '/t', '/f']); else p.kill('SIGINT'); setTimeout(() => { try { fs.rmSync(work, { recursive: true, force: true }) } catch (e) { } }, 500) };
  return { ready, stop };
}
const setRules = async text => { const r = await call('PUT', `${FS}/emulator/v1/projects/${PROJECT}:securityRules`, { rules: { files: [{ name: 'firestore.rules', content: text }] } }); if (r.status !== 200 || (r.json && r.json.issues && r.json.issues.some(i => i.severity === 'ERROR'))) throw new Error('rules were not accepted: ' + JSON.stringify(r.json)) };
const wipe = () => call('DELETE', `${FS}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, undefined, 'owner');
const wipeAccounts = () => call('DELETE', `${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, undefined, 'owner');
async function account(localId, email, password) {
  const made = await call('POST', `${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`, { localId, email, password }, 'owner');
  if (made.status !== 200) throw new Error('could not make the stand-in account ' + JSON.stringify(made.json));
  const r = await call('POST', `${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, { email, password, returnSecureToken: true });
  return { uid: r.json.localId, email, password, token: r.json.idToken };
}

/* every kind of request, as one person. `member` says whether the rules should let them in */
async function ruleCases(who, token, member, label) {
  const now = Date.now(), good = (id, more) => Object.assign({ id, ts: now, mode: 'guided', home: 'x', correct: 1, total: 1, secs: 5, stars: 5, items: [{ t: 'sub2', ok: 1, h: 0 }] }, more);
  await wipe();
  await call('POST', `${DOCS}/sessions?documentId=seed`, { fields: fields(good('seed')) }, 'owner');
  await call('PATCH', `${DOCS}/profile/laila`, { fields: fields({ avatar: {}, topics: ['sub'], splist: '', lists: [], updated: now }) }, 'owner');
  const list = limit => call('POST', `${DOCS}:runQuery`, { structuredQuery: { from: [{ collectionId: 'sessions' }], limit } }, token);
  const create = (id, doc) => call('POST', `${DOCS}/sessions?documentId=${id}`, { fields: fields(doc) }, token);
  const prof = (more, id) => call('PATCH', `${DOCS}/profile/${id || 'laila'}`, { fields: fields(Object.assign({ avatar: { head: 'bow' }, topics: ['sub'], splist: 'u3w1', lists: [], updated: Date.now() }, more)) }, token);
  const results = [];
  const want = async (name, req, allowed) => { const r = await req; const good = allowed ? r.status === 200 : r.status === 403; results.push([good, `${name}: ${allowed ? 'allowed' : 'refused'}${good ? '' : ' (got ' + r.status + ')'}`]) };
  await want('list 500', list(500), member);
  await want('list 1000', list(1000), member);
  await want('list 1001', list(1001), false);
  await want('read one session', call('GET', `${DOCS}/sessions/seed`, undefined, token), member);
  await want('read the profile', call('GET', `${DOCS}/profile/laila`, undefined, token), member);
  await want('add a session', create('a1', good('a1')), member);
  const bad = {
    'an extra field': good('b0', { admin: true }), 'a missing field': (() => { const d = good('b1'); delete d.home; return d })(), 'an id that differs': good('other'),
    'an unknown activity': good('b3', { mode: 'hack' }), 'a long place name': good('b4', { home: 'x'.repeat(21) }), '21 questions': good('b5', { total: 21, items: Array(21).fill({}) }),
    'more right than asked': good('b6', { correct: 2 }), 'three hours': good('b7', { secs: 10800 }), '101 stars': good('b8', { stars: 101 }), 'half a star': good('b9', { stars: 1.5 }),
    'answers that do not add up': good('b10', { items: [] }), 'a date next week': good('b11', { ts: now + 7 * 864e5 }), 'a date in 2020': good('b12', { ts: 1600000000000 })
  };
  let i = 0; for (const [name, doc] of Object.entries(bad)) await want('add a session with ' + name, create('b' + i++, doc), false);
  await want('change a session', call('PATCH', `${DOCS}/sessions/seed`, { fields: fields(good('seed', { stars: 100 })) }, token), false);
  await want('delete a session', call('DELETE', `${DOCS}/sessions/seed`, undefined, token), false);
  await want('save the profile', prof({}), member);
  await want('save a second profile', prof({}, 'someone'), false);
  await want('save a profile with an extra field', prof({ admin: 1 }), false);
  await want('save 41 avatar settings', prof({ avatar: Object.fromEntries(Array.from({ length: 41 }, (_, k) => ['k' + k, 1])) }), false);
  await want('save no topics', prof({ topics: [] }), false);
  await want('save an odd word list name', prof({ splist: '<x>' }), false);
  await want('save 11 word lists', prof({ lists: Array(11).fill({}) }), false);
  await want('save a profile dated next week', prof({ updated: now + 7 * 864e5 }), false);
  await want('delete the profile', call('DELETE', `${DOCS}/profile/laila`, undefined, token), false);
  await want('use another collection', call('POST', `${DOCS}/other?documentId=z`, { fields: {} }, token), false);
  await want('read another collection', call('GET', `${DOCS}/other/z`, undefined, token), false);
  const wrong = results.filter(r => !r[0]);
  ok(!wrong.length, `${label}, ${who}: ${results.length} requests behave as written` + (wrong.length ? ': ' + wrong.map(r => r[1]).join('; ') : ''));
  return results.length;
}

(async () => {
  const emu = startEmulators(); let B, total = 0;
  try {
    await emu.ready;
    const openRules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8'), template = fs.readFileSync(path.join(root, 'firestore.signin.rules'), 'utf8');
    const readyFile = path.join(root, '..', 'private', 'RULES-signin-ready-to-paste.txt');
    /* ---------- 1. the rules ---------- */
    const sets = [['the template with two made-up accounts', null, ['FamilyAccountOne000000000001', 'FamilyAccountTwo000000000002']]];
    if (fs.existsSync(readyFile)) {
      const text = fs.readFileSync(readyFile, 'utf8'), m = /request\.auth\.uid in \[([^\]]*)\]/.exec(text);
      sets.push(['the ready-to-paste file', text, m[1].split(',').map(x => x.trim().replace(/'/g, ''))]);
      ok(text.replace(/\r/g, '').replace(m[0], 'request.auth.uid in [__FAMILY_UIDS__]') === template.replace(/\r/g, ''), 'the ready-to-paste file is the template with only the account IDs filled in');
    }
    for (const [label, text, uids] of sets) {
      await wipeAccounts();
      const family = []; for (let k = 0; k < uids.length; k++) family.push(await account(uids[k], `family${k}@example.com`, 'stand-in-pass-' + k));
      const stranger = await account('StrangerAccount0000000000009', 'stranger@example.com', 'stand-in-pass-s');
      await setRules(text || template.replace('__FAMILY_UIDS__', uids.map(u => `'${u}'`).join(', ')));
      total += await ruleCases('signed out', null, false, label);
      total += await ruleCases('a stranger with their own account', stranger.token, false, label);
      for (let k = 0; k < family.length; k++) total += await ruleCases('family account ' + (k + 1), family[k].token, true, label);
    }
    await setRules(openRules);
    total += await ruleCases('signed out', null, true, 'going back to the open rules');
    console.log(`     (${total} rule requests in all)`);

    /* her kind of records pass the locked rules unchanged */
    await wipeAccounts(); await wipe();
    const uids = ['FamilyAccountOne000000000001', 'FamilyAccountTwo000000000002'];
    const one = await account(uids[0], 'one@example.com', 'stand-in-pass-1'), two = await account(uids[1], 'two@example.com', 'stand-in-pass-2');
    await account('StrangerAccount0000000000009', 'stranger@example.com', 'stand-in-pass-s');
    const locked = template.replace('__FAMILY_UIDS__', uids.map(u => `'${u}'`).join(', '));
    await setRules(locked);
    const records = fixture.sessions.map((s, i) => Object.assign({}, s, { id: s.id || 'f' + i }));
    let refused = 0; for (const s of records) { const r = await call('POST', `${DOCS}/sessions?documentId=${s.id}`, { fields: fields(s) }, one.token); if (r.status !== 200) refused++ }
    const p = await call('PATCH', `${DOCS}/profile/laila`, { fields: fields({ avatar: fixture.profile.avatar, topics: ['sub', 'add'], splist: 'u3w1', lists: [], updated: Date.now() - 60000 }) }, one.token);
    ok(!refused && p.status === 200, `all ${records.length} made-up sessions and the profile are accepted from a family account` + (refused || p.status !== 200 ? ` (${refused} refused, profile ${p.status})` : ''));

    /* ---------- 2. the data jobs, signing in as the page's account does ---------- */
    const http = (m, url, body, h) => curlHttp(m, url.replace('https://firestore.googleapis.com/v1/projects/lailas-math-lab', `${FS}/v1/projects/${PROJECT}`).replace('https://identitytoolkit.googleapis.com', AUTH + '/identitytoolkit.googleapis.com'), body, h);
    const job = acc => createClient({ http, env: acc ? { FAMILY_EMAIL: acc.email, FAMILY_PASSWORD: acc.password } : {} });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'labjob-'));
    const refuses = (acc, re) => { try { job(acc).sessions(); return false } catch (e) { return re.test(e.message) } };
    ok(refuses(null, /asks for a sign-in/), 'job without an account: refused, saying what to set');
    ok(refuses({ email: 'stranger@example.com', password: 'stand-in-pass-s' }, /403/) && refuses({ email: one.email, password: 'wrong' }, /sign-in failed/), 'job as a stranger or with a wrong password: refused');
    const m = backup(job(one), dir);
    ok(m.sessions === records.length && m.profile, `nightly backup as a family account saves ${m.sessions} sessions and the profile`);
    await call('DELETE', `${DOCS}/sessions/${records[0].id}`, undefined, 'owner');
    const dry = restore(job(two), dir, {}), done = restore(job(two), dir, { apply: true, profile: true });
    ok(dry.missing === 1 && dry.added === 0 && done.added === 1 && done.profile === 'restored', 'restore works as the other account: shows first, then adds what is missing');
    ok(weekly.report(weekly.fetchAll(job(two)), '2026-11-29').totalSessionsEver === records.length, 'the weekly report reads the whole history');
    fs.rmSync(dir, { recursive: true, force: true });

    /* ---------- 3. the page, signing in by its own form and its own copy of Google's library ---------- */
    const outside = [];
    const pageOptions = port => ({
      port, allowLive: true,
      /* only Google's script host is reachable; every real database and sign-in host is blocked */
      hostRules: 'MAP *.googleapis.com 0.0.0.0, MAP *.firebaseio.com 0.0.0.0, MAP *.google.com 0.0.0.0, MAP *.firebaseapp.com 0.0.0.0',
      /* the one change to the served page: its security policy also lets it reach the stand-ins on this computer */
      rewrite: html => html.replace("connect-src 'self'", `connect-src 'self' ${AUTH} ${FS}`),
      init: `window.__EMU={project:'${PROJECT}',auth:'${AUTH}',db:{host:'127.0.0.1',port:8086}};window.__csp=[];document.addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective+' '+e.blockedURI));if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.setItem('lmath.home','"x"')}`
    });
    B = await openBrowser(pageOptions(8795)); await B.view(900, 1100); await B.go();
    const until = async (b, expr, secs) => { for (let i = 0; i < (secs || 40) * 2; i++) { try { if (await b.ev(expr)) return true } catch (e) { } await sleep(500) } return false };
    ok(await until(B, "S.sync==='signin'"), 'signed out against locked rules, the page says a sign-in is needed');
    ok(await B.ev("['closet','math'].some(v=>{S.view=v;render();return document.body.textContent.includes('Sign in needed')})") && await B.ev("S.view='home';render();!document.getElementById('signEmail')"), 'the label shows on her screens, and no sign-in box on the home screen');
    await B.ev("saveSession({ts:Date.now(),mode:'guided',home:'x',correct:1,total:1,secs:5,stars:6,items:[{t:'sub2',ok:1,h:0}]})"); await sleep(1500);
    const waiting = await B.ev('S.sessions[0].id');
    ok(await B.ev(`pending.has('${waiting}')`), 'practice done before signing in waits on the device');
    const settings = async b => { await b.ev("S.view='parent';S.tab='settings';S.unlocked=false;render()"); await b.ev("document.getElementById('pin').value=String(S.settings.pin);document.querySelector('[data-act=unlock]').click()"); await b.ev("S.tab='settings';render()"); return until(b, "!!document.getElementById('signEmail')||!!document.querySelector('[data-act=famout]')") };
    const parent = async b => { await b.ev("S.view='parent';S.unlocked=false;render()"); return until(b, "!!document.getElementById('signEmail')||!!document.querySelector('[data-act=famout]')") };
    const signIn = async (b, email, password) => { await b.ev(`(()=>{document.getElementById('signEmail').value=${JSON.stringify(email)};document.getElementById('signPass').value=${JSON.stringify(password)};document.querySelector('[data-act=famsign]').click()})()`) };
    const reloaded = async b => { await sleep(2500); await until(b, "typeof S==='object'&&typeof initDb==='function'&&!!db") };
    ok(await parent(B) && await B.ev("!!document.getElementById('signEmail')&&!document.getElementById('examLen')"), 'the Parent area asks for sign-in with no PIN, and settings stay locked');
    await B.shot(path.join(shots, 'parent-sign-in.png'));
    await signIn(B, one.email, 'not-the-password');
    ok(await until(B, "S.signMsg==='That email or password is not right.'"), 'a wrong password gets the plain message from the real library');
    await B.shot(path.join(shots, 'wrong-password.png'));
    await signIn(B, 'stranger@example.com', 'stand-in-pass-s'); await reloaded(B);
    ok(await until(B, "S.sync==='signin'&&!!db.user()"), 'a stranger can sign in to their own account but gets nothing');
    await parent(B);
    ok(await B.ev("document.body.textContent.includes('This account cannot open the family history')"), 'and is told so');
    await B.ev("document.querySelector('[data-act=famout]').click()"); await reloaded(B);
    ok(await until(B, "S.sync==='signin'&&!db.user()"), 'that account can be signed out with no PIN');
    await parent(B); await signIn(B, '  ' + one.email + ' ', one.password); await reloaded(B);
    ok(await until(B, "S.sync==='live'"), 'family account 1 signs in and the page says Synced');
    ok(await until(B, `S.sessions.length===${records.length + 1}&&!pending.has('${waiting}')`), `the whole history arrives (${records.length}) and the waiting practice is sent`);
    const there = await call('GET', `${DOCS}/sessions/${waiting}`, undefined, 'owner');
    ok(there.status === 200 && there.json.fields.stars.integerValue === '6', 'it is in the database as the page sent it');
    await B.ev("S.view='parent';S.unlocked=false;render()");
    ok(await B.ev("!document.getElementById('signEmail')&&!document.querySelector('[data-act=famout]')&&!!document.getElementById('pin')"), 'a signed-in device shows only the PIN');
    await settings(B); await B.shot(path.join(shots, 'signed-in.png'));
    await B.go(); ok(await until(B, "S.sync==='live'&&!!db.user()"), 'after closing and reopening, the device is still signed in');
    await B.ev("(()=>{const a=getAv();a.head='gradcap';store.set('lmath.avatar',a);touchProfile()})()");
    let saved; for (let i = 0; i < 20; i++) { await sleep(500); saved = await call('GET', `${DOCS}/profile/laila`, undefined, 'owner'); if (saved.json.fields.avatar.mapValue.fields.head.stringValue === 'gradcap') break }
    ok(saved.json.fields.avatar.mapValue.fields.head.stringValue === 'gradcap', 'a settings change is saved under the locked rules');
    const hits = B.requests.map(r => r.url).filter(u => /^https:\/\/[^/]*(firestore|identitytoolkit|securetoken)\.googleapis\.com/.test(u));
    outside.push(...hits);
    const errorsA = B.logs.filter(l => /Content Security Policy|EXC:/.test(l)), cspA = await B.ev('__csp');
    B.close(); await sleep(1500);

    B = await openBrowser(pageOptions(8796)); await B.view(900, 1100); await B.go();
    ok(await until(B, "S.sync==='signin'"), 'a second device starts signed out');
    await parent(B); await signIn(B, two.email, two.password); await reloaded(B);
    ok(await until(B, `S.sync==='live'&&S.sessions.length===${records.length + 1}&&getAv().head==='gradcap'`), 'family account 2 signs in once and gets the history and the change from the first');
    await sleep(3000);
    ok((await call('GET', `${DOCS}/profile/laila`, undefined, 'owner')).json.fields.avatar.mapValue.fields.head.stringValue === 'gradcap', 'the new device does not overwrite the shared settings');
    outside.push(...B.requests.map(r => r.url).filter(u => /^https:\/\/[^/]*(firestore|identitytoolkit|securetoken)\.googleapis\.com/.test(u)));
    const cspB = await B.ev('__csp'), errorsB = B.logs.filter(l => /Content Security Policy|EXC:/.test(l));
    await setRules(openRules);
    await settings(B); await B.ev("document.querySelector('[data-act=famout]').click()"); await reloaded(B);
    ok(await until(B, "S.sync==='live'&&!db.user()"), 'going back to the open rules, a signed-out device syncs again');
    ok(!outside.length, 'nothing went to the real database or sign-in service' + (outside.length ? ': ' + outside[0] : ''));
    const csp = [...cspA, ...cspB, ...errorsA, ...errorsB];
    ok(!csp.length, 'the security policy blocked nothing the page needs' + (csp.length ? ': ' + csp.slice(0, 3).join(' | ') : ''));
    console.log('screenshots in', shots);
  } catch (e) { fail++; console.log('FAIL ' + (e.stack || e.message)) }
  if (B) B.close();
  emu.stop();
  console.log(fail ? fail + ' FAILED' : `ALL PASSED (${count} checks)`);
  setTimeout(() => process.exit(fail ? 1 : 0), 1500);
})();
