// Put things back from a backup. It only SHOWS what it would do unless --apply is given.
//   node restore.js BACKUP_FOLDER                     what is missing
//   node restore.js BACKUP_FOLDER --apply             add the missing sessions
//   node restore.js BACKUP_FOLDER --profile --apply   also put the saved profile back
// THIS CHANGES THE CHILD'S REAL DATA: the owner decides. It never deletes or changes a session. Restoring the profile
// replaces the look, room, topics and word lists with the saved ones, and stamps them as the newest change.
// Once the rules are locked, set FAMILY_EMAIL and FAMILY_PASSWORD first.
'use strict';
const fs = require('fs'), path = require('path');
const { createClient } = require('./firestore.js');

function restore(client, dir, opt) {
  const now = opt.now || Date.now(), saved = JSON.parse(fs.readFileSync(path.join(dir, 'sessions.json'), 'utf8'));
  const have = new Set(client.sessions().map(s => s.id)), missing = saved.filter(s => !have.has(s.id));
  const out = { saved: saved.length, missing: missing.length, added: 0, profile: 'unchanged' };
  if (opt.apply) missing.forEach(s => { if (client.createSession(s)) out.added++ });
  if (opt.profile) {
    const p = JSON.parse(fs.readFileSync(path.join(dir, 'profile.json'), 'utf8'));
    p.updated = { integerValue: String(now) };
    if (opt.apply) { client.saveProfile(p); out.profile = 'restored' } else out.profile = 'would be restored';
  }
  return out;
}
module.exports = { restore };
if (require.main === module) {
  const args = process.argv.slice(2), dir = args.find(a => !a.startsWith('--')), apply = args.includes('--apply');
  try {
    if (!dir) throw new Error('usage: node restore.js BACKUP_FOLDER [--profile] [--apply]');
    const r = restore(createClient(), dir, { apply, profile: args.includes('--profile') });
    console.log(`${apply ? 'DONE' : 'DRY RUN (nothing written)'}: ${r.saved} session(s) in the backup, ${r.missing} missing from the database, ${r.added} added. Profile: ${r.profile}.`);
  } catch (e) { console.error('RESTORE FAILED: ' + e.message); process.exit(1) }
}
