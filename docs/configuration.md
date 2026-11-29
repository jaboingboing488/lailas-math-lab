# Configuration items

Everything the service depends on. Update this table when an item is added, replaced or retired.

## Software (this repository)
| ID | Item | Role | Depends on |
|---|---|---|---|
| CI-01 | `index.html` | The app: screens, scoring, prizes, sync, Christmas tree and presents | CI-02 to CI-08 |
| CI-02 | `world.js` | Rooms, placing and dragging, storage drawer, surprise reveal | CI-01, CI-03 |
| CI-03 | `worldprizes.js` | Furniture and prizes for later rooms, way stops, star trophies | CI-02 |
| CI-04 | `room3d.js` | 3D room and avatar | CI-07 |
| CI-05 | `usmap.js` | State outlines (U.S. Census Bureau via us-atlas, ISC) | CI-01 |
| CI-06 | `owl.js` | Owl Post and streak feathers (active from December 26) | CI-01, CI-02 |
| CI-07 | `vendor/` | three.js r170, MIT licence, kept in the repository | none |
| CI-08 | `sw.js`, `manifest.webmanifest`, icons | Offline use and install | CI-01 to CI-07 |
| CI-09 | `firestore.rules` | Database access rules (live only after publishing) | CI-11 |
| CI-10 | `tools/weekly-report.js` | Builds the weekly summary from the history | CI-11 |
| CI-15 | `tests/` | Release checks with made-up data, and a real-browser check in `tests/browser/` | CI-01 to CI-06 |
| CI-18 | `tools/backup.js`, `tools/restore.js` | Full weekly backup into the private reports repository; restore (dry run unless asked) | CI-11, CI-13 |
| CI-19 | `rules/` | Family-link access rules, two steps, with a placeholder instead of the key | CI-09 |
| CI-16 | `tools/measure-art.js`, `tools/make-map.js` | Rebuild art positions and the state map | CI-02, CI-05 |
| CI-17 | `.github/workflows/checks.yml` | Runs the checks and publishes the site only if they pass | CI-12 |

## Platforms and suppliers
| ID | Item | Role |
|---|---|---|
| CI-11 | Firebase project `lailas-math-lab` (Firestore: `sessions`, `profile`) | Shared practice history and settings; free plan |
| CI-12 | GitHub repository and GitHub Pages (branch `main`) | Source of truth and hosting |
| CI-13 | Private reports repository with a scheduled workflow | Weekly data pull |
| CI-14 | Scheduled cloud task | Weekly progress e-mail and spreadsheet |

## Versioned file addresses
Browsers cache scripts. When a script changes, raise its `?v=` tag in `index.html` and `sw.js`, and raise `CACHE` in `sw.js`.

## Saved data (`profile` > `avatar`)
`room` (the old one-room settings), `put` (the whole arrangement once `lv` is 1), `look` (room colours), `trim` (tree decorations), `gifts` (opened presents, parcels, seen rooms). The database rules allow at most 40 keys here. Anything new in this data needs its own pattern in `cleanAvatar` and a line in `tests/sync.js`, or it will be blanked on arrival.
