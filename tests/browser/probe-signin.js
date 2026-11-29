/* Sends a sign-in exactly as the published page would, to Google's real sign-in service, with an account that does not
   exist. It answers: does the web key accept the page's request, and is email sign-in switched on?
       node tests/browser/probe-signin.js
   The files here are served to the browser under the site's real address, so the origin, referrer rules and security
   policy are the real ones. The database and the published site are blocked; no account or record is touched. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), open = require('./chrome.js');
const root = path.join(__dirname, '..', '..'), SITE = 'https://jaboingboing488.github.io/lailas-math-lab/';
const { curlHttp, API_KEY } = require(path.join(root, 'tools', 'firestore.js'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const EMAIL = 'probe-' + crypto.randomBytes(6).toString('hex') + '@example.com', PASSWORD = crypto.randomBytes(18).toString('base64');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };
(async () => {
  const sent = {}, answers = {}, extra = {};
  const B = await open({
    port: 8797,
    hostRules: 'MAP firestore.googleapis.com 0.0.0.0, MAP *.firebaseio.com 0.0.0.0, MAP jaboingboing488.github.io 0.0.0.0',
    onEvent: async (d, send) => {
      if (d.method === 'Fetch.requestPaused') {
        const u = new URL(d.params.request.url);
        if (u.hostname === 'firestore.googleapis.com') return send('Fetch.failRequest', { requestId: d.params.requestId, errorReason: 'BlockedByClient' });
        let name = decodeURIComponent(u.pathname.replace('/lailas-math-lab/', '')) || 'index.html';
        const file = path.join(root, name);
        if (name === 'sw.js' || !path.resolve(file).startsWith(path.resolve(root)) || !fs.existsSync(file)) return send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 404 });
        return send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: MIME[path.extname(name)] || 'application/octet-stream' }], body: fs.readFileSync(file).toString('base64') });
      }
      const p = d.params;
      if (d.method === 'Network.requestWillBeSent' && /identitytoolkit|securetoken/.test(p.request.url) && p.request.method === 'POST') sent[p.requestId] = { url: p.request.url.split('?')[0], headers: p.request.headers };
      if (d.method === 'Network.requestWillBeSentExtraInfo') extra[p.requestId] = p.headers;
      if (d.method === 'Network.loadingFinished' && sent[p.requestId]) { const r = await send('Network.getResponseBody', { requestId: p.requestId }); answers[p.requestId] = r.result && r.result.body }
    }
  });
  try {
    await B.send('Fetch.enable', { patterns: [{ urlPattern: 'https://jaboingboing488.github.io/*' }, { urlPattern: 'https://firestore.googleapis.com/*' }] });
    await B.send('Network.setBlockedURLs', { urls: ['*firestore.googleapis.com*'] });
    /* an ordinary browser's name, so the page does not switch its cloud off; the database stays blocked above */
    const v = (await B.send('Browser.getVersion')).result;
    await B.send('Network.setUserAgentOverride', { userAgent: v.userAgent.replace('HeadlessChrome', 'Chrome') });
    await B.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__csp=[];document.addEventListener('securitypolicyviolation',e=>__csp.push(e.violatedDirective+' '+e.blockedURI))" });
    await B.send('Page.navigate', { url: SITE });
    const until = async (e, secs) => { for (let i = 0; i < secs * 2; i++) { try { if (await B.ev(e)) return true } catch (x) { } await sleep(500) } return false };
    ok(await until("location.href.startsWith('" + SITE + "')&&typeof S==='object'&&!!db&&db.canSignIn", 60), 'the page loads under its real address with Google\'s sign-in library');
    if (await B.ev('S.sync') === 'live') throw new Error('STOP: the database is reachable');
    await B.ev("S.home='x';S.view='parent';S.tab='settings';S.unlocked=true;render()");
    await until("!!document.getElementById('signEmail')", 20);
    await B.ev(`(()=>{document.getElementById('signEmail').value=${JSON.stringify(EMAIL)};document.getElementById('signPass').value=${JSON.stringify(PASSWORD)};document.querySelector('[data-act=famsign]').click()})()`);
    await until("!!S.signMsg&&S.signMsg!=='Signing in...'", 40); await sleep(1500);
    const id = Object.keys(sent).find(k => /signInWithPassword/.test(sent[k].url));
    ok(!!id, 'the page sends the request');
    if (id) {
      const h = Object.assign({}, sent[id].headers, extra[id]), get = n => h[Object.keys(h).find(k => k.toLowerCase() === n)];
      console.log('     page sends   Origin: ' + get('origin') + '   Referer: ' + (get('referer') || '(none)'));
      let a = {}; try { a = JSON.parse(answers[id]) } catch (e) { }
      const msg = (a.error && a.error.message) || (a.idToken ? 'signed in?!' : 'no answer');
      console.log('     the service answers: ' + msg);
      console.log('     the page shows: ' + await B.ev('S.signMsg'));
      ok(/INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD/.test(msg), 'the key accepts the page\'s sign-in and email sign-in is on (only the made-up account is refused)');
    }
    ok(await B.ev('S.sync') !== 'live', 'the database stayed blocked');
    const csp = await B.ev('__csp');
    ok(!csp.filter(x => !/firestore/.test(x)).length, 'the security policy blocked nothing' + (csp.length ? ': ' + csp.slice(0, 3).join(' | ') : ''));
    /* the sign-in is later renewed by a second service; the page's requests carry the same headers */
    const renew = curlHttp('POST', 'https://securetoken.googleapis.com/v1/token?key=' + API_KEY, { grant_type: 'refresh_token', refresh_token: 'made-up' }, { Origin: 'https://jaboingboing488.github.io' });
    const r = (renew.json && renew.json.error && renew.json.error.message) || renew.status;
    console.log('     renewal, sent with the page\'s headers: ' + r);
    ok(/INVALID_REFRESH_TOKEN/.test(String(r)), 'the key accepts renewing a sign-in');
    /* the data jobs send the site as referrer instead */
    const job = curlHttp('POST', 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + API_KEY, { email: EMAIL, password: PASSWORD, returnSecureToken: true }, { Referer: SITE });
    const j = (job.json && job.json.error && job.json.error.message) || job.status;
    console.log('     data jobs, sent with the site as referrer: ' + j);
    ok(/INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD/.test(String(j)), 'the key accepts the data jobs\' sign-in');
    /* the page now sends no referrer anywhere: does the key still accept it for the database? A place the rules close to
       everyone is asked, so no record is read: "permission" means the key was accepted */
    const db = curlHttp('GET', 'https://firestore.googleapis.com/v1/projects/lailas-math-lab/databases/(default)/documents/probe/none?key=' + API_KEY, undefined, { Origin: 'https://jaboingboing488.github.io' });
    const d = (db.json && db.json.error && db.json.error.message) || db.status;
    console.log('     database, no referrer, closed place: ' + db.status + ' ' + d);
    ok(db.status === 403 && /insufficient permissions/i.test(String(d)), 'the key accepts database requests that carry no referrer');
  } catch (e) { fail++; console.log('FAIL ' + e.message) }
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
  B.close(); setTimeout(() => process.exit(fail ? 1 : 0), 1200);
})();
