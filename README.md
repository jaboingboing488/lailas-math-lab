# Laila's Lab

Third-grade practice that a child wants to come back to. Static site, no build step, hosted on GitHub Pages.

## What is in it
- **Math:** pick one skill or play a mix: add and subtract with regrouping, times facts, division facts, word problems. Smart Practice, Guided Practice and a timed Practice Exam.
- **Spelling and Spanish:** word lists and writing games, practice tests, tricky-word tracking. A parent can add the school's weekly list.
- **Geography:** state capitals, abbreviations, Florida facts and a map of the states colored by progress.
- **Sports Club:** soccer and American football, separate from schoolwork. A parent can hide it.
- **My Room:** rooms that open along a star journey, a storage drawer, drag-to-arrange furniture and prizes, an avatar that stands, sits and lies down, in 3D with a flat fallback.
- **Seasons:** Halloween, a Christmas tree with December presents, a birthday day, and Owl Post with streak feathers.
- **Parent area:** protected by a PIN set on each device.

## Files
| Path | What |
|---|---|
| `index.html` | The app |
| `world.js`, `worldprizes.js` | Rooms, moving, drawer, room prizes |
| `room3d.js`, `vendor/` | 3D room (three.js) |
| `usmap.js`, `owl.js` | State map, Owl Post |
| `sw.js`, `manifest.webmanifest`, icons | Offline and install |
| `firestore.rules`, `firestore.signin.rules` | Database rules: current, and locked to family sign-in |
| `tools/` | Weekly summary, backup, restore, health check, job files for the private reports repository |
| `tests/` | Release checks (made-up data), browser checks, local sign-in and rules tests |
| `docs/` | Service records: configuration, changes, incidents, runbook, improvements |
| `REQUESTS.md` | What has been asked for |

## Check and release
```
node tests/run.js
```
Then follow [docs/runbook.md](docs/runbook.md). Never open a test copy that can reach the real database.

## Set up your own copy
1. Host the files anywhere static.
2. Put your Firebase web config in `FB_CONFIG` inside `index.html`.
3. Publish `firestore.rules` in the Firebase console, and review who it lets read and write before using real data.
4. Restrict the Firebase API key in Google Cloud Console.

## Credits
three.js (MIT). State outlines from the U.S. Census Bureau via us-atlas (ISC). The page asks search engines not to index it.
