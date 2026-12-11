# Verification Report (QA Execution): Wishlist & Saved Items

| Field | Value |
|---|---|
| Status | **APPROVED** by human reviewer on 2026-12-05; `verification.md` and `pr-description.md` updated to match (HITL gate, QA execution) |
| Role | QA engineer per `.claude/agents/qa-engineer.md` |
| Relationship to `verification.md` | `verification.md` (approved) is the requirement-traceability report. This report is the test **execution** record: raw results, coverage, new tests added in this run, and mutation checks. It supersedes `verification.md` on two points: AC-UI-7 now has automated evidence, and test totals are 91 instead of 83 (section 7). |
| Branch | `implementation-plan` (uncommitted working tree) |
| Environment | Windows 11, Node v26.13.1, Mongoose 8.24.2, Jest 29 + Supertest, Vitest 2.1.9 + Testing Library, in-memory MongoDB (`mongodb-memory-server`) |
| Database used | In-memory only. The Atlas dev database was never contacted. |
| Verdict | **PASS.** 91 of 91 automated tests pass, the production build succeeds, and the new tests were shown to fail when the behavior they guard is broken. |

## 1. Results at a glance

| Suite | Command | Files | Tests | Passed | Failed | Duration |
|---|---|---|---|---|---|---|
| Backend | `cd ecommerce-store/server && npm test` | 5 | 42 | 42 | 0 | 13.3 s |
| Frontend | `cd ecommerce-store/client && npm test` | 9 | 49 | 49 | 0 | 5.2 s |
| **Total** | | **14** | **91** | **91** | **0** | |
| Production build | `cd ecommerce-store/client && npm run build` | | | succeeds (`index-BjsYkCGv.js` 252.98 kB, 81.32 kB gzip) | | 1.2 s |

The 91 tests were run twice more after the work above: once with coverage enabled and once clean after restoring the files used in the mutation checks. All runs agree.

## 2. What QA added in this run

Baseline before any change this run: 83 tests passing (40 backend, 43 frontend). Gaps taken from the baseline coverage and from `code-review.md` (R-06, R-07, R-16):

| New test | File | Closes |
|---|---|---|
| Still returns the list when stale-row cleanup fails | `server/tests/wishlist.test.js` | Uncovered controller line 35 (R-07) |
| Returns 500 and saves nothing on an unexpected database error | `server/tests/wishlist.test.js` | Uncovered controller line 71 (R-07) |
| Guest redirected to login without calling the wishlist API | `client/src/App.test.jsx` | AC-UI-7, previously manual only (R-06) |
| Logged-in user sees the wishlist page | `client/src/App.test.jsx` | AC-UI-7 |
| Guest returns to `/wishlist` after logging in | `client/src/App.test.jsx` | AC-UI-6 and AC-UI-7 |
| Heart shown next to Add to Cart | `client/src/pages/ProductDetailsPage.test.jsx` | AC-UI-4 on the details page |
| Clicking the heart saves the product | `client/src/pages/ProductDetailsPage.test.jsx` | AC-UI-4 |
| Out-of-stock product can be saved while Add to Cart is disabled | `client/src/pages/ProductDetailsPage.test.jsx` | Assumption A-3 |

Also added: dev dependency `@vitest/coverage-v8@^2.1.9` (client) so frontend coverage can be measured (R-16). No production code was changed in this run.

## 3. Backend execution evidence

`npx jest --runInBand --verbose` (42 passed, 0 failed):

```
PASS tests/wishlist.test.js
  authentication on every route (13)
    get / post / delete /api/wishlist ... without a token returns 401         (x3)
    get / post / delete /api/wishlist ... with a malformed token returns 401  (x3)
    get / post / delete /api/wishlist ... with an expired token returns 401   (x3)
    get / post / delete /api/wishlist ... with a deleted user token returns 401 (x3)
    does not create rows for unauthenticated adds
  POST /api/wishlist/:productId (7)
    adds a product (201) and it appears in the list
    is idempotent: adding twice returns 200 and keeps one row
    returns 404 for an unknown product and creates nothing
    returns 400 for a malformed product id
    returns 500 and saves nothing when the database fails unexpectedly        [new]
    still succeeds if the new row disappears before the cap check
    rejects a new product at the cap but still accepts re-adding a saved one
  GET /api/wishlist (6)
    returns an empty list for a new user
    returns items newest first
    returns only the product summary fields
    drops rows whose product was deleted and removes them from the database
    still returns the list when stale-row cleanup fails                       [new]
    persists across sessions (a new token for the same user sees the same list)
  DELETE /api/wishlist/:productId (4)
    removes a saved product
    is idempotent when the product is not saved
    can remove a stale row whose product no longer exists
    returns 400 for a malformed product id
  user isolation (1)
    never exposes or alters another user's wishlist
  schema (2)
    has the unique (user, product) and product indexes
    rejects a duplicate (user, product) pair at the database level
PASS tests/wishlist.concurrency.test.js
    never stores more than the cap under parallel adds of distinct products
    keeps a single row and no server errors for parallel duplicate adds
PASS tests/wishlist.ratelimit.test.js
    limits POST/DELETE per user but not GET or other users
PASS tests/productDeleteCleanup.test.js
    removes wishlist rows of the deleted product only
    still deletes the product when wishlist cleanup fails
PASS tests/smoke.test.js
    GET /api/health returns 200
    GET /api/products returns products from the in-memory database
    rejects a protected route without a token (401)
    accepts a protected route with a valid token (200)

Test Suites: 5 passed, 5 total
Tests:       42 passed, 42 total
```

### Backend coverage (wishlist files plus the touched `productController`)

| File | Statements | Branches | Functions | Lines | Uncovered |
|---|---|---|---|---|---|
| `controllers/wishlistController.js` | **100%** (was 94.6%) | 95% (was 90%) | 100% | **100%** (was 96.1%) | branch at line 71 |
| `models/Wishlist.js` | 100% | 100% | 100% | 100% | |
| `routes/wishlistRoutes.js` | 100% | 100% | 100% | 100% | |
| `middleware/wishlistLimiter.js` | 100% | 50% | 100% | 100% | the `\|\| 60` default (line 6) |
| `controllers/productController.js` (pre-existing file) | 42.1% | 35.3% | 20% | 43.8% | all uncovered lines are in untouched code; the new wishlist cleanup lines are covered |

## 4. Frontend execution evidence

`npx vitest run --reporter=verbose` (49 passed in 9 files, 0 failed):

| File | Tests | Highlights |
|---|---|---|
| `context/WishlistContext.test.jsx` | 11 | load for logged-in user; no API call for guests; optimistic add; rollback on failed add and remove; double-click guard; no action before load; 401 logs out and redirects; **no redirect loop when 401 happens on `/login`**; stale response discarded after logout; **no cross-user leak after switching users mid-request** |
| `components/WishlistButton.test.jsx` | 7 | guest redirect without API call; disabled until loaded and while pending; saved state, save and remove; click does not bubble to a link |
| `pages/WishlistPage.test.jsx` | 7 | loader; list with details and out-of-stock badge; remove without reload; revert on failure; empty state with Continue shopping; switch to empty after last removal; load-failure message |
| `components/ProductCard.test.jsx` | 7 | details and link; out-of-stock badge; heart is a sibling of the link; heart does not navigate; card still navigates; saved state; children slot |
| `components/Header.test.jsx` | 5 | hidden for guests; link to `/wishlist`; no badge at zero; badge count; badge updates on save |
| `components/WishlistNotice.test.jsx` | 4 | nothing without error; error shown and heart reverts; dismiss; Retry after failed load recovers (and no Dismiss while unloaded) |
| `App.test.jsx` | 3 | **[new]** guest redirected from `/wishlist`; logged-in user sees it; guest returns to `/wishlist` after login |
| `pages/ProductDetailsPage.test.jsx` | 3 | **[new]** heart beside Add to Cart; click saves; out-of-stock product can be saved |
| `test/smoke.test.jsx` | 2 | harness smoke |

### Frontend coverage (wishlist-related files; v8 provider)

| File | Statements | Branches | Functions | Uncovered lines |
|---|---|---|---|---|
| **All listed files** | **94.4%** | 86.6% | 63.6% | |
| `App.jsx` | 100% | 100% | 100% | |
| `components/WishlistButton.jsx` | 100% | 100% | 100% | |
| `components/WishlistNotice.jsx` | 100% | 100% | 100% | |
| `pages/WishlistPage.jsx` | 100% | 100% | 100% | |
| `context/WishlistContext.jsx` | 100% | 91.0% | 100% | a few defensive branches |
| `components/ProductCard.jsx` | 100% | 40% | 100% | rating/review fallbacks (15-17), pre-existing markup |
| `components/Header.jsx` | 93.9% | 66.7% | 33.3% | search submit (15-17), pre-existing behavior |
| `pages/ProductDetailsPage.jsx` | 82.6% | 72% | 25% | review form and add-to-cart paths, pre-existing behavior |

The three files below 100% are existing pages; their uncovered lines are not part of the wishlist change.

Note: the test output also contains harmless warnings: React Router v7 future-flag notices and a Node 26 `localStorage` experimental warning (handled in `src/test/setup.js`).

## 5. Do the new tests catch regressions? (mutation checks)

Each production file was deliberately broken, the relevant test run, and the file restored. `cmp` confirmed all three files are byte-identical to their originals afterwards.

| Break introduced | Test run | Result |
|---|---|---|
| Swallow unexpected errors in `addToWishlist` (remove the rethrow) | "returns 500 and saves nothing..." | **Failed** as intended (expected 500, received 200) |
| Remove the heart from `ProductDetailsPage.jsx` | `ProductDetailsPage.test.jsx` | **3 of 3 failed** |
| Move `/wishlist` outside the `PrivateRoute` guard in `App.jsx` | `App.test.jsx` | **2 of 3 failed** (guest redirect and return-after-login; the logged-in test correctly still passes) |

## 6. Acceptance criteria status (after this run)

| Group | Status |
|---|---|
| AC-API-1 to AC-API-8 | All covered by automated tests (see `verification.md` section 2 for the mapping) |
| AC-UI-1 to AC-UI-6, AC-UI-9 | Automated and (where noted in `verification.md`) manually confirmed |
| **AC-UI-7** (`/wishlist` protected) | **Now automated** (`App.test.jsx`); was manual only |
| AC-UI-8 (failure shows message, state unchanged) | Automated (`WishlistContext`, `WishlistNotice`); not observed in a live browser |

## 7. Changes to the numbers in `verification.md`

| Item | `verification.md` | This run |
|---|---|---|
| Backend tests | 40 | 42 |
| Frontend tests | 43 | 49 |
| Total | 83 | **91** |
| Wishlist controller line coverage | 96.1% | **100%** |
| Frontend coverage | not measured | **94.4% statements** on the wishlist-related files |
| AC-UI-7 | manual only | automated |
| Dev dependencies | no coverage tool | `@vitest/coverage-v8` added |

After approval, `verification.md` and `pr-description.md` were updated with these figures (2026-12-05).

## 8. Remaining gaps (not closed)

| Item | Why it is open |
|---|---|
| Limiter default `\|\| 60` and the controller branch at line 71 | The default needs an environment hack to test; the swallowed duplicate-key branch is timing dependent. Low value. |
| No end-to-end (Playwright) suite | Skipped by your decision (option C). Manual browser regression stands in. |
| AC-UI-8 not seen live | Verified by unit tests only. |
| Accessibility | Roles, labels and `aria-pressed` are asserted; no automated accessibility audit (axe) was run. |
| Cross-browser | Manual checks used Chromium only. |
| Seed script change | Not executed (it would wipe the Atlas dev database). |
| Cap edge cases | A pre-check that counts stale rows (R-04) and a theoretical 101st row under pathological id ordering (R-05) remain accepted risks. |

## 9. Dependencies and audit

| Package | Production findings | All findings (incl. dev) |
|---|---|---|
| server | 5 (unchanged) | 26 (unchanged in this run) |
| client | 4 (unchanged) | **15** (was 11 before `@vitest/coverage-v8`: +3 moderate, +1 critical, all dev-only) |

The added coverage tool is a development dependency only; it is not part of the production bundle. Production findings are all pre-existing and out of scope.

## 10. Housekeeping

- Raw logs and coverage output were written to a temp folder (`/tmp/qa`), not the repo. No `coverage/` folder or backup files remain; `git status` shows none.
- New or changed in this run: `server/tests/wishlist.test.js`, `client/src/App.test.jsx`, `client/src/pages/ProductDetailsPage.test.jsx`, `client/package.json` and its lockfile.
- Nothing is committed. Still untracked and not to be staged: the two empty `package-lock.json` files and `.claude/`. `.mcp.json` is now ignored.

## 11. How to reproduce

```bash
cd ecommerce-store/server && npm test                      # 42 tests
cd ecommerce-store/client && npm test                      # 49 tests
cd ecommerce-store/client && npx vitest run --coverage --coverage.reportsDirectory=/tmp/cov
cd ecommerce-store/server && npx jest --coverage --coverageDirectory=/tmp/cov
cd ecommerce-store/client && npm run build
```

## 12. Approval

- [x] Human reviewer approval ("Approved") received 2026-12-05. Committing, pushing and opening the PR still require a separate explicit request.
