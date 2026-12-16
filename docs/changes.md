# Change record

One line per release, newest first. Every release is a commit on `main`; GitHub Pages deploys it. Add a row before each push.

**Change types used here**
- **Standard** (low risk, repeatable: word lists, prize art, wording). Run the checks, push, look at the live page.
- **Normal** (new features, saved data, scoring, prizes). Agreed with the owner first, checks plus a browser look with the database blocked, then push.
- **Emergency** (the child cannot use the site or loses progress). Fix, check, push, record afterwards.

Changes to `firestore.rules` are always Normal and take effect only when the owner publishes them.

| Date | Commit | Release |
|---|---|---|
| 2026-12-08 | this change | Moved things no longer hide behind furniture; tree keeps its star on screen and always has one; ornaments spread by tree width; velvet sofa and armchair bigger; room 60 units wider each side; map stop names on two rows |
| 2026-12-11 | this change | The Christmas tree is listed in the Furniture drawer in December and the My tree tab has a Put my tree up / Move my tree here / Take it down button; a tree put away returns under its own name |
| 2026-12-11 | this change | Word Hunt: words run in all eight directions (up, backward and diagonal as well as across and down); half the filler letters come from the words themselves |
| 2026-12-13 | this change | Geography gains typed games (Capitals Test with one try and no hints, Write the Capital, Write the State), a tap-the-map game and a region quiz; Español gains Elige el español. Typed and map answers count toward the same mastery as the quizzes |
| 2026-12-15 | this change | Level 2 content that opens after 60% of the current content is passed on a test and stays open: Grade 4 spelling (six lists), more Spanish (six lists), Pro Rules in football (twelve), Grade 4 math (five skills). Refreshers: things she has mastered come back in Review time after 2 weeks, 1 month and 3 months, and a miss puts them back on the short schedule. Football Positions and Roles with field diagrams and a Positions Quiz. Soccer role lessons have field diagrams. Picture words in spelling practice (not in tests). The Practice Exam and the Capitals Test come first on the Math and Geography screens. No prize moved or re-priced; no change to `firestore.rules` |
| 2026-12-07 | (avatar) | Scarf sits at the neck (3D collar and tail); avatar 10% taller in the room; real hands with fingers and a thumb |
| 2026-12-07 | (spelling list) | New 12-word spelling list, selected for her once |
| 2026-12-07 | (sync) | Everything saved on the device stays in the list when the history loads without it (a present could appear, then vanish) |
| 2026-12-07 | (sync) | Practice saved on a screen that had not loaded its history stays visible when an older read arrives (a present could vanish) |
| 2026-12-06 | (data jobs) | Weekly report covers the newest finished week; more pull times; health check checks the report's week (PRB-12) |
| 2026-12-02 | (spelling list) | Spelling list for the December 3 test (12 words ending in le), selected for her until the day after the test |
| 2026-11-29 | (database rules) | Owner published the family sign-in rules. Checked: signed-out reads are refused; the backup and weekly jobs pass signed in. To go back, publish `firestore.rules` |
| 2026-11-29 | 4539729, 5027730 | Optional family sign-in (no PIN needed to sign in) with locked database rules kept ready (not published); browser security policy; offline use includes the 3D rooms; whole history read in pages once a day; 3D redraws free their graphics memory; nightly backup, restore and daily health checks; data jobs run their own copies of the scripts; the unused private link is removed. No database rule change |
| 2026-11-28 | (records) | Weekly backup running in the private reports repository; improvement register updated |
| 2026-11-28 | (family link and backups) | Private family link, off until the owner publishes new rules; weekly full backup and restore tools; "Synced" shows only after a real server answer |
| 2026-11-28 | (upkeep) | Birthday doubles the daily limits; truthful limit labels; limited first rounds count toward decorations; saved arrangement; history downloaded in full once a day; faster dates and 3D redraw; browser check and build scripts in the repo; publishing only after checks pass |
| 2026-11-28 | (sync fix, emergency) | Room arrangements survive syncing between computers; copy names include the room (INC-05) |
| 2026-11-28 | (scoring) | Daily star limits from November 29 and rounding only the final result; main branch protected against force pushes and deletion |
| 2026-11-28 | (rooms fix) | Each room is independent: adding or taking out in one room never changes another (INC-04) |
| 2026-11-28 | (this release) | Service records (docs/), request list, tests in the repository, automatic checks on push; no change to the site itself |
| 2026-11-28 | ea6477e | Owl Post from December 26; bed drop follows the finger |
| 2026-11-28 | f7fd5dc | Geography: a real map of the states, colored by progress, with a close-up of the northeast |
| 2026-11-28 | 4d2bbad | Rooms, moving things and a storage drawer |
| 2026-11-28 | 921d432 | Pace the remaining tree decorations toward mid-December; nothing already won changes |
| 2026-11-28 | 9f66b48 | Full-size Christmas tree with decorations and December presents; journey continues after Graduation |
| 2026-11-28 | 2b95f49 | Christmas prizes and room trim; earned prizes stay earned; every computer gets the full practice history |
| 2026-11-13 | 2064ac7 | Wand held in the hand, beanbag seam line removed |
| 2026-11-12 | 239e8b9 | 3D room polish: raised lower shelf, full-width fairy lights, depth-relief decorations with shadows, real floor models, avatar faces camera |
| 2026-11-12 | 82aef41 | Real 3D bedroom and avatar (three.js): PBR materials, soft shadows, bloom, filmic tone mapping |
| 2026-11-12 | fb7a771 | Replace the N64 look with cinematic lighting for the room and avatar |
| 2026-11-12 | 8583393 | Low-poly facets and a boxed room for the N64 look |
| 2026-11-12 | de07a1a | Give the room and avatar a Nintendo 64 look |
| 2026-11-12 | d877965 | Add spelling list for the November 18 test |
| 2026-10-28 | 4157f9a | Add division (facts within 100, missing number, sharing and grouping problems) and a Times 0, 1, 5 and 10 skill |
| 2026-10-20 | 95332d0 | Move the daily affirmation directly under Today's Playbook |
| 2026-10-20 | 0495b4d | Bigger room: a new nook with shelves, two more poster spots, a small rug and a second bin (same 365 prizes) |
| 2026-10-19 | 82708e7 | Redraw the curly hairstyles as real curls (spirals and corkscrew locks) and use plain style names |
| 2026-10-18 | 6565ed7 | Weekly report: fetch with curl so it works behind proxies |
| 2026-10-18 | a34cf3a | Add weekly report script (reads the public history, no personal data) |
| 2026-10-18 | ed2da93 | Calendar on the home screen and on her room wall, with parent-added events |
| 2026-10-18 | 2b14814 | Spaced review for every section, adaptive math levels, what-you-learned screen, read-aloud on every question |
| 2026-10-18 | db09e74 | Eastern-time days, one star payout per activity per day, Hogwarts word lists, profile merge, incremental session history |
| 2026-10-18 | a06e99e | Remove the Skip button from the spelling sentence game |
| 2026-10-18 | 62fa5d0 | Stars: right answers after a hint or second try earn half credit |
| 2026-10-18 | ed7d1b3 | Birthday: 30-day countdown, takeover card with confetti and gift, party hat, banner and balloons in the room, double stars (date is set in the Parent area, not in this page) |
| 2026-10-18 | ab4773b | Halloween countdown with fun facts, journey continues past the Tower, Today's Playbook +25 bonus, daily affirmations, bracelets moved to subject pages, spelling test dates, livelier math and spelling |
| 2026-10-18 | 4efc02d | Hair: curl-pattern styles for 3a-3c hair (loose curls, springy curls, tight coils, curly puffs, curly puff, twist-out, bantu knots) |
| 2026-10-18 | 22f9d47 | Español is a regular subject (no Thursday bonus), remove the touchdown drive, restore the Hogwarts and Barbie look |
| 2026-10-18 | b83008f | Modern look: rounded font, new palette, a color for each subject, subject banners with live session counters, place-value colors, progress dots and celebration bursts |
| 2026-10-18 | 253cea8 | Español (Thursday elective, pays the most stars), faster math and spelling stars, session counter per subject, touchdown drive, 365 prizes in subject tracks (new closet art and room items), prize book |
| 2026-10-18 | 3c0541e | Prizes: ten new closet items on a long price ladder, higher prices and goals for everything not yet unlocked (owned prizes unchanged) |
| 2026-10-17 | b140c46 | Spelling: games start even when the saved Tricky list is empty (use a mix of all lists) |
| 2026-10-17 | 4c4d07e | Room: make Laila about 25% taller |
| 2026-10-17 | c08f240 | Desk: solid legs, feet, stretcher and a two-drawer unit instead of translucent shadows |
| 2026-10-17 | 9b4ead5 | Avatar proportions: longer torso with skirt, short legs, arms to the hip |
| 2026-10-17 | f177a34 | Avatar: rebuilt torso and arms (shoulders, sleeves that match the top, hands) |
| 2026-10-17 | 9c3907e | Room: full-length Laila at room scale, editable second poster, richer room art, pink backpack |
| 2026-10-17 | 312a157 | Room: Laila stands on the floor beside the bed instead of sitting in it |
| 2026-10-17 | 205cbb4 | Audit: validate synced data, offline install, crash fallback, tighter Firestore rules, noindex |
| 2026-10-16 | b591399 | Halloween theme: free seasonal decorations, costume pieces and home banner |
| 2026-10-16 | 6dcc62e | Interest-based unlockables (flag football, mermaids, bricks, games, music, reading, fitness); much higher star prices and achievement-gated items |
| 2026-10-16 | e703ac1 | My Room: decorate a bedroom with prizes; closet moves inside the room; more detailed avatar items |
| 2026-10-16 | e89fae8 | Sports Club with soccer Rookie Rules and quizzes, team logos and star players, geography with Florida spotlight, football bracelet fix |
| 2026-10-16 | d82a76e | More Harry Potter items: House Cup trophy, glasses, owl, snitch, potion, sorting hat, Quidditch robes |
| 2026-10-16 | 064f049 | Jersey number 42 |
| 2026-10-16 | 8297c49 | Hogwarts theme: parchment and Great Hall palette, Cinzel headings, castle journey with golden snitch, wizard closet items and house picker |
| 2026-10-16 | e1accf3 | Fix bald-looking avatar with a full hair cap; navy and white soccer jersey (13); game day jersey 42 |
| 2026-10-16 | 8e384e5 | Rename the site to Laila's Lab |
| 2026-10-16 | a6350c2 | Sync avatar, closet, topics, word list and custom lists between homes; read up to 1000 sessions |
| 2026-10-16 | 0322a1f | Add Football Club: NFL teams, divisions, locations and rules with bonus stars, card collection and closet prizes |
| 2026-10-16 | 5267a1c | Add multiplication with a skill picker, and a spelling section with Unit 3 word lists and eight practice activities |
| 2026-10-07 | 956e78f | Add a 2:30 per-question exam timer with a start screen, auto-advance and a parent on/off setting |
| 2026-10-04 | e461f34 | Count hint-assisted right answers as correct; track unassisted accuracy and keep first-try mistake patterns |
| 2026-10-04 | 6d3f54c | Pink Apple-style redesign: space journey, soccer scoring, kart race, closet avatar, curly hair styles |
| 2026-10-04 | 336ebea | Add 3-digit minus 2-digit and missing-number problems, stacked layout, seeded Smart Practice, clearer mistake labels, stricter rules |
| 2026-10-04 | 208b4d5 | Laila's Math Lab: regrouping practice and exam simulator |
