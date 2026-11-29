// Copy the data jobs' files into the private data repository's local clone (../reports-repo), which keeps its own copies.
//   node tools/copy-jobs.js          copy
//   node tools/copy-jobs.js --check  only say what differs
// It copies files on this computer only. Review, commit and push in that repository.
'use strict';
const fs = require('fs'), path = require('path');
const repo = path.join(__dirname, '..');
const FILES = [...['firestore.js', 'backup.js', 'restore.js', 'health.js', 'weekly-report.js'].map(f => ['tools/' + f, 'scripts/' + f]),
  ['tools/data-jobs/weekly.yml', '.github/workflows/weekly.yml'], ['tools/data-jobs/backup.yml', '.github/workflows/backup.yml'], ['tools/data-jobs/README.md', 'README.md']];
const text = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r/g, '') : null;
const differs = target => FILES.filter(([from, to]) => text(path.join(repo, from)) !== text(path.join(target, to))).map(([, to]) => to);
module.exports = { FILES, differs };
if (require.main === module) {
  const target = path.join(repo, '..', 'reports-repo');
  if (!fs.existsSync(path.join(target, '.git'))) { console.error('No clone of the data repository at ' + target); process.exit(1) }
  if (process.argv.includes('--check')) { const d = differs(target); console.log(d.length ? 'Different: ' + d.join(', ') : 'The data repository has the current copies.'); process.exit(d.length ? 1 : 0) }
  FILES.forEach(([from, to]) => { const out = path.join(target, to); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text(path.join(repo, from))) });
  console.log(FILES.length + ' files copied into ' + target + '. Review, commit and push there.');
}
