# Incidents, problems and known errors

An **incident** is a break in the service. A **problem** is the cause. A **known error** is a problem that is understood but not yet removed.

## Incidents
| ID | Date | What happened | Restored by | Problem |
|---|---|---|---|---|
| INC-01 | 2026-10-25 | Weekly report sent with zero sessions: the data pull ran late | Extra pull times and a freshness check; corrected report sent | PRB-01 |
| INC-02 | 2026-11-28 | Prizes the child had unlocked showed as locked | Release 2b95f49 | PRB-02, PRB-03 |
| INC-03 | 2026-11-28 | Found in testing, before release: the 3D room could redraw into a corner after a screen-size change | Release 4d2bbad | PRB-04 |
| INC-04 | 2026-11-28 | Owner testing: taking a shelf out in one room also lost the shelf in another | Rooms made independent | PRB-06 |
| INC-05 | 2026-11-28 | Found in audit: moved things and added copies were blanked when the room arrangement reached another computer; lists over 80 entries were cut | Sync fix release | PRB-07, PRB-08 |
| INC-06 | 2026-12-06 | Weekly e-mail not delivered: the data pull finished after the routine stopped waiting | Run by hand; permanent fix PRB-12 |

## Problems (closed)
| ID | Cause | Fix |
|---|---|---|
| PRB-01 | The schedule of one system assumed another ran on time | Check data freshness before sending |
| PRB-02 | A computer only downloaded sessions newer than its newest one, so late uploads were skipped | Whole history checked on every launch; stranded sessions re-uploaded |
| PRB-03 | Streak and spelling prizes were judged on the current state | Judged on the best ever achieved |
| PRB-04 | Drawing size was taken while the page element had no width | Skip until it has one; redraw on resize |
| PRB-05 | Test scripts lived only in temporary folders and were lost | Checks now live in `tests/` and run on every push |
| PRB-06 | The drawer offered things placed in another room and moved them when tapped, so a tap in one room emptied another | Tapping adds a copy to the current room; only the "To" button moves |
| PRB-07 | The filter for cloud data predated the room features and rejected their format; the tests skipped that step | Each kind of room data is checked by its own pattern; a two-computer test uses the real receiving path |
| PRB-08 | Copies made on two computers could receive the same name, so one overwrote the other | The room is part of the name |

| PRB-09 | The 3D drawing files were not saved for offline use, so rooms went flat offline after an install or update | They are saved with the page; a test checks every file the room reaches |
| PRB-10 | The daily history check stopped at the 1000 newest sessions | The whole history is read in pages |
| PRB-11 | Each 3D redraw left pictures and light shadows on the graphics card | Everything thrown away is freed; the browser check measures it |
| PRB-12 | GitHub started the weekly data pull hours late, after the routine gave up; a pull after midnight would also have built the wrong week | The report always covers the newest finished week (over from Sunday 6 pm Eastern); many pull times; the routine retries Sunday and Monday, skips if already sent, and reports a failure once after Monday noon; the daily check flags a report for an old week |

## Known errors (open)
| ID | Weakness | Workaround | Planned action |
|---|---|---|---|
| KE-01 | Not tested on the child's actual devices or on Safari | Refresh each device after a release; report anything odd | Owner check after major releases |
| KE-08 | The browser, sign-in and rules tests run on the owner’s computer, not in GitHub | Run them before a release that touches syncing, rules or rooms | None planned |
| KE-06 | Practice uploaded more than two weeks late appears on other computers at their next first launch of a day | Reopen the next day | None planned |
| KE-02 | A session deleted by hand in the database can be re-uploaded by a device that still holds it (60 days) | Delete on the database after the devices have refreshed | None planned |
| KE-03 | Present gifts: 24 exist; after they are all opened, later presents show only a message | None needed in the first season | Add gifts before December 2027 |
| KE-04 | The football season calendar needs a yearly update | Season bar shows it is over | Yearly standard change |
| KE-05 | Very large rooms can overlap items placed automatically from the drawer | Drag them apart | None planned |

Security items are recorded in the owner's private register, not here.
