# Code Review: Wishlist & Saved Items

| Field | Value |
|---|---|
| Status | **APPROVED** by human reviewer on 2026-12-05. R-01, R-02, R-03 fixed; all other findings accepted as open or optional (HITL gate, SDLC Code Review) |
| Branch | `implementation-plan` (uncommitted working tree) |
| Reviewer role | Staff Quality Engineer per `.claude/agents/code-reviewer.md` (read-only; no code was changed by this review) |
| Inputs | `requirements.md`, `architecture.md` Rev 2, `design-review.md`, `impl-plan.md` (all approved) |
| Scope | 14 modified files, 22 new source/test files (backend `ecommerce-store/server`, frontend `ecommerce-store/client`), README |
| Method | Re-read every changed file; ran backend coverage; ran `npm audit` on both packages; verified claims against the repo. A separate automated review ran first; every finding from it was re-checked against the code before being included (one was not reproducible as stated; see section 6). |
| Verdict | **Approve with conditions.** No critical or high-severity defects in the feature code. Two Medium findings (R-01, R-02) and one trivial Low (R-03) should be resolved before the PR; the rest are optional. |

## 1. Checklist scorecard

| # | Standard | Result | Summary |
|---|---|---|---|
| 1 | Correctness | **Pass with conditions** | Behavior matches all 17 acceptance criteria. One real UI dead-end (R-01), one null-dereference edge (R-03), two documented cap edge cases (R-04, R-05). |
| 2 | Security | **Pass** | Every query is scoped to `req.user._id`; no request body is read; ids validated; per-user rate limit. One process risk outside the feature (R-02: credentials file not ignored). |
| 3 | Error handling | **Pass with notes** | All handlers wrapped; client has loading, error, rollback and 401 handling. The dead-end in R-01 is an error-state gap. `asyncHandler` is used instead of literal try/catch (R-13). |
| 4 | Test coverage | **Pass with notes** | 82 automated tests. Backend wishlist code 96% lines. Gaps: route wiring for `/wishlist`, two backend branches, client coverage not measured (R-06, R-07, R-16). |
| 5 | Code clarity | **Pass** | Small focused modules and accurate comments. `WishlistContext` is dense but explained (R-10). |
| 6 | DRY | **Pass with notes** | Duplicated limit message in the controller and repeated test helpers (R-08). |
| 7 | Dependency safety | **Pass with notes** | No new production dependencies. New dev tooling adds audit findings that do not ship (R-14). Pre-existing production findings are unchanged. |

### Findings by severity

| Severity | Count | IDs |
|---|---|---|
| Critical / High | 0 | - |
| Medium | 2 | R-01, R-02 |
| Low | 7 | R-03 to R-09 |
| Informational | 7 | R-10 to R-16 |

## 2. Findings

### R-01 (Medium, Correctness / Error handling): Dismissing the banner after a failed initial load leaves the wishlist permanently stuck
- **Where:** `client/src/components/WishlistNotice.jsx:18` with `client/src/pages/WishlistPage.jsx:9-18` and `WishlistButton.jsx`.
- **Problem:** If the first `GET /api/wishlist` fails, `loaded` stays `false` and `error` is set; the banner shows **Retry** and **Dismiss**. Dismiss clears `error` only. With `loaded=false` and no `error`, `WishlistPage` renders the loader with nothing in flight, and every heart button stays disabled (it requires `loaded`). Retry disappears with the banner. Only a full page reload recovers. Confirmed by reading the code; no existing test covers it.
- **Proposed fix:** show Dismiss only when `loaded` is true (a failed load keeps the banner until Retry succeeds), and add a test. Two lines plus one test.
- **Status: FIXED** (see section 8).

### R-02 (Medium, Security / Process): `.mcp.json` holds live credentials and is not git-ignored
- **Where:** `/.mcp.json` (untracked; present before this work started).
- **Problem:** It contains a Jira personal access token and a Confluence API token (values not reproduced here). There was no root `.gitignore`; the only ignore file is `ecommerce-store/.gitignore` (`node_modules/`, `.env`, `.env.local`, `dist/`, `build/`, `.DS_Store`), which cannot match a file one level above it. A `git add .` or `git add -A` from the repo root would stage `.mcp.json` for the PR. (An earlier draft of this report wrongly called that file the root `.gitignore`.)
- **Mitigation:** add `.mcp.json` to a root `.gitignore`, stage files by name only, and rotate both tokens if the file was ever committed or shared. This is not caused by the wishlist change, but it is the main way this branch could leak a secret.
- **Status: FIXED** (see section 8). Token rotation remains your decision: I cannot know whether the tokens were ever exposed.

### R-03 (Low, Correctness): Null dereference in the cap-verification step
- **Where:** `server/controllers/wishlistController.js:77-78`.
- **Problem:** after a successful upsert, `findOne(...)` can return `null` if the row is removed in the tiny window before it (a concurrent DELETE of the same product, or an admin deleting the product). `saved._id` then throws a `TypeError` and the user gets a 500 for an add that was effectively accepted.
- **Proposed fix:** wrap the rank check in `if (saved) { ... }`. A test needs a mocked `findOne`, so a one-line guard without a new test is acceptable.
- **Status: FIXED** (see section 8), with a regression test.

### R-04 (Low, Correctness): Cap pre-check counts stale rows
- **Where:** `wishlistController.js:55-59`.
- **Problem:** rows whose product was deleted (cleanup failed or raced) still count toward `MAX_ITEMS` until the next `GET`, which is the only place that heals them. A user could be told "limit reached (100 items)" while seeing fewer. Narrow window: the UI list comes from `GET`, which heals on every load.
- **Disposition:** accept; document. Optional improvement: when the pre-check would reject, run the stale-row cleanup once and recount.

### R-05 (Low, Correctness): The cap can exceed 100 under pathological id ordering
- **Where:** `wishlistController.js:74-84`.
- **Problem:** rank is computed from `_id` order. If an id generated earlier is committed later than a larger one, two requests at 99 items can each compute rank 100 and both pass, leaving 101. This was disclosed when the rank approach was adopted; four 120-request bursts each left exactly 100 rows. A truly hard cap needs an atomic counter or a transaction.
- **Disposition:** accept (bounded by the 60 per minute per-user limit); keep the note in the architecture.

### R-06 (Low, Test coverage): Route protection of `/wishlist` has no automated test
- **Where:** `client/src/App.jsx:35`.
- **Problem:** AC-UI-7 (a guest opening `/wishlist` is redirected to login and returns afterwards) was verified manually only. No test mounts `App` or the `PrivateRoute` block for this route.
- **Proposed fix:** one RTL test rendering `<App />` at `/wishlist` as a guest and as a logged-in user.

### R-07 (Low, Test coverage): Two backend branches and one default untested
- **Where:** `wishlistController.js:35` (stale-cleanup failure is logged, not thrown) and `:71` (non-11000 error is rethrown); `wishlistLimiter.js:6` (default of 60 when the env var is unset).
- **Measured:** wishlist controller 94.6% statements, 88.9% branches, 100% functions, 96.1% lines; model and routes 100%; limiter 100% lines, 50% branches. Proposed: add the two controller branches with mocked failures (small).

### R-08 (Low, DRY): Repeated strings and test helpers
- The message `Wishlist limit reached (${MAX_ITEMS} items)` appears twice (`wishlistController.js:58` and `:82`); extract a constant.
- `deferred`, `PathProbe` and the `vi.mock('../api/axios', ...)` block are copied across 4 to 6 client test files; move them to `src/test/utils.jsx`.

### R-09 (Low, Correctness, latent): `refresh` can overwrite in-flight optimistic changes
- **Where:** `WishlistContext.jsx` `fetchList` replaces the list with `commit(data.wishlist)` without regard to `pendingRef`.
- **Disposition:** not reachable today. The only caller is Retry, shown only while `loaded` is false, and mutations are blocked until `loaded`. It would become a real race if `refresh` is used elsewhere. Guard (skip commit while mutations are pending) if it is ever reused.

### R-10 (Info, Clarity): Render-time ref assignment and `useLocation` in the provider
- `WishlistContext.jsx:23,40` reads `useLocation()` only for the 401 redirect and assigns `unauthorizedRef.current` during render. This works and is documented by the comment, but the provider re-renders on every navigation. Consumers are unaffected because the context value is memoized. Optional cleanup if it ever shows in profiling.

### R-11 (Info, UX): Two remove controls per wishlist card
- The heart and the explicit **Remove** button do the same thing. The explicit button was a deliberate plan item (T3.3) for discoverability. Optional: hide the heart on the wishlist page.

### R-12 (Info, Design): Product-delete cleanup is wired into one controller
- Per ADR-3 the cleanup lives in `deleteProduct`; any future code path that deletes products must repeat it. A Mongoose `post('deleteOne')` hook on `Product` would cover all paths. Out of scope; recorded as a possible hardening.

### R-13 (Info, Standards): `asyncHandler` instead of literal `try/catch`
- `.claude/CLAUDE.md` standard 2 asks for try/catch in endpoints. All wishlist handlers use `express-async-handler`, which catches rejections and routes them to `errorMiddleware`, exactly like the existing controllers. I treated that as compliant; please confirm that reading.

### R-14 (Info, Dependency safety): Audit results
| Package | Production | Dev (includes new tooling) | Notes |
|---|---|---|---|
| server | 5 (2 moderate, 1 high, 2 critical): `body-parser`, `mongoose`, `morgan`, `proxy-addr`, `qs` | 26 total (22 moderate, 2 high, 2 critical) | The 5 production findings predate this work. |
| client | 4 (1 moderate, 3 high): `axios`, `follow-redirects`, `react-router`, `react-router-dom` | 11 total (4 moderate, 5 high, 2 critical) | The extra critical is `tinypool` via `vitest`, dev-only. |
- **No new production dependencies** were added. New dev dependencies: `jest`, `supertest`, `mongodb-memory-server` (server); `vitest`, `jsdom`, `@testing-library/*` (client). They are not shipped in the build.
- `mongodb-memory-server` downloads a MongoDB binary on first use and has a postinstall script; this is a dev and CI supply-chain surface to be aware of.
- Not run: `npm audit fix` (it may bump majors). Recommend a separate dependency-update task for the pre-existing production findings.

### R-15 (Info, Hygiene): Untracked files that should not be committed
- `/package-lock.json` and `/ecommerce-store/package-lock.json` (85 and 94 bytes, empty manifests, dated 2026-12-03, present before this work) and `/.mcp.json` (R-02). `.claude/` is also untracked; commit it only if you intend to share agent definitions.
- A `server/coverage/` folder created by my own coverage run during this review has been deleted. If you run coverage yourself, `coverage/` should be git-ignored.

### R-16 (Info, Coverage): Not measured or not done
- **Client coverage** was not measured (no coverage provider is installed; adding one is a new dev dependency).
- **E2E** was skipped by decision (option C); a manual regression pass is the substitute. It found and fixed the 401-on-login bug (test added).

## 3. What was checked and found sound

| Area | Evidence |
|---|---|
| IDOR / ownership | Every `Wishlist` query includes `user: req.user._id`; test "never exposes or alters another user's wishlist" passes. Routes take `productId`, never a row id. |
| Authentication | `router.use(protect)` precedes all routes; 401 tests cover missing, malformed, expired and deleted-user tokens on all three routes. |
| Input validation | `isValidObjectId` rejects malformed ids (400); unknown product gives 404; no request body is read (`express.json` limit is 10kb). |
| Duplicates and idempotency | Unique `{user, product}` index plus upsert; parallel duplicate-add test leaves one row and no 5xx. |
| Cap | 100-item cap enforced with rollback; burst test leaves exactly the cap. |
| Rate limiting | Per-user limiter on `POST`/`DELETE`; 429 test passes; other users and `GET` unaffected. |
| Stale data | Deleted products are filtered, healed on `GET`, and cleaned on admin delete (verified live in the browser). |
| Client safety | Optimistic updates revert on failure; stale responses are discarded on user change; 401 logs out and redirects (and no longer loops on `/login`). |
| Accessibility | Heart is a real `<button>` with `aria-pressed` and a label; banner uses `role="alert"`; the heart is not nested in the card link. |
| Secrets | `server/.env` is git-ignored and untracked; no secrets in the changed files. |
| Conformance to the approved design | All ten design-review mitigations (DR-01 to DR-10) are present in the code. |

## 4. Verification numbers

| Check | Result |
|---|---|
| Backend tests | 39 passed (5 suites) |
| Client tests | 43 passed (7 files) |
| Client production build | succeeds |
| Backend coverage, wishlist files | controller 96.1% lines, model 100%, routes 100%, limiter 100% |

## 5. Recommended actions

| Priority | Action | Finding | Effort |
|---|---|---|---|
| Before the PR | Hide Dismiss while the list has not loaded; add a test | R-01 | small |
| Before the PR | Add `.mcp.json` to `.gitignore`; stage files by name; rotate tokens if exposed | R-02 | tiny (needs your OK) |
| Before the PR | Guard the null `findOne` result | R-03 | tiny |
| Should do | Add the `/wishlist` route test | R-06 | small |
| Should do | Cover the two controller branches | R-07 | small |
| Optional | Extract the limit-message constant and shared test helpers | R-08 | small |
| Optional | Everything else (R-04, R-05, R-09 to R-16) | - | decisions or accepted risks |

Nothing above has been changed; this review was read-only.

## 6. Notes on the automated first pass

An automated pass produced 10 findings. All were re-checked against the code: R-01, R-02, R-03, R-04, R-05, R-09, R-10, R-11, R-12 and R-15 are confirmed in the form above. One claim was not accepted as stated: that stray empty lockfiles were created by this work. They predate it (dated 2026-12-03, listed as untracked in the initial git status), so they are recorded as hygiene only. The coverage, audit and test figures here come from commands run during this review.

## 7. Approval

- [x] Human reviewer selected R-01, R-02 and R-03 for fixing (2026-12-05). They are applied (section 8).
- [x] Human reviewer approval ("Approved") received 2026-12-05. The review is closed with R-04 to R-16 left open as accepted risks or optional follow-ups (carried into `verification.md` section 7). Cleared to proceed to the Verification and PR Description phases.

## 8. Resolutions applied

| Finding | Change | Evidence |
|---|---|---|
| R-01 | `client/src/components/WishlistNotice.jsx`: Dismiss renders only when `loaded` is true. `WishlistNotice.test.jsx`: the failed-load test now asserts there is no Dismiss button (Retry still shown, hearts disabled until it succeeds). | Client suite 43 of 43 passing; build succeeds. The "can be dismissed" test (loaded list) still passes. |
| R-02 | New root `.gitignore` containing `.mcp.json`. | `git check-ignore -v .mcp.json` matches `.gitignore:2`; `.mcp.json` no longer appears in `git status`. Tokens were not touched. |
| R-03 | `server/controllers/wishlistController.js`: the rank count runs only if `findOne` returned a row (`saved ? count : 0`). New test in `tests/wishlist.test.js` mocks `findOne` to return `null`. | The new test **failed before the fix** (expected 201, received 500) and passes after. Backend suite 40 of 40 passing. |

Totals after the fixes: backend 40 tests, client 43 tests, 83 in all.
