/* Release check: run before every push.   node tests/run.js
   Loads the page in Node with a stand-in browser. It cannot reach the database or the network. */
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
let failed = 0;
/* every script must parse */
const root = path.join(__dirname, '..');
for (const f of fs.readdirSync(root).filter(f => f.endsWith('.js') && f !== 'room3d.js')) {
  const r = spawnSync(process.execPath, ['--check', path.join(root, f)], { encoding: 'utf8' });
  if (r.status) { failed++; console.log('FAIL syntax ' + f + '\n' + r.stderr) }
}
const mod = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: fs.readFileSync(path.join(root, 'room3d.js'), 'utf8'), encoding: 'utf8' });
if (mod.status) { failed++; console.log('FAIL syntax room3d.js\n' + mod.stderr) }
for (const t of ['christmas.js', 'rooms.js', 'owl-post.js', 'scoring.js', 'sync.js', 'upkeep.js', 'history.js', 'two-devices.js', 'offline.js', 'signin.js', 'jobs.js', 'levels.js']) {
  const r = spawnSync(process.execPath, [path.join(__dirname, t)], { encoding: 'utf8', timeout: 300000 });
  const out = (r.stdout || '') + (r.stderr || ''), passed = (out.match(/^PASS/gm) || []).length;
  console.log(`${r.status ? 'FAIL' : 'ok  '} ${t}: ${passed} checks passed`);
  if (r.status) { failed++; console.log(out.split('\n').filter(l => !l.startsWith('PASS')).join('\n').slice(0, 3000)) }
}
console.log(failed ? failed + ' PROBLEM(S): do not release' : 'ALL CHECKS PASSED');
process.exit(failed ? 1 : 0);
