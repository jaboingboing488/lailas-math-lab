# Runbook

## Rules that are never skipped
1. **Never touch live data in tests.** Open test pages only with the database blocked. A "Synced" label in a test means it reached live data: stop and check.
2. **Never re-price or re-lock** something already earned. `tests/baseline-prizes.json` holds the agreed prices.
3. **Public repository:** no identifying details, no secrets, no copies of the child's data.
4. Rules changes are published by the owner in the Firebase console.

## Release (change enablement and deployment)
1. `git pull --rebase` (another session or computer may have released).
2. Make the change. Raise `?v=` tags for changed scripts (see configuration.md).
3. `node tests/run.js` must print `ALL CHECKS PASSED`.
   - Changed sync, sign-in or rules: also `node tests/emulator/run.js` (local stand-in services, made-up data) and `node tests/browser/probe-signin.js` (one sign-in with an account that does not exist, database blocked).
   - Changed a job script or workflow: `node tools/copy-jobs.js`, then commit and push in the private reports repository.
4. For anything visual or in the rooms: `node tests/browser/smoke.js` (needs Chrome; the database is blocked), and look at the screenshots.
5. Add a row to changes.md, commit with the project's no-reply author, push.
6. GitHub Actions runs the checks again and publishes only if they pass (Actions > checks). Confirm the new version is being served.

After changing older room artwork run `node tools/measure-art.js`. The state map is rebuilt with `node tools/make-map.js <states-albers-10m.json>`.

## Roll back
`git revert <commit>` then push. Never rewrite published history. Saved data is additive, so older versions ignore newer fields.

## Monitoring
| What | Where |
|---|---|
| Release checks | GitHub > Actions > checks |
| Page is live | Open the site; the home screen shows whether it is synced |
| The published site matches the code | GitHub > Actions > health (daily) |
| Nightly backup, data freshness | Private reports repository > Actions > Nightly backup and data health |
| Weekly data pull | Private reports repository > Actions |
| A job failed | GitHub notifies the owner (account notification settings: Actions) |
| Weekly e-mail | Arrives Sunday evening |

## Continuity
- Code: GitHub, plus the clone on the owner's computer.
- Practice history: Firestore, plus a copy on every device that has opened the site.
- Monthly spreadsheets of sessions are made by the weekly automation.
- A full copy of the sessions and the profile is saved every night in the private reports repository (`backups/`). Its Git history keeps earlier copies. If sessions go missing from the database, the good copy is kept and the job fails.
- Restore: download that folder and run `node tools/restore.js <path to backups>`, which only reports. Add `--apply` to add missing sessions and `--profile --apply` to put back the look, rooms and lists (owner decision). Delete the downloaded copy afterwards.

## Turning on family sign-in (owner, once, in this order)
Setup is done on the owner's computer. On any other device the only step is signing in once.
1. Release this version to both repositories.
2. On the owner's computer: open the Parent area and sign in (no PIN needed). Open the Parent area again: only the PIN box shows when the device is signed in. ("Synced" alone does not prove it while the rules are open.)
3. In the private reports repository add the secrets `FAMILY_EMAIL` and `FAMILY_PASSWORD` (one family account), then run both jobs by hand and see them pass.
4. Each other device: open the Parent area and sign in, once. Check in the Firebase console (Authentication > Users) that each account has signed in.
5. `node tools/make-signin-rules.js <user ID> [<user ID>]`, then paste the file it names into Firestore > Rules and publish.
6. The owner's device still says Synced; run both jobs once more.

A device that has not signed in shows "Sign in needed". Its practice stays on it and is sent after it signs in.
Signing out of a working account is in Parent area > Settings, behind the PIN.
To undo: publish `firestore.rules` again (a copy is written beside the locked rules). Nothing else needs to change.

## Service requests (routine)
| Request | Where |
|---|---|
| New spelling list | Parent area on the site, or `index.html` for a built-in list |
| Add a test date or event | Parent area > calendar |
| Hide the sports club | Parent area > settings |
| New feature or prize | Ask the owner; record it in REQUESTS.md |

## Calendar of automatic events
| When | What |
|---|---|
| Every day from November 29, 2026 | Star limits (Eastern time): 250 in all; math 100, spelling 100, Spanish 150, geography 70, sports 70, all doubled on the birthday. Football collection bonuses are outside them |
| Day after Thanksgiving to December 31 | Christmas decorations; tree |
| To December 24 | Christmas prizes and tree decorations can be won |
| December 1 to 24 | A present for each day with schoolwork |
| December 25 | Presents open |
| From December 26, 2026 | Owl Post and streak feathers |
| Star totals | New rooms at 5,200; 10,000; 16,000; 23,000; 31,000; 40,000; 50,000 |
| Every 30 days | Content review reminder on the owner's calendar |
