// Full copy of the practice history and profile. READ-ONLY on the database.
//   node backup.js OUTPUT_FOLDER        (FAMILY_EMAIL and FAMILY_PASSWORD in the environment once the rules are locked)
// Writes sessions.json, profile.json and meta.json. The history is add-only, so a copy with fewer sessions than the
// last one means something went wrong: the good copy is kept, the new one is set aside and the run fails.
// The output holds a child's data: keep it somewhere private, never in the public repository.
'use strict';
const fs = require('fs'), path = require('path');
const { createClient } = require('./firestore.js');
/* one session or setting per line, in a fixed order, so the history of the files shows what changed */
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => (o[k] = sorted(v[k]), o), {}) : v;
const lines = list => '[\n' + list.map(x => JSON.stringify(sorted(x))).join(',\n') + '\n]\n';
const read = f => {
  if (!fs.existsSync(f)) return null;
  try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { throw new Error('the last backup file is damaged (' + path.basename(f) + '); nothing was replaced') }
};

function backup(client, dir, now) {
  fs.mkdirSync(dir, { recursive: true });
  const at = (now || new Date()).toISOString(), sessions = client.sessions(), profile = client.profile();
  const before = read(path.join(dir, 'sessions.json')) || [], have = new Set(sessions.map(s => s.id));
  const lost = before.filter(s => !have.has(s.id));
  const noProfile = !profile && fs.existsSync(path.join(dir, 'profile.json'));
  if (!sessions.length || lost.length || noProfile) {
    if (sessions.length) fs.writeFileSync(path.join(dir, 'suspect-sessions-' + at.slice(0, 10) + '.json'), lines(sessions));
    throw new Error(!sessions.length ? 'the database returned no sessions; any good backup was kept'
      : lost.length ? `${lost.length} session(s) in the last backup are missing from the database; the good backup was kept`
        : 'the profile is missing; the good backup was kept');
  }
  fs.writeFileSync(path.join(dir, 'sessions.json'), lines(sessions));
  if (profile) fs.writeFileSync(path.join(dir, 'profile.json'), JSON.stringify(sorted(profile), null, 1) + '\n');
  const meta = { at, sessions: sessions.length, added: sessions.length - before.length, profile: !!profile };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 1) + '\n');
  return meta;
}
module.exports = { backup };
if (require.main === module) {
  try {
    const dir = process.argv[2];
    if (!dir) throw new Error('usage: node backup.js OUTPUT_FOLDER');
    const m = backup(createClient(), dir);
    console.log(`backed up ${m.sessions} sessions (${m.added} new), profile ${m.profile ? 'yes' : 'none yet'}`);
  } catch (e) { console.error('BACKUP FAILED: ' + e.message); process.exit(1) }
}
