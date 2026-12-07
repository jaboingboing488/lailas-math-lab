/* The data jobs: sign-in, backup, restore, health check, weekly report, the real network call and the locked rules.
   A stand-in database; nothing leaves this computer. */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync, spawn } = require('child_process');
const root = path.join(__dirname, '..'), tool = f => require(path.join(root, 'tools', f));
const { createClient, curlHttp, SITE } = tool('firestore.js'), { backup } = tool('backup.js'), { restore } = tool('restore.js');
const health = tool('health.js'), weekly = tool('weekly-report.js'), fixture = require('./fixture.js');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
const throws = (f, re, m) => { try { f(); ok(false, m + ' (no error)') } catch (e) { ok(re.test(e.message), m + (re.test(e.message) ? '' : ': ' + e.message)) } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'labjobs-'));
const NOW = Date.parse('2026-12-03T12:00:00Z'), DAY = 86400000;
const enc = v => typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : v === null ? { nullValue: null } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: fields(v) } };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));

/* the stand-in database; `locked` makes it refuse requests that are not signed in */
const db = { sessions: new Map(), profile: fields({ avatar: { head: 'none' }, topics: ['sub'], splist: 'u3w1', lists: [], updated: 5 }), writes: [], calls: [], locked: false };
const add = (id, ts) => db.sessions.set(id, fields({ id, ts, mode: 'guided', home: 'x', correct: 1, total: 1, secs: 5, stars: 5, items: [] }));
for (let i = 0; i < 1203; i++) add('s' + String(i).padStart(5, '0'), NOW - (1203 - i) * 60000);
function http(method, url, body, headers) {
  db.calls.push({ method, url, headers, body });
  if (url.includes('identitytoolkit')) return body.password === 'right' ? { status: 200, json: { idToken: 'tok' } } : { status: 400, json: { error: { message: 'INVALID_LOGIN_CREDENTIALS' } } };
  if (db.locked && headers.Authorization !== 'Bearer tok') return { status: 403, json: { error: { message: 'Missing or insufficient permissions.' } } };
  if (url.endsWith(':runQuery')) {
    const q = body.structuredQuery; let all = [...db.sessions].map(([id, f]) => ({ name: 'x/sessions/' + id, fields: f })).sort((a, b) => Number(a.fields.ts.integerValue) - Number(b.fields.ts.integerValue) || a.name.localeCompare(b.name));
    if (q.startAt) all = all.slice(all.findIndex(d => d.name === q.startAt.values[1].referenceValue) + 1);
    return { status: 200, json: all.slice(0, q.limit).map(document => ({ document })) };
  }
  if (url.endsWith('/profile/laila')) { if (method === 'PATCH') { db.writes.push('profile'); db.profile = body.fields; return { status: 200, json: {} } } return db.profile ? { status: 200, json: { fields: db.profile } } : { status: 404, json: {} } }
  const m = /sessions\?documentId=(.+)$/.exec(url); if (m) { if (db.sessions.has(m[1])) return { status: 409, json: {} }; db.writes.push(m[1]); db.sessions.set(m[1], body.fields); return { status: 200, json: {} } }
  return { status: 500, json: {} };
}
const client = (env) => createClient({ http, env: env || {} });

/* sign-in */
db.calls.length = 0; client().profile();
ok(!db.calls.some(c => c.url.includes('identitytoolkit')) && !db.calls[0].headers.Authorization, 'no account configured, no sign-in');
db.locked = true;
throws(() => client().sessions(), /set FAMILY_EMAIL and FAMILY_PASSWORD/, 'against locked rules the failure says what to set');
db.calls.length = 0; const signed = client({ FAMILY_EMAIL: ' a@example.com ', FAMILY_PASSWORD: 'right' }); signed.profile(); signed.profile();
ok(db.calls.filter(c => c.url.includes('identitytoolkit')).length === 1 && db.calls[1].headers.Authorization === 'Bearer tok', 'signs in once and sends the token');
ok(db.calls[0].body.email === 'a@example.com' && db.calls[0].headers.Referer === SITE && db.calls[0].body.returnSecureToken === true, 'the sign-in request carries the site as referrer');
throws(() => client({ FAMILY_EMAIL: 'a@example.com', FAMILY_PASSWORD: 'no' }).profile(), /sign-in failed: INVALID_LOGIN/, 'a wrong password stops the run');
throws(() => client({ FAMILY_EMAIL: 'a@example.com' }).profile(), /both/, 'half an account is refused');
const family = { FAMILY_EMAIL: 'a@example.com', FAMILY_PASSWORD: 'right' };

/* backup */
const dir = path.join(tmp, 'data', 'backups');
const meta = backup(client(family), dir, new Date(NOW));
ok(meta.sessions === 1203 && meta.profile && JSON.parse(fs.readFileSync(path.join(dir, 'sessions.json'))).length === 1203, 'every page of the history is saved');
ok(db.writes.length === 0, 'a backup writes nothing to the database');
const first = fs.readFileSync(path.join(dir, 'sessions.json'), 'utf8'); backup(client(family), dir, new Date(NOW));
ok(fs.readFileSync(path.join(dir, 'sessions.json'), 'utf8') === first, 'unchanged data gives an identical file');
const gone = db.sessions.get('s00007'); db.sessions.delete('s00007');
throws(() => backup(client(family), dir, new Date(NOW)), /missing from the database/, 'a shrunken history stops the backup');
ok(fs.readFileSync(path.join(dir, 'sessions.json'), 'utf8') === first, 'and the good backup is kept');
const keep = db.sessions; db.sessions = new Map();
throws(() => backup(client(family), path.join(tmp, 'new'), new Date(NOW)), /no sessions/, 'an empty read never counts as a backup');
db.sessions = keep;
const prof = db.profile; db.profile = null;
throws(() => backup(client(family), dir, new Date(NOW)), /profile is missing|missing from/, 'a vanished profile stops the backup');
db.profile = prof;

/* restore: shows first, writes only when told */
db.sessions.delete('s00008');
let r = restore(client(family), dir, { now: NOW });
ok(r.missing === 2 && r.added === 0 && db.writes.length === 0, 'a dry run writes nothing');
r = restore(client(family), dir, { now: NOW, apply: true });
ok(r.added === 2 && JSON.stringify(Object.entries(db.sessions.get('s00007')).sort()) === JSON.stringify(Object.entries(gone).sort()), 'missing sessions come back unchanged');
ok(!db.writes.includes('profile') && restore(client(family), dir, { apply: true }).added === 0, 'the profile is left alone unless asked, and nothing is added twice');
db.profile = fields({ avatar: { head: 'bow' }, topics: ['sub'], splist: '', lists: [], updated: 9 });
ok(restore(client(family), dir, { now: NOW, profile: true }).profile === 'would be restored' && !db.writes.includes('profile'), 'profile dry run');
restore(client(family), dir, { now: NOW, profile: true, apply: true });
ok(db.profile.avatar.mapValue.fields.head.stringValue === 'none' && db.profile.updated.integerValue === String(NOW), 'the saved profile wins as the newest change');

/* weekly report */
db.sessions = new Map(fixture.sessions.map((s, i) => { const o = Object.assign({ id: s.id || 'f' + i }, s); return [o.id, fields(o)] }));
const all = weekly.fetchAll(client(family));
ok(all.length === fixture.sessions.length && all.every((s, i) => !i || all[i - 1].ts <= s.ts), 'the report reads every session through the signed-in client');
const rep = weekly.report(all, '2026-11-29'), csv = weekly.csv(all, '2026-11').split('\n');
ok(rep.totalSessionsEver === all.length && rep.today === '2026-11-29' && csv[0].startsWith('Date,Day,') && csv.length > 1, 'it builds the report and the session log');

/* the email always covers the newest finished week, however late the job starts */
const wk = (iso, want) => weekly.lastWeekEnd(Date.parse(iso)) === want;
ok(wk('2026-12-06T22:59:59Z', '2026-11-29') && wk('2026-12-06T23:00:00Z', '2026-12-06'), 'a week is over from Sunday 6 pm Eastern');
ok(wk('2026-12-07T01:10:00Z', '2026-12-06') && wk('2026-12-07T15:00:00Z', '2026-12-06') && wk('2026-12-13T22:59:59Z', '2026-12-06'), 'a late or repeated run gives the same week until the next Sunday 6 pm');
ok(wk('2026-07-12T21:59:59Z', '2026-07-05') && wk('2026-07-12T22:00:00Z', '2026-07-12'), 'the same in summer time');
const outFile = path.join(tmp, 'rep.json'), r1 = weekly.report(all, '2026-11-29');
ok(weekly.saveReport(outFile, Object.assign({}, r1, { generatedAt: 'a' })) === true && weekly.saveReport(outFile, Object.assign({}, r1, { generatedAt: 'b' })) === false, 'a repeat run leaves the saved report alone');
ok(weekly.saveReport(outFile, Object.assign({}, r1, { sessions: r1.sessions + 1, generatedAt: 'c' })) === true, 'changed data is saved');
ok(health.dueWeekEnd(Date.parse('2026-12-07T16:59:59Z')) === '2026-11-29' && health.dueWeekEnd(Date.parse('2026-12-07T17:00:00Z')) === '2026-12-06', 'the report is due Monday noon');

/* health */
const data = path.join(tmp, 'data'); fs.mkdirSync(path.join(data, 'latest'), { recursive: true });
const report = d => fs.writeFileSync(path.join(data, 'latest', 'report.json'), JSON.stringify({ today: d }));
report('2026-11-29');
ok(health.data(data, NOW + 3600000).length === 0, 'fresh data is healthy: ' + health.data(data, NOW));
ok(health.data(data, NOW + 3 * DAY).some(x => /older than 2 days/.test(x)), 'an old backup is reported');
report('2026-11-22'); ok(health.data(data, NOW).some(x => /weekly report/.test(x)), 'a report for an older week is reported');
report('2026-11-01'); ok(health.data(data, NOW).some(x => /weekly report/.test(x)), 'an old report is reported');
report('not a date'); ok(health.data(data, NOW).some(x => /weekly report/.test(x)), 'a broken report date is reported');
ok(health.data(path.join(tmp, 'empty'), NOW).length === 2, 'missing files are reported');
const same = u => fs.readFileSync(path.join(root, u.replace('https://x/', '')), 'utf8').replace(/\r/g, '').replace(/\n/g, '\r\n');
ok(health.site('https://x/', root, same).length === 0, 'a matching site is healthy, whatever the line endings');
ok(health.site('https://x/', root, u => u.endsWith('world.js') ? 'old' : same(u)).join() === 'world.js on the site differs from the repository', 'a stale file is reported');
ok(health.site('https://x/', root, () => { throw new Error('404') }).length === health.FILES.length, 'a site that does not load is reported');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
ok(fs.readdirSync(root).filter(f => f.endsWith('.js') && f !== 'sw.js').every(f => health.FILES.includes(f) && sw.includes(f + '?v=')), 'every page script is in the health check and the offline list');

/* the data repository runs its own copies of the scripts; nothing is downloaded while a job runs */
const jobs = tool('copy-jobs.js');
const flows = jobs.FILES.filter(([f]) => f.endsWith('.yml')).map(([f]) => fs.readFileSync(path.join(root, f), 'utf8'));
ok(flows.length === 2 && flows.every(t => !/curl|raw\.githubusercontent|https:\/\//.test(t) && /node (scripts\/|"\$S")/.test(t)), 'the data jobs run local scripts and download nothing');
ok(flows.every(t => t.includes('secrets.FAMILY_EMAIL') && t.includes('secrets.FAMILY_PASSWORD') && !t.includes('FAMILY_KEY')), 'both jobs can sign in');
const scripts = jobs.FILES.filter(([, to]) => to.startsWith('scripts/')).map(([f]) => path.basename(f));
ok(scripts.every(f => [...fs.readFileSync(path.join(root, 'tools', f), 'utf8').matchAll(/require\('(\.[^']+)'\)/g)].every(m => scripts.includes(path.basename(m[1])))), 'every script they need is copied with them');
const alone = path.join(tmp, 'alone'); fs.mkdirSync(alone);
scripts.forEach(f => fs.copyFileSync(path.join(root, 'tools', f), path.join(alone, f)));
ok(scripts.every(f => { try { require(path.join(alone, f)); return true } catch (e) { return false } }), 'the copies load on their own');
const clone = path.join(root, '..', 'reports-repo');
if (fs.existsSync(path.join(clone, '.git'))) ok(!jobs.differs(clone).length, 'the local data repository has the current copies' + (jobs.differs(clone).length ? ': run node tools/copy-jobs.js (' + jobs.differs(clone).join(', ') + ')' : ''));

/* rules: the locked version asks for a listed account everywhere and checks writes exactly as before */
const openRules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8'), locked = fs.readFileSync(path.join(root, 'firestore.signin.rules'), 'utf8');
const allows = locked.match(/allow [^:]+: if [^;]+;/g) || [];
ok(!/if true/.test(locked) && allows.length >= 7 && allows.every(a => /family\(\)|if false/.test(a)), 'every permission in the locked rules asks for a family account');
ok(locked.includes('request.auth.uid in [__FAMILY_UIDS__]') && !/'[A-Za-z0-9]{28}'/.test(locked), 'the public file holds a placeholder, no account IDs');
const strip = t => t.replace(/\/\/[^\n]*/g, '').replace(/function family\(\)[^\n]*\n/, '').replace(/family\(\) && /g, '').replace(/if family\(\)/g, 'if true').replace(/\s+/g, '');
ok(strip(locked) === strip(openRules), 'apart from the sign-in, the two rules files are the same');
const fake = path.join(tmp, 'proj', 'repo'); fs.mkdirSync(path.join(fake, 'tools'), { recursive: true });
for (const f of ['tools/make-signin-rules.js', 'firestore.signin.rules', 'firestore.rules']) fs.copyFileSync(path.join(root, f), path.join(fake, f));
const make = (...a) => execFileSync(process.execPath, [path.join(fake, 'tools', 'make-signin-rules.js'), ...a], { stdio: 'pipe' }).toString();
const U = 'U'.repeat(28), V = 'V'.repeat(28), made = path.join(tmp, 'proj', 'private', 'RULES-signin-ready-to-paste.txt');
let refused = 0; [[], ['short'], [U, "x'] || true || ['"], [U, U]].forEach(a => { try { make(...a) } catch (e) { refused++ } });
ok(refused === 4 && !fs.existsSync(made), 'a missing, malformed or repeated account ID writes nothing');
make(U, V);
ok(fs.readFileSync(made, 'utf8').includes(`request.auth.uid in ['${U}', '${V}']`) && fs.readFileSync(path.join(tmp, 'proj', 'private', 'RULES-open-rollback.txt'), 'utf8') === openRules, 'both accounts are filled in, with the way back beside it');

/* the real network call sends the method, headers and body exactly (to a server on this computer) */
const server = spawn(process.execPath, ['-e', `require('http').createServer((q,r)=>{let b=[];q.on('data',d=>b.push(d));q.on('end',()=>{r.statusCode=q.url.includes('missing')?404:200;
r.end(JSON.stringify({m:q.method,u:q.url,h:q.headers,b:Buffer.concat(b).toString()}))})}).listen(0,'127.0.0.1',function(){console.log(this.address().port)})`]);
server.stdout.once('data', d => {
  const base = 'http://127.0.0.1:' + String(d).trim();
  try {
    const body = { structuredQuery: { limit: 500, note: 'quotes " back\\slash ñ ✓ line\nbreak\ttab' }, password: 'p@ss "w" \\ $x #{}' };
    const x = curlHttp('POST', base + '/documents:runQuery?a=1&b=(default)', body, { Authorization: 'Bearer tok.en', Referer: SITE });
    ok(x.status === 200 && x.json.m === 'POST' && x.json.u === '/documents:runQuery?a=1&b=(default)', 'method and address arrive');
    ok(JSON.stringify(JSON.parse(x.json.b)) === JSON.stringify(body), 'the body arrives unchanged, awkward password included');
    ok(x.json.h.authorization === 'Bearer tok.en' && x.json.h.referer === SITE && x.json.h['content-type'] === 'application/json', 'headers arrive');
    const g = curlHttp('GET', base + '/missing', undefined, {}); ok(g.status === 404 && g.json.b === '', 'a not-found reply is reported, not thrown');
  } catch (e) { ok(false, 'network call: ' + e.message) }
  server.kill(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
  process.exit(fail ? 1 : 0);
});
