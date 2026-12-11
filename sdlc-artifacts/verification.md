# Verification Report: Wishlist & Saved Items

| Field | Value |
|---|---|
| Status | **APPROVED** by human reviewer on 2026-12-05 (HITL gate, SDLC Verification) |
| Epic / Stories | EPMCDMETST-74639 / EPMCDMETST-74642 (API), EPMCDMETST-74643 (UI) |
| Branch | `implementation-plan` (uncommitted working tree) |
| Environment | Windows 11, Node v26.13.1, Mongoose 8.24.2, React 18 + Vite 5; tests run against an in-memory MongoDB |
| Inputs | `requirements.md`, `architecture.md` Rev 2, `design-review.md`, `impl-plan.md`, `code-review.md` (all approved 2026-12-05) |
| Verdict | **Verified, with documented gaps.** All 8 API and all 9 UI acceptance criteria have automated evidence (AC-UI-7 was added by the QA run). No open defects of Medium severity or above. The items knowingly left open are listed in section 7 (closed ones are struck through). |
| QA execution record | See `verification-report.md` for raw results, coverage, new tests and mutation checks. Figures below were updated on 2026-12-05 to match that run. |

## 1. Automated results

| Suite | Command | Result |
|---|---|---|
| Backend (Jest + Supertest) | `cd ecommerce-store/server && npm test` | 5 suites, **42 passed**, 0 failed |
| Frontend (Vitest + Testing Library) | `cd ecommerce-store/client && npm test` | 9 files, **49 passed**, 0 failed |
| Frontend production build | `cd ecommerce-store/client && npm run build` | succeeds |
| **Total** | | **91 automated tests passing** |

Backend coverage, measured before the R-03 fix (a null guard and one added test since then):

| File | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| `controllers/wishlistController.js` | 94.6% | 88.9% | 100% | 96.1% |
| `models/Wishlist.js` | 100% | 100% | 100% | 100% |
| `routes/wishlistRoutes.js` | 100% | 100% | 100% | 100% |
| `middleware/wishlistLimiter.js` | 100% | 50% | 100% | 100% |

The table above was measured before the QA run; after it, the wishlist controller is at 100% statements and lines (95% branches). Frontend coverage, measured in the QA run with `@vitest/coverage-v8`, is **94.4% statements** across the wishlist-related files (see `verification-report.md` section 4).

## 2. Acceptance criteria traceability

### EPMCDMETST-74642 (API)
| AC | Criterion | Evidence |
|---|---|---|
| AC-API-1 | Add, appears in list, persists | `wishlist.test.js`: "adds a product (201) and it appears in the list"; "persists across sessions" |
| AC-API-2 | Remove | "removes a saved product" |
| AC-API-3 | List with product details, newest first | GET tests: empty list, ordering, summary fields only |
| AC-API-4 | Duplicate handled | "is idempotent: adding twice returns 200 and keeps one row"; concurrency test: 20 parallel adds, one row, no 5xx; DB-level unique index test |
| AC-API-5 | Unauthenticated returns 401 | 12 parameterized tests (no, malformed, expired, deleted-user token on all 3 routes) plus "does not create rows for unauthenticated adds" |
| AC-API-6 | User isolation | "never exposes or alters another user's wishlist" |
| AC-API-7 | Invalid product | 404 unknown product, 400 malformed id, nothing created |
| AC-API-8 | Remove absent is idempotent | "is idempotent when the product is not saved"; stale row removable |

### EPMCDMETST-74643 (UI)
| AC | Criterion | Automated evidence | Manual evidence |
|---|---|---|---|
| AC-UI-1 | View wishlist with details | `WishlistPage.test.jsx`: list, prices, links, out-of-stock badge | Yes |
| AC-UI-2 | Remove in UI, persists | "removes an item from the list without a reload"; revert on failure | Yes, plus hard reload |
| AC-UI-3 | Empty state with "Continue shopping" | empty state tests; switch to empty after last removal | Yes |
| AC-UI-4 | Save from listing and details | `WishlistButton`, `ProductCard` tests | Yes, both pages |
| AC-UI-5 | Toggle off | "removes the product when it is already saved" | Yes |
| AC-UI-6 | Guest redirected to login and returned | `WishlistButton` guest test | Yes |
| AC-UI-7 | `/wishlist` protected | `App.test.jsx`: guest redirected without calling the API; logged-in user sees the page; guest returns to `/wishlist` after login (added by the QA run; fails if the route is made public) | Yes: guest to `/login`, then back to `/wishlist` after login |
| AC-UI-8 | Failure shows message, state not changed | `WishlistContext` rollback tests; `WishlistNotice` test | **Not observed live** |
| AC-UI-9 | Loading state | "shows a loader while the wishlist is loading" | Briefly observed |

## 3. Requirement coverage

| Area | Requirements | Verified by |
|---|---|---|
| Backend behavior | FR-API-1 to FR-API-8 | AC-API tests above; projection test confirms no `description` or `reviews` in list items |
| UI behavior | FR-UI-1 to FR-UI-7 | AC-UI tests above; header link and badge: `Header.test.jsx` and manual |
| Security (NFR-1) | JWT-only, user from `req.user`, id validation | 401 and isolation tests; code review section 3 |
| Reliability (NFR-2) | Handlers routed to error middleware | All controllers use `asyncHandler`; 400/404 tests |
| Data integrity (NFR-3) | Uniqueness at DB level | Unique index test; duplicate create rejects with code 11000 |
| Performance (NFR-4) | No N+1, cap | One `find().populate()` per list; cap tests; burst of 120 parallel adds left exactly 100 rows (4 of 4 runs) |
| UX and accessibility (NFR-5) | Labels, loading and error states | `aria-pressed` and label assertions, `role="alert"` banner; **no automated accessibility audit was run** |
| Compatibility (NFR-6) | Responsive | Manual check at 390 px width; found a header overflow, fixed and re-checked. Only Chromium via Playwright was used. |
| Testability (NFR-7) | Jest, Supertest, RTL | In place. E2E (Playwright) intentionally skipped. |
| Consistency (NFR-8) | Existing patterns | Routes/controller/model split, Context API, shared Axios instance |

## 4. Design-review mitigations

| ID | Mitigation | Verification |
|---|---|---|
| DR-01 | `{product: 1}` index | Index test asserts both indexes |
| DR-02 | Verified cap | Cap tests; 120-request bursts keep exactly 100 (see R-05 for the edge case) |
| DR-03 | No cross-user state | Two context tests (logout and user switch mid-request) |
| DR-04 | Heart disabled before load | Context and button tests |
| DR-05 | Client count, stale-row healing | Header badge tests; stale-row GET test |
| DR-06 | 401 forces logout | Context test; manual stale-session check found and fixed a redirect loop on `/login` (test added) |
| DR-07 | Per-user mutation limit | Rate-limit test (429 for the user, not for others or GET) |
| DR-08 | Seed wipes `Wishlist` | Code change only. **Not executed**: `npm run seed` would wipe the Atlas dev database. |
| DR-09 | Memoized context | Code only; no performance test |
| DR-10 | Cleanup failure does not fail admin delete | `productDeleteCleanup.test.js`; cleanup on admin delete also confirmed live in the browser |

## 5. Manual browser regression pass

Run against an isolated stack: an in-memory API on port 5055 and the Vite client on port 5180, with fresh users and products. The Atlas dev database was never contacted. Servers and screenshots were deleted afterwards.

| Flow | Result |
|---|---|
| Guest sees hearts; no Wishlist link in header | Pass |
| Guest clicks heart, goes to `/login` | Pass |
| Guest opens `/wishlist`, redirected to `/login`, returns to `/wishlist` after login | Pass |
| Save from home page and from details page; header badge counts | Pass |
| Wishlist page lists items newest first; hard reload keeps them | Pass |
| Remove from wishlist page; empty state with "Continue shopping" | Pass |
| Second user sees an empty wishlist (isolation) | Pass |
| Phone width (390 px): header | **Failed, fixed**: the new link made the nav overflow; nav now wraps. Re-checked, pass. |
| Add to cart, cart badge, checkout, place order, order history | Pass; stock decremented 7 to 6 |
| Admin product list and delete (confirm dialog) | Pass |
| Admin deletes a product in a shopper's wishlist, shopper's wishlist empties | Pass |
| Stale saved session on `/login`, then login | **Failed, fixed**: the user stayed on `/login`. Fixed and covered by a new test. |

Console: no errors apart from a missing `favicon.ico`, which predates this work.

## 6. Defects found and fixed during verification

| Source | Defect | Resolution |
|---|---|---|
| Cap load test | Cap verification over-rejected under a 120-request burst (about 11 rows survived) | Rank-by-`_id` verification (exactly 100 survive) |
| Manual, phone width | Header nav overflowed with the new link | CSS wrap plus label padding |
| Manual, stale session | Login stayed on `/login` after a 401 redirect | Skip the redirect on `/login`; test added |
| Code review R-01 | Dismissing a failed-load banner stranded the page | Dismiss shown only after load; test updated |
| Code review R-03 | Null dereference could turn a successful add into a 500 | Guard added; regression test added |
| Code review R-02 | `.mcp.json` credentials not git-ignored | Root `.gitignore` created |

## 7. Known gaps and accepted risks

| Item | Detail | Plan |
|---|---|---|
| ~~AC-UI-7 has no automated test~~ | Closed by the QA run (`App.test.jsx`, R-06) | Done |
| ~~Two backend branches untested~~ | Closed by the QA run: stale-cleanup failure and unexpected-error paths now tested (R-07). Remaining: the limiter's `\|\| 60` default and the swallowed duplicate-key branch (timing dependent). | Done, with the two residuals accepted |
| No E2E suite | Skipped by decision (option C) | Re-evaluate later |
| ~~Frontend coverage not measured~~ | Closed by the QA run: 94.4% statements on wishlist-related files (R-16) | Done |
| Cap edge cases | Pre-check counts not-yet-healed stale rows (R-04); the cap could reach 101 under pathological id ordering (R-05) | Accepted; bounded by the 60 per minute limit |
| AC-UI-8 not seen live | Failure path verified by unit tests only | Accepted |
| Seed script change not executed | Would wipe the dev database (DR-08) | Accepted |
| Tokens in `.mcp.json` | Now ignored; whether they were ever exposed is unknown | **Owner action: decide on rotation** |
| Pre-existing issues | Production `npm audit` findings (server 5, client 4); 7-day non-revocable JWT in `localStorage`; no `trust proxy`; stack traces depend on `NODE_ENV` | Out of scope; tech debt |
| Stray untracked files | Two empty `package-lock.json` files, `.claude/` | Do not stage |

## 8. Approval

- [x] Human reviewer approval ("Approved") received 2026-12-05. Committing, pushing and opening the PR still require a separate explicit request.
