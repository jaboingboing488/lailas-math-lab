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
| Weekly data pull | Private reports repository > Actions |
| Weekly e-mail | Arrives Sunday evening |

## Continuity
- Code: GitHub, plus the clone on the owner's computer.
- Practice history: Firestore, plus a copy on every device that has opened the site.
- Monthly spreadsheets of sessions are made by the weekly automation.
- The weekly data pull also saves a full copy of the sessions and the profile in the private reports repository (`backup/`). Its Git history keeps earlier copies.
- Restore: clone that repository, run `node tools/restore.js <path to backup>` to see what is missing, then add `--write` (owner decision). Sessions are only ever added; `--profile` also replaces the profile.

## Moving to the private family link (owner steps)
The key and ready-to-paste rules are kept privately, never in this repository. First run the private setup script once: it makes the key, writes the rules and instructions, and gives the weekly job the key.
1. Firebase console > Firestore Database > Rules: paste the step 1 rules and publish.
2. Open the family link once on the first computer. Parent area > Settings should say it uses the private link.
3. Open the link once on every other computer or tablet. Until then that device saves practice only on itself.
4. When every device is done, publish the step 2 rules. The original place is then closed.
5. Delete the old `sessions` and `profile` collections in the console.

To undo before step 4: publish the original `firestore.rules` again.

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
