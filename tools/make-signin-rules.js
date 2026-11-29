// Make the ready-to-paste locked database rules.     node tools/make-signin-rules.js UID [UID ...]
// One user ID for each family account (Firebase console > Authentication > Users > User UID).
// Writes ../private/RULES-signin-ready-to-paste.txt and, to go back, ../private/RULES-open-rollback.txt.
// Nothing is written inside the repository. It does not touch the database: the owner pastes and publishes.
'use strict';
const fs = require('fs'), path = require('path');
const repo = path.join(__dirname, '..'), out = path.join(repo, '..', 'private');
const uids = process.argv.slice(2);
if (!uids.length || uids.length > 10 || !uids.every(u => /^[A-Za-z0-9]{20,64}$/.test(u)) || new Set(uids).size !== uids.length) {
  console.error('Give each family account user ID once (letters and digits only). Nothing was written.');
  process.exit(1);
}
const template = fs.readFileSync(path.join(repo, 'firestore.signin.rules'), 'utf8');
if (template.split('[__FAMILY_UIDS__]').length !== 2) { console.error('The template has no place for the user IDs. Nothing was written.'); process.exit(1) }
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'RULES-signin-ready-to-paste.txt'), template.replace('[__FAMILY_UIDS__]', () => '[' + uids.map(u => `'${u}'`).join(', ') + ']'));
fs.copyFileSync(path.join(repo, 'firestore.rules'), path.join(out, 'RULES-open-rollback.txt'));
console.log(`Written for ${uids.length} account(s) in ${out}: RULES-signin-ready-to-paste.txt, and RULES-open-rollback.txt to go back.`);
