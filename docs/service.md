# Service definition

**Purpose.** Third-grade practice (math, spelling, Spanish, geography, plus a just-for-fun sports club) that a child wants to come back to.

| Role | Who |
|---|---|
| User | The child, on a computer or tablet at either home |
| Customer and sponsor | Parent (owner) |
| Service provider | Owner, with an AI assistant doing the build and operations work |

## Value
- **Utility:** practice with hints, exams, spaced review, progress for parents, rooms and prizes that reward school work.
- **Longevity:** daily star limits (doubled on the birthday) keep prizes and rooms lasting.
- **Warranty:** works offline after the first visit; progress follows the child between homes; a prize once earned is never taken back.

## Service levels (informal targets)
| Target | Measure |
|---|---|
| The page opens and a session can be finished | Any day; falls back to flat room art if 3D is unavailable |
| A finished session is never lost | Saved on the device first, uploaded when possible |
| Earned prizes stay earned | Checked by the release tests and the price baseline |
| A weekly progress summary arrives | Sunday evening (separate private automation) |
| New content is rarely needed | Rooms and journey stops built through 50,000 stars; star trophies after that |

## The four dimensions
- **Organisations and people:** one owner, one user, two homes.
- **Information and technology:** static site, Firestore sync, browser storage.
- **Partners and suppliers:** GitHub (code, hosting, scheduled report pull), Google Firebase (database), three.js (vendored).
- **Value streams and processes:** request, design, build, check, release, verify (see the runbook).
