# Add wishlist: save products for later (API + UI)

| Field | Value |
|---|---|
| Status | **APPROVED** by human reviewer on 2026-12-05 (HITL gate, release engineering). Branch pushed in commit `e39d261`; PR opened on 2026-12-11 with explicit human approval. |
| Merge | `implementation-plan` into `main` (single working branch by decision) |
| Jira | Epic [EPMCDMETST-74639](https://jiraeu.epam.com/browse/EPMCDMETST-74639) Wishlist & Saved Items; stories [EPMCDMETST-74642](https://jiraeu.epam.com/browse/EPMCDMETST-74642) (API, 8 pts) and [EPMCDMETST-74643](https://jiraeu.epam.com/browse/EPMCDMETST-74643) (UI, 5 pts). Gap G-01, theme T-01. |
| Size | 14 modified files (+262 / -146, lockfiles excluded), 27 new source, test and config files (12 server, 15 client), 91 automated tests |
| Synthesized from | `requirements.md`, `architecture.md` (Rev 2), `design-review.md`, `impl-plan.md`, `code-review.md`, `verification.md`, `verification-report.md` (all approved 2026-12-05) |

---

## 1. Summary

### What and why
Customers had no way to save a product for later. This PR adds a wishlist so logged-in shoppers can save products from the listing and details pages, review them on a protected `/wishlist` page, and remove them. The goal from the epic is more repeat visits and better conversion on longer-consideration purchases.

### Behavior
| Area | What a user or client sees |
|---|---|
| Save / unsave | A heart button on every product card and on the product details page. Saved state shows a filled red heart. Saving works for out-of-stock products too. |
| Wishlist page | `/wishlist` (login required) lists saved products newest first, with a Remove button per item, a count in the title, and an empty state with a "Continue shopping" link. |
| Header | A "Wishlist" link with a count badge, shown only when logged in. |
| Guests | Clicking a heart, or opening `/wishlist`, sends the guest to login and returns them to the page afterwards. There is no guest wishlist. |
| Errors | A failed save or remove reverts the heart and shows a dismissible banner. A failed first load shows a Retry button. An expired session logs the user out and redirects to login. |

### API
| Method and path | Purpose | Success | Errors |
|---|---|---|---|
| `GET /api/wishlist` | List my saved products (newest first) | `200 { success, count, wishlist: [product summary] }` | 401 |
| `POST /api/wishlist/:productId` | Save a product (idempotent) | `201` new, `200` already saved: `{ success, productId, saved: true, count }` | 400 invalid id or 100-item limit, 401, 404 unknown product, 429 |
| `DELETE /api/wishlist/:productId` | Remove (idempotent) | `200 { success, productId, saved: false, count }` | 400 invalid id, 401, 429 |

All routes need a valid JWT. Writes are limited to 60 per minute per user (`WISHLIST_RATE_LIMIT_MAX` overrides). A product summary is `{ _id, name, price, image, category, brand, countInStock, rating, numReviews }`.

### Key design decisions (full rationale in `architecture.md`)
| Decision | Choice | Why |
|---|---|---|
| Storage | New `Wishlist` collection, one row per user and product | Unique index enforces no duplicates at the database; keeps data off the auth path; gives a save date; makes cleanup cheap. The committed controller assumed a `User.wishlist` array that did not exist, so it could not run. |
| Duplicates and removal | Idempotent POST and DELETE | Retries and double clicks are safe. |
| Cap | 100 items, verified after insert by `_id` order | Keeps exactly the first 100 under parallel requests. The first attempt over-rejected badly (about 11 of 120 survived) and was replaced. |
| Stale data | Deleted products are filtered, healed on `GET`, and removed on admin delete | Wishlists never break or silently fill up. |
| Client state | Dedicated `WishlistContext`, optimistic updates with rollback | Instant feedback; failures revert only the affected product. |
| Scope decisions | Logged-in only (D-1); heart entry points added to the UI story (D-2) | From the requirements clarification step. |

### Scope
**Not included:** guest or localStorage wishlists, sharing or social features, multiple lists, "move to cart", price alerts.

---

## 2. Changes made

### Backend (`ecommerce-store/server`)
| File | Change |
|---|---|
| `models/Wishlist.js` | **New.** `{ user, product }` with timestamps; unique `{user, product}` index and a `{product}` index. |
| `controllers/wishlistController.js` | **Rewritten.** `getWishlist`, `addToWishlist`, `removeFromWishlist`; every query scoped to `req.user._id`; no request body read. |
| `routes/wishlistRoutes.js` | **New.** `protect` on all routes; limiter on POST and DELETE. |
| `middleware/wishlistLimiter.js` | **New.** Per-user rate limit keyed by user id. |
| `app.js` | **New.** The Express app, split out of `server.js` so Supertest can import it; mounts `/api/wishlist`; request logging is off when `NODE_ENV=test`. |
| `server.js` | **Reduced** to loading env, connecting to the database and listening. Startup behavior is unchanged. |
| `controllers/productController.js` | `deleteProduct` also removes that product's wishlist rows; a cleanup failure is logged and never fails the delete. |
| `config/seed.js` | Wipes the wishlist collection with the others. |
| `package.json`, `jest.config.js`, `tests/` | Test tooling and 42 backend tests (see section 3). |

### Frontend (`ecommerce-store/client`)
| File | Change |
|---|---|
| `context/WishlistContext.jsx` | **New.** Items, loaded and error state, optimistic toggle, per-user session guard, 401 handling. |
| `components/WishlistButton.jsx` | **New.** Accessible heart (`aria-pressed`, labelled), disabled until loaded and while updating. |
| `components/WishlistNotice.jsx` | **New.** Global error banner with Retry (failed load) and Dismiss (after load). |
| `pages/WishlistPage.jsx` | **New.** Loader, list, Remove, empty state, load-failure message. |
| `components/ProductCard.jsx` | Wrapped in a container; the heart is a **sibling** of the card link, not inside it. Optional `children` slot. |
| `pages/ProductDetailsPage.jsx` | Heart added next to Add to Cart. |
| `components/Header.jsx` | Wishlist link and count badge for logged-in users. |
| `App.jsx`, `main.jsx` | `/wishlist` route inside the existing `PrivateRoute`; provider and banner mounted. |
| `styles/index.css` | Heart, banner, remove button, header wrap on narrow screens. |
| `package.json`, `vite.config.js`, `src/test/`, tests | Vitest and Testing Library setup; 49 frontend tests. |

### Other
| File | Change |
|---|---|
| `README.md` | Wishlist feature bullet, API table rows, a Testing section. |
| `.gitignore` (repo root, new) | Ignores `.mcp.json`, which holds access tokens. |
| `sdlc-artifacts/` | Eight documents: requirements, architecture, design review, implementation plan, code review, verification, QA execution report, and this description (see the index at the end). |

### Dependencies
No new **production** dependencies. New **dev** dependencies: `jest`, `supertest`, `mongodb-memory-server` (server); `vitest`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/*` (client).

### Deployment and operations notes
- **Migration:** none. The `wishlists` collection and its two indexes are created by Mongoose when the app first connects. There is no data to backfill.
- **Configuration:** optional `WISHLIST_RATE_LIMIT_MAX` (default 60 writes per minute per user). No other new settings.
- **Rollback:** revert the PR. An unused `wishlists` collection left behind is harmless.
- **Seed script:** `npm run seed` now also clears wishlists. It wipes users, products and orders as before, so do not run it against a database you want to keep.

---

## 3. Test evidence

### Results
| Suite | Result |
|---|---|
| Backend (`cd ecommerce-store/server && npm test`) | **42 passed**, 0 failed, 5 suites |
| Frontend (`cd ecommerce-store/client && npm test`) | **49 passed**, 0 failed, 9 files |
| Production build (`npm run build`) | Succeeds |
| **Total** | **91 automated tests passing** |

Tests run against an in-memory MongoDB and need no `.env` or real database. The first backend run downloads a MongoDB binary for `mongodb-memory-server`.

### Coverage
| Scope | Statements | Notes |
|---|---|---|
| Wishlist controller | 100% (lines 100%, branches 95%) | |
| Wishlist model, routes, limiter | 100% lines | Limiter default value branch untested |
| Wishlist-related frontend files | 94.4% | The three files under 100% are existing pages (ProductDetailsPage, Header, ProductCard); the gaps are in code this PR did not change. |

### Acceptance criteria traceability
| Criteria | Evidence |
|---|---|
| AC-API-1 to AC-API-8 (add, remove, list, duplicates, 401, isolation, invalid product, idempotent remove) | `server/tests/wishlist.test.js` plus concurrency, rate-limit and cleanup suites |
| AC-UI-1 to AC-UI-3 (view, remove, empty state), AC-UI-9 (loading) | `WishlistPage.test.jsx` and manual |
| AC-UI-4, AC-UI-5 (save from listing and details, toggle) | `WishlistButton`, `ProductCard`, `ProductDetailsPage` tests and manual |
| AC-UI-6 (guest redirect), AC-UI-7 (route protected) | `WishlistButton` and `App` tests and manual |
| AC-UI-8 (failure shows a message, state reverts) | `WishlistContext` and `WishlistNotice` tests |

### Design-review mitigations
All ten findings from the design review (DR-01 to DR-10) are implemented and tested: the `{product}` index, the verified cap, no cross-user state leaks, disabled hearts before load, client-derived badge count and stale-row healing, 401 handling, per-user rate limit, seed wipe, memoization, and non-failing cleanup. The seed change is code only; it was not executed because it would wipe the dev database.

### Do the tests catch regressions?
Three deliberate breaks were made and each was caught by the new tests, after which the files were restored byte-identical: swallowing unexpected database errors on add, removing the heart from the details page, and making `/wishlist` public.

### Manual browser regression
Run against an isolated in-memory API, never the Atlas database:
- Guest sees hearts and no Wishlist link; clicking a heart or opening `/wishlist` goes to login and returns afterwards.
- Save from the home page and the details page, badge counts, list order, persistence after a hard reload, remove, empty state.
- A second user sees an empty list (isolation).
- Existing flows: add to cart, checkout, place order (stock decremented), order history, admin product list and delete.
- Admin deleting a product that is in a wishlist empties it for the shopper.
- Phone width (390 px).

### Defects found and fixed during verification
| Source | Defect | Fix |
|---|---|---|
| Load test | Cap over-rejected under bursts | Rank by `_id` |
| Manual, phone width | Header overflowed with the new link | Nav wraps |
| Manual, stale session | Login stayed on `/login` after a 401 redirect | Skip redirect on `/login`; test added |
| Code review R-01 | Dismissing a failed-load banner left the page stuck | Dismiss only after load; test added |
| Code review R-03 | A vanished row could turn a successful add into a 500 | Guard; regression test added |
| Code review R-02 | `.mcp.json` credentials were not ignored | Root `.gitignore` |

Full detail: `verification.md` and `verification-report.md`.

---

## 4. Known limitations

| Limitation | Impact and handling |
|---|---|
| **No browser-level (Playwright) end-to-end suite** | Skipped by decision. Flows are covered by component and route tests plus the manual regression above. |
| **A failed save showing the banner was not observed live** | Covered by unit tests only. |
| **Cap edge cases** | The pre-check counts stale rows until the next list load (R-04). Under pathological id ordering the cap could reach 101 (R-05). Bounded by the 60 per minute write limit. Accepted. |
| **Cap is per user, not global** | A user can hold at most 100 items; there is no storage quota per deployment. |
| **No automated accessibility audit; Chromium only** | Roles, labels and `aria-pressed` are asserted in tests; no axe run; manual checks used one browser. |
| **Seed change not executed** | It would wipe the dev database. |
| **Heart and Remove both appear on the wishlist page** | Deliberate for discoverability (R-11). |
| **Product-delete cleanup lives in one controller** | Any new code path that deletes products must repeat it (R-12). A Mongoose hook would cover all paths. |
| **Pre-existing, untouched** | Production `npm audit` findings (server 5, client 4), a 7-day non-revocable JWT kept in `localStorage`, no `trust proxy` setting, stack traces returned unless `NODE_ENV=production`. Tracked as tech debt, outside this PR. |
| **Dev-only audit growth** | The new test tooling adds dev-only audit findings (client 11 to 15 including the coverage tool). Nothing ships to production from them. |
| **Jira drift** | The heart entry points were added to story 74643's scope during requirements. The Jira story text should be updated to match. |

---

## 5. Reviewer checklist

### Correctness and scope
- [ ] Behavior matches the table in section 1 and the 17 acceptance criteria in `requirements.md`.
- [ ] Guest-only-login and the logged-in-only scope are what you want (no guest wishlist).
- [ ] Saving out-of-stock products is acceptable.
- [ ] The cap of 100 and the message "Wishlist limit reached (100 items)" are acceptable.

### Security
- [ ] Every `Wishlist` query includes `user: req.user._id`; no handler reads a request body (`wishlistController.js`).
- [ ] `router.use(protect)` precedes all routes; the limiter runs after it and is keyed by user id.
- [ ] `productId` is validated as an ObjectId before use; unknown ids return 404.
- [ ] No secrets in the diff; `server/.env` is untracked; `.mcp.json` is ignored.
- [ ] Responses expose only the product summary fields (no `description` or `reviews`).

### Backend
- [ ] Unique `{user, product}` and `{product}` indexes in `models/Wishlist.js`.
- [ ] Upsert and duplicate-key handling in `addToWishlist`; cap verification after insert.
- [ ] `server.js` / `app.js` split preserves startup behavior (`npm run dev`, `npm start`).
- [ ] Product delete still succeeds when wishlist cleanup fails.

### Frontend
- [ ] The heart is not nested inside the card link; clicking it never navigates.
- [ ] Optimistic updates revert on failure; stale responses after logout or user change are discarded.
- [ ] Loading, error, empty and retry states all render; Dismiss is hidden while the list has not loaded.
- [ ] Header layout at phone width; no horizontal overflow when logged in.

### Tests
- [ ] `cd ecommerce-store/server && npm test` passes (42).
- [ ] `cd ecommerce-store/client && npm test` passes (49) and `npm run build` succeeds.
- [ ] Spot-check that the tests assert behavior, not mocks only (for example the concurrency and user-switch tests).

### Manual check (about 3 minutes)
- [ ] Log in, heart a few products, open `/wishlist`, reload, remove one, empty it.
- [ ] Open `/wishlist` as a guest and confirm the redirect to login and the return after login.
- [ ] As admin, delete a product that a shopper saved and confirm it disappears from that wishlist.

### Hygiene before merging
- [ ] Stage files by name. **Do not commit:** `.mcp.json` (credentials), the two empty `package-lock.json` files at the repo root and in `ecommerce-store/`, or `.claude/` unless you want to share the agent definitions.
- [ ] Decide whether to rotate the Jira and Confluence tokens in `.mcp.json` (whether they were ever exposed is unknown).
- [ ] Confirm `sdlc-artifacts/` should be part of this PR.
- [ ] Update the Jira text for EPMCDMETST-74643 to include the heart entry points.

---

## SDLC artifact index

| Phase | Document | Status |
|---|---|---|
| Requirements | `sdlc-artifacts/requirements.md` | Approved |
| Architecture | `sdlc-artifacts/architecture.md` (Rev 2) | Approved |
| Design review | `sdlc-artifacts/design-review.md` | Approved |
| Implementation plan | `sdlc-artifacts/impl-plan.md` | Approved, with execution status |
| Code review | `sdlc-artifacts/code-review.md` | Approved (R-01 to R-03 fixed) |
| Verification | `sdlc-artifacts/verification.md` | Approved |
| QA execution | `sdlc-artifacts/verification-report.md` | Approved |
| PR description | `sdlc-artifacts/pr-description.md` (this document) | Approved |

🤖 Generated with [Claude Code](https://claude.com/claude-code)
