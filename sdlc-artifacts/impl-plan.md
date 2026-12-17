# Implementation Plan: Wishlist & Saved Items

| Field | Value |
|---|---|
| Status | **APPROVED** by human reviewer on 2026-12-05, including defaults: `mongodb-memory-server`, Playwright included, single branch `implementation-plan` (HITL gate, SDLC Step 4) |
| Inputs | `requirements.md` (approved), `architecture.md` Rev 2 (approved), `design-review.md` (approved), all 2026-12-05 |
| Jira | Epic EPMCDMETST-74639; stories EPMCDMETST-74642 (API, 8 pts), EPMCDMETST-74643 (UI, 5 pts) |
| Branch | `implementation-plan` only. All work (SDLC documents, code, tests) happens on this one branch; no `feature/*` branch is created off `main` (user decision, 2026-12-05) |
| Note | `.claude/agents/scrum-master.md` is empty; plan follows the approved artifacts and project standards in `.claude/CLAUDE.md`. |

## 1. Approach

Deliver bottom-up in five phases so each phase leaves the app working and testable:

0. **Test foundation and testability refactor** (prerequisite; repo has no test tooling and `server.js` cannot be imported by Supertest).
1. **Backend API** (EPMCDMETST-74642).
2. **Frontend state and plumbing** (context, button, routing).
3. **Frontend UI** (EPMCDMETST-74643).
4. **End-to-end verification and hardening.**

Rules for every task: try/catch (or `asyncHandler`) and input validation on every endpoint; loading and error states on every component; tests written with the task, not after; no commit, push or phase transition without human approval.

## 2. Task breakdown

Estimates are ideal engineering hours (one developer). "Req" and "DR" columns trace to `requirements.md` and `design-review.md`.

### Phase 0: Test foundation and refactor (prerequisite)

| ID | Task | Files | Req / DR | Est. | Depends |
|---|---|---|---|---|---|
| T0.1 | Add backend test tooling: `jest`, `supertest`, `mongodb-memory-server` (dev deps), `jest.config.js`, `npm test` script, test env setup (`JWT_SECRET`, `NODE_ENV=test`). A real MongoDB (memory server) is required, not mocks, because the unique index, upsert and concurrency behavior are under test. | `server/package.json`, `server/jest.config.js`, `server/tests/setup.js` | NFR-7 | 2 | - |
| T0.2 | Split `server.js` into `app.js` (middleware, routes, error handlers, exports `app`) and `server.js` (`connectDB()` + `listen`). Behavior unchanged; verify with existing `npm run dev` and `/api/health`. | `server/app.js` (new), `server/server.js` | NFR-7 | 1.5 | T0.1 |
| T0.3 | Test helpers: create user + JWT, create product, authed request builder; smoke test for `/api/health`, `/api/products`. | `server/tests/helpers.js`, `server/tests/smoke.test.js` | NFR-7 | 1.5 | T0.2 |
| T0.4 | Add frontend test tooling: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`; Vitest config in `vite.config.js`; `npm test` script; render helper wrapping Router + Auth/Wishlist providers; one smoke test. | `client/package.json`, `client/vite.config.js`, `client/src/test/setup.js`, `client/src/test/utils.jsx` | NFR-7 | 2 | - |

### Phase 1: Backend API (EPMCDMETST-74642)

| ID | Task | Files | Req / DR | Est. | Depends |
|---|---|---|---|---|---|
| T1.1 | `Wishlist` model: `user`, `product` refs, timestamps, unique `{user, product}` and `{product}` indexes (set `autoIndex`/`ensureIndexes` in tests). | `server/models/Wishlist.js` | FR-API-4, FR-API-5, NFR-3, DR-01 | 1 | T0.2 |
| T1.2 | Rewrite `wishlistController`: `getWishlist` (find, in-memory newest-first sort, populate projection, `.lean()`, drop null products, best-effort stale-row delete); `addToWishlist` (validate id, product exists, fast-fail cap, upsert with `$setOnInsert`, post-insert cap verification and rollback, 201/200, `11000` treated as 200); `removeFromWishlist` (idempotent `deleteOne`). All scoped by `req.user._id`. | `server/controllers/wishlistController.js` | FR-API-1..8, NFR-1..4, DR-02, DR-05 | 5 | T1.1 |
| T1.3 | Routes: `router.use(protect)`; `GET /`; `POST`/`DELETE /:productId` behind per-user mutation limiter (`keyGenerator: req.user._id`, limiter exported as a factory so tests can lower the limit). Mount `/api/wishlist` in `app.js`. | `server/routes/wishlistRoutes.js`, `server/middleware/wishlistLimiter.js`, `server/app.js` | FR-API-6, DR-07 | 2 | T1.2 |
| T1.4 | `deleteProduct` cleanup: `Wishlist.deleteMany({product})` after delete, failure logged and swallowed. | `server/controllers/productController.js` | DR-10, ADR-3 | 1 | T1.1 |
| T1.5 | Seed script wipes `Wishlist` with the other collections. | `server/config/seed.js` | DR-08 | 0.5 | T1.1 |
| T1.6 | Backend test suite (Jest + Supertest), see section 4.1. | `server/tests/wishlist.test.js`, `server/tests/wishlist.concurrency.test.js`, `server/tests/productDeleteCleanup.test.js` | AC-API-1..8, DR-01, DR-02, DR-05, DR-07, DR-10 | 6 | T1.2, T1.3, T1.4 |
| T1.7 | Manual API check against a seeded local DB (curl/REST client) and update `ecommerce-store/README.md` API table. | `ecommerce-store/README.md` | - | 1 | T1.6 |

**Phase 1 exit:** all backend tests green; manual check done; story 74642 acceptance criteria AC-API-1..8 demonstrably met.

### Phase 2: Frontend state and plumbing

| ID | Task | Files | Req / DR | Est. | Depends |
|---|---|---|---|---|---|
| T2.1 | `WishlistContext` / `WishlistProvider` / `useWishlist`: `items`, `ids` Set, `loading`, `loaded`, `error`, `count = items.length`; `isSaved`, `toggle`, `remove`, `refresh`; fetch on login, reset on logout and on any `user._id` change; session generation + `AbortController` stale-response guard; optimistic update with rollback; per-product in-flight guard; 401 calls `logout()` and navigates to `/login` with `state.from`; memoized value and callbacks. | `client/src/context/WishlistContext.jsx` | FR-UI-4, FR-UI-5, FR-UI-7, DR-03, DR-04, DR-05, DR-06, DR-09 | 6 | T0.4, T1.3 (or mocked API) |
| T2.2 | Mount `WishlistProvider` inside `AuthProvider` in `main.jsx`. | `client/src/main.jsx` | ADR-4 | 0.5 | T2.1 |
| T2.3 | `WishlistButton`: `React.memo`, `type="button"`, `aria-pressed`, `aria-label`, disabled until `loaded` and while pending; guest click navigates to `/login` with `state.from = location`; stops propagation. | `client/src/components/WishlistButton.jsx` | FR-UI-4, FR-UI-5, NFR-5, DR-04, DR-09 | 3 | T2.1 |
| T2.4 | Context and button tests (RTL), see section 4.2. | `client/src/context/WishlistContext.test.jsx`, `client/src/components/WishlistButton.test.jsx` | AC-UI-4..8, DR-03, DR-04, DR-06 | 5 | T2.1, T2.3 |

### Phase 3: Frontend UI (EPMCDMETST-74643)

| ID | Task | Files | Req / DR | Est. | Depends |
|---|---|---|---|---|---|
| T3.1 | Restructure `ProductCard`: wrapper `div` with the `Link` and `WishlistButton` as siblings (no button inside the anchor). Keep existing look. | `client/src/components/ProductCard.jsx`, `client/src/styles/index.css` | FR-UI-4 | 2 | T2.3 |
| T3.2 | Add `WishlistButton` to `ProductDetailsPage` beside Add to Cart. | `client/src/pages/ProductDetailsPage.jsx` | FR-UI-4 | 1 | T2.3 |
| T3.3 | `WishlistPage`: `Loader`, `Message` on error, empty state ("Your wishlist is empty" + **Continue shopping** link to `/`), grid of `ProductCard` plus explicit **Remove** button per item, out-of-stock badge reused. | `client/src/pages/WishlistPage.jsx` | FR-UI-1..3, FR-UI-7 | 3 | T2.1, T3.1 |
| T3.4 | Route `/wishlist` inside the `PrivateRoute` block in `App.jsx`. | `client/src/App.jsx` | FR-UI-1, AC-UI-7 | 0.5 | T3.3 |
| T3.5 | Header: "Wishlist" link with badge from `items.length`, shown only when logged in; reuse `cart-count` styling. | `client/src/components/Header.jsx`, `client/src/styles/index.css` | FR-UI-6, DR-05 | 1.5 | T2.2 |
| T3.6 | Styles: heart button, card wrapper positioning, empty state, responsive grid; match existing tokens. | `client/src/styles/index.css` | NFR-5, NFR-6 | 2 | T3.1, T3.3 |
| T3.7 | Page and card tests (RTL), see section 4.2. | `client/src/pages/WishlistPage.test.jsx`, `client/src/components/ProductCard.test.jsx`, `client/src/components/Header.test.jsx` | AC-UI-1..3, AC-UI-9 | 4 | T3.1..T3.5 |

### Phase 4: E2E, verification and hardening

| ID | Task | Files | Req / DR | Est. | Depends |
|---|---|---|---|---|---|
| T4.1 | Playwright setup (config, `npm run e2e`, seeded test DB and test users), CI-friendly base URL/env. | `e2e/playwright.config.js`, `e2e/helpers.js`, root or `ecommerce-store/package.json` | NFR-7 | 3 | Phases 1-3 |
| T4.2 | E2E specs: save from listing, save from details, view on `/wishlist`, remove, refresh persistence, empty state, guest redirect round trip, direct `/wishlist` as guest, two-user isolation. | `e2e/wishlist.spec.js` | AC-UI-1..7, AC-API-6 | 5 | T4.1 |
| T4.3 | Full regression: run backend, frontend and E2E suites; manual smoke of cart, checkout, orders, admin product delete; `npm run build` for the client; responsive check at mobile width. | - | NFR-6 | 2 | T4.2 |
| T4.4 | Prepare Verification and PR artifacts (`sdlc-artifacts/`), update README, open a PR from `implementation-plan` to `main` (only on approval). | `sdlc-artifacts/*`, `ecommerce-store/README.md` | CLAUDE.md standard 3 | 2 | T4.3 |

### Effort summary

| Phase | Hours | Story |
|---|---|---|
| 0 Foundation | 7 | prerequisite |
| 1 Backend | 16.5 | EPMCDMETST-74642 |
| 2 State and plumbing | 14.5 | EPMCDMETST-74643 |
| 3 UI | 14 | EPMCDMETST-74643 |
| 4 E2E and release | 12 | both |
| **Total** | **64** | about 8 working days for one developer; backend and frontend streams can run in parallel after T0.2/T0.4 |

The Jira story points (8 and 5) understate this because tooling setup (Phase 0) and E2E (Phase 4) are not in either story; recommend raising a technical sub-task or enabler story for Phase 0 and Phase 4.

## 3. Sequence and critical path

```
T0.1 -> T0.2 -> T0.3 -> T1.1 -> T1.2 -> T1.3 -> T1.6 -> T1.7
                          |         \-> T1.4, T1.5
T0.4 ----------> T2.1 (needs API contract; can mock until T1.3) -> T2.2, T2.3 -> T2.4
                  T2.3 -> T3.1, T3.2 -> T3.3 -> T3.4 -> T3.5 -> T3.6 -> T3.7
Phases 1-3 -> T4.1 -> T4.2 -> T4.3 -> T4.4
```

Critical path: T0.1 -> T0.2 -> T1.1 -> T1.2 -> T1.3 -> T1.6 -> T4.1 -> T4.2 -> T4.3 -> T4.4. The frontend stream (T0.4, T2.x, T3.x) runs in parallel against the contract in `architecture.md` section 6 and is integrated at T4.1.

## 4. Test plan by task

### 4.1 Backend (T1.6)
- Add: new (201, row exists), duplicate (200, one row), unknown product (404), malformed id (400), cap: 100 existing then add (400).
- List: newest first, projection excludes `description`/`reviews`, empty list, null products dropped and stale rows deleted (DR-05).
- Remove: existing, absent (idempotent 200), stale entry (product deleted) removable.
- Auth: no token, malformed token, expired token, token for deleted user: all 401 on all three routes.
- Isolation: user B cannot see or remove user A's rows (AC-API-6).
- Concurrency: 120 parallel adds of distinct products by one user never leave more than 100 rows (DR-02); parallel duplicate adds of one product leave one row and no 5xx.
- Index: `{user, product}` unique and `{product}` indexes exist (DR-01).
- Product delete: rows removed; delete still succeeds when cleanup throws (DR-10).
- Rate limit: limiter configured low in the test app returns 429 on mutations, not on `GET` (DR-07).

### 4.2 Frontend (T2.4, T3.7)
- Context: loads on login; resets on logout; switching users mid-request discards the stale response (DR-03); optimistic add and rollback on error; in-flight guard ignores double clicks; `toggle` is a no-op before `loaded` (DR-04); 401 calls `logout()` and redirects (DR-06).
- Button: `aria-pressed` and label reflect state; disabled before load; guest click navigates to `/login` with `state.from`.
- Page: loading, error, empty state with Continue shopping, list, remove updates the list.
- Header: link and badge only when logged in; badge uses client count.
- Card: heart does not trigger navigation to the product page; link still works.

### 4.3 E2E (T4.2)
See T4.2 list; runs against a freshly seeded database.

## 5. Definition of done (per task and overall)

- Acceptance criteria for the mapped requirements pass (AC-API-1..8, AC-UI-1..9).
- All new and existing automated tests pass; client builds with `npm run build`.
- No console errors in the browser during the E2E run; loading and error states present.
- Every wishlist query is scoped by `req.user._id` (checked in code review).
- No secrets added; `.env` remains untracked.
- Artifacts for the phase saved in `sdlc-artifacts/`; human approval recorded before moving on.

## 6. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| `mongodb-memory-server` needs to download a MongoDB binary (blocked or slow on corporate networks) | Phase 0 delay | Cache the binary, or point tests at a local/Docker MongoDB via `MONGO_URI_TEST`; decide at T0.1 |
| `server.js` split (T0.2) touches startup code | Regression in dev/prod start | Keep the diff mechanical; verify `npm run dev`, `/api/health` and production static serving |
| Restructuring `ProductCard` (T3.1) changes existing layout and CSS | Visual regression on home page | Keep class names; visual check at desktop and mobile widths; test card link still navigates |
| Concurrency test is timing dependent | Flaky CI | Assert only invariants (row count <= 100, no 5xx), not ordering |
| Playwright needs a running API, client and seeded DB | Slow or brittle E2E | Single `e2e` script that seeds, starts both servers and waits on health; keep specs few and focused |
| Seed script wipes data, including real local data | Data loss | Use a separate test DB name for tests and E2E; never point tests at the dev DB |
| Story estimates in Jira do not include Phase 0/4 | Schedule surprise | Raise enabler tasks with the BA (see section 2) |
| Pre-existing auth debt (PX-1 to PX-4) | Out of scope | Logged as tech debt; not part of this plan |

## 7. Open points for your decision

1. ~~**Feature branch**~~ **Decided:** single branch `implementation-plan` for all work; no `feature/wishlist` branch.
2. **Test database for Jest:** `mongodb-memory-server` (default in this plan) or a local/Docker MongoDB via env var?
3. **E2E scope:** include Playwright now (Phase 4, about 8 hours) or defer to a follow-up and rely on unit and API tests for this release?

Defaults if you approve without choosing: `mongodb-memory-server`, Playwright included.

## 8. Execution status (added 2026-12-05)

| Tasks | Status | Notes |
|---|---|---|
| T0.1 to T0.4 | Done | Jest, Supertest, `mongodb-memory-server`; Vitest and Testing Library; `server.js` split into `app.js` + `server.js`. |
| T1.1 to T1.6 | Done | Model, controller (cap verification by `_id` rank), routes, per-user limiter, product-delete cleanup, seed wipe, 40 backend tests (one added during code review, R-03). Extra test file `wishlist.ratelimit.test.js` added as planned in review. |
| T1.7 | Partly done | README updated. The manual API check against a seeded database was **not** run: `npm run seed` wipes the Atlas dev database. The Supertest suite and the isolated-browser check replace it. |
| T2.1 to T2.4 | Done | `WishlistContext`, `WishlistButton`, mounting, 18 tests. |
| T3.1 to T3.7 | Done | Card, details page, `WishlistPage`, route, header link and badge, styles, `WishlistNotice` banner, 25 tests. Header wrap fix at phone width and a 401-on-`/login` fix came out of manual checks. |
| T4.1, T4.2 | **Skipped** | Playwright E2E dropped by user decision (option C, 2026-12-05). Replaced by a documented manual browser regression pass. |
| T4.3 | Done | All suites and build run; manual smoke of auth, cart, checkout, orders, admin product delete, and wishlist cleanup on admin delete. |
| T4.4 | Done | `code-review.md`, `verification.md` and `pr-description.md` approved 2026-12-05. Commit and PR creation await an explicit request. |

Final test totals: backend 40, client 43 (83). Delivered effort was well under the 64-hour plan estimate because work was done by an AI assistant with human approval gates; the plan hours were not tracked.

## 9. Approval

- [x] Human reviewer approval ("Approved") received 2026-12-05, confirming the section 7 defaults (items 2 and 3). Cleared to proceed to Step 5 (Implementation), starting with Phase 0.
