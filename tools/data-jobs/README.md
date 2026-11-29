# Laila's Lab data jobs

Private. Holds her practice reports and backups, so it stays private.

## What runs

| Job | When | What it does |
|---|---|---|
| `Nightly backup and data health` (`.github/workflows/backup.yml`) | Every night, 06:41 UTC | Saves every session and the profile to `backups/`, then checks that the backup and the weekly report are fresh |
| `Weekly data pull` (`.github/workflows/weekly.yml`) | Sundays | Writes `latest/report.json` and monthly CSVs for the weekly email routine |

The daily check that the published site matches its code runs in the public repository (`health` workflow).

A failed run is reported by GitHub to the owner (account notification settings: Actions, failed workflows).

## The scripts

`scripts/` holds this repository's **own copies**. Nothing is downloaded while a job runs.
The source is `lailas-math-lab/tools/`; after changing it there, run `node tools/copy-jobs.js` on the owner's computer,
check the difference here, then commit and push.

## Secrets (Settings > Secrets and variables > Actions)

`FAMILY_EMAIL` and `FAMILY_PASSWORD`: one family account. The jobs run without them while the database rules are open,
and need them before the locked rules are published.

## If a job fails

1. Open the Actions tab and read the failed step.
2. `sign-in failed` or `asks for a sign-in`: check the two secrets.
3. `missing from the database`: the last good backup was kept and the new read was set aside as `backups/suspect-*`.
   Find out why records disappeared before anything else.
4. Fix the cause, choose **Run workflow**, and for the weekly email re-run the routine.

## Restore

Download this repository's `backups` folder, then `node scripts/restore.js <path to backups>`. That only reports. Add
`--apply` to add missing sessions, and `--profile --apply` to put back her look, rooms and lists. Writing to her live
data is the owner's decision. Delete the downloaded copy afterwards.

The old `backup/` folder holds the earlier weekly copies. It is no longer updated.
