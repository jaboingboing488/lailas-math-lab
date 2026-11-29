// A small client for the practice database, used by the report, backup and restore jobs. Needs Node 18+ and curl.
// The family sign-in (FAMILY_EMAIL, FAMILY_PASSWORD) is given at run time and is never stored in a repository.
'use strict';
const { execFileSync } = require('child_process');
const PROJECT = 'lailas-math-lab';
const API_KEY = 'AIzaSyBAAlH6P0UmkgMhB1FDXyLNZHQTO-XpKzk';          // public web key, the same one the page carries
const SITE = 'https://jaboingboing488.github.io/lailas-math-lab/';  // sent as the referrer, which the web key may require
const ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const SIGN_IN = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=';

/* curl follows the proxy settings of sandboxes and servers; secrets go in on stdin, never on the command line */
function curlHttp(method, url, body, headers) {
  const cfg = [`url = "${url}"`, `request = "${method}"`, ...Object.entries(headers || {}).map(([k, v]) => `header = "${k}: ${v}"`)];
  if (body !== undefined) cfg.push('header = "content-type: application/json"', `data = ${JSON.stringify(JSON.stringify(body))}`);
  const out = execFileSync('curl', ['-sS', '--max-time', '60', '-w', '\n%{http_code}', '-K', '-'], { input: cfg.join('\n'), maxBuffer: 200 * 1024 * 1024 }).toString();
  const cut = out.lastIndexOf('\n'), status = Number(out.slice(cut + 1)), text = out.slice(0, cut);
  let json = null; try { json = JSON.parse(text) } catch (e) { }
  return { status, json, text };
}

/* opt.http and opt.env stand in for the network and the environment in tests */
function createClient(opt) {
  opt = opt || {};
  const http = opt.http || curlHttp, env = opt.env || process.env;
  let token;
  /* sign in only when an account is configured (needed once the locked rules are published) */
  function headers() {
    if (token === undefined) {
      const email = String(env.FAMILY_EMAIL || '').trim(), password = String(env.FAMILY_PASSWORD || '');
      if (!email !== !password) throw new Error('set both FAMILY_EMAIL and FAMILY_PASSWORD, or neither');
      if (email) {
        const r = http('POST', SIGN_IN + API_KEY, { email, password, returnSecureToken: true }, { Referer: SITE });
        if (r.status !== 200 || !r.json || !r.json.idToken) throw new Error('sign-in failed: ' + ((r.json && r.json.error && r.json.error.message) || r.status));
        token = r.json.idToken;
      } else token = '';
    }
    return token ? { Authorization: 'Bearer ' + token, Referer: SITE } : { Referer: SITE };
  }
  const fail = (what, r) => {
    const e = r.json && (r.json.error || (r.json[0] && r.json[0].error));
    throw new Error(what + ' failed: ' + r.status + ' ' + ((e && e.message) || '') + (r.status === 403 && !token ? ' (the database asks for a sign-in: set FAMILY_EMAIL and FAMILY_PASSWORD)' : ''));
  };
  return {
    /* every session as stored (typed values kept, so a restore can send them back unchanged), oldest first */
    sessions() {
      const out = []; let after = null;
      for (; ;) {
        const q = { from: [{ collectionId: 'sessions' }], orderBy: [{ field: { fieldPath: 'ts' }, direction: 'ASCENDING' }, { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }], limit: 500 };
        if (after) q.startAt = { before: false, values: [after.fields.ts, { referenceValue: after.name }] };
        const r = http('POST', ROOT + ':runQuery', { structuredQuery: q }, headers());
        if (r.status !== 200 || !Array.isArray(r.json)) fail('reading sessions', r);
        const docs = r.json.filter(x => x.document).map(x => x.document);
        docs.forEach(d => out.push({ id: d.name.split('/').pop(), fields: d.fields }));
        if (docs.length < 500) return out;
        after = docs[docs.length - 1];
      }
    },
    /* null when there is no profile yet */
    profile() {
      const r = http('GET', ROOT + '/profile/laila', undefined, headers());
      if (r.status === 404) return null;
      if (r.status !== 200 || !r.json) fail('reading the profile', r);
      return r.json.fields || {};
    },
    createSession(s) {
      const r = http('POST', ROOT + '/sessions?documentId=' + encodeURIComponent(s.id), { fields: s.fields }, headers());
      if (r.status === 409) return false;
      if (r.status !== 200) fail('adding session ' + s.id, r);
      return true;
    },
    saveProfile(fields) { const r = http('PATCH', ROOT + '/profile/laila', { fields }, headers()); if (r.status !== 200) fail('saving the profile', r) }
  };
}
module.exports = { createClient, curlHttp, PROJECT, SITE, API_KEY, ROOT };
