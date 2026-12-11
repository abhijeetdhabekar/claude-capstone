# Design Review: Wishlist & Saved Items (Security and Architecture)

| Field | Value |
|---|---|
| Status | **APPROVED** by human reviewer on 2026-12-05; all proposed mitigations accepted and applied to `architecture.md` Rev 2 (HITL gate, SDLC Step 3) |
| Reviewed artifact | `sdlc-artifacts/architecture.md` (approved 2026-12-05, ADR-1 option B) |
| Reviewer role | Security reviewer per `.claude/agents/design-reviewer.md` (JWT, IDOR, race conditions, indexing) |
| Method | Read the architecture against the real code (`authMiddleware`, `authController`, `generateToken`, `errorMiddleware`, `server.js`, `productController`, `seed.js`, `CartContext`, `AuthContext`, axios client). Ran a Node check against the installed Mongoose. Printed no secrets. |
| Verdict | **Approve with conditions.** The core design is sound. Fix findings DR-01 to DR-06 in `architecture.md` before the Implementation Plan. DR-07 to DR-10 can be handled in the plan as tasks. |

## 1. Summary

No critical or high-severity flaws were found. The IDOR posture, JWT use and input validation are structurally correct. The six conditions are two scalability and abuse issues (a missing index, a bypassable cap) and four client-state and consistency issues. Two statements in the architecture are factually wrong (DR-01) and need correcting.

| Severity | Count | IDs |
|---|---|---|
| Critical / High | 0 | - |
| Medium | 3 | DR-01, DR-02, DR-03 |
| Low-Medium | 3 | DR-04, DR-05, DR-06 |
| Low | 4 | DR-07 to DR-10 |
| Informational (pre-existing, out of scope) | 5 | PX-1 to PX-5 |

## 2. Findings

### DR-01 (Medium, performance/correctness): Missing `{ product: 1 }` index; two index claims are wrong
- **Where:** architecture ADR-1 table ("`deleteMany({product})`, indexed") and 5.1 (compound index "serves `find({user}).sort({createdAt:-1})`").
- **Problem:** The only index is unique `{user, product}`. A query on `product` alone cannot use it (`user` is the prefix), so `deleteProduct` cleanup does a full collection scan on the table that grows with every save. The unique index also does not provide `createdAt` ordering; the sort is in memory (fine at 100 docs, but the doc says otherwise).
- **Mitigation (proposed):** add a second index `{ product: 1 }` for cleanup. Keep the sort in memory (max 100 rows per user) and correct the wording. Optionally use `{ user: 1, createdAt: -1 }` only if profiling shows need.

### DR-02 (Medium, abuse/race): The 100-item cap can be bypassed with concurrent requests
- **Where:** 6.1 ("soft cap, accepted").
- **Problem:** The cap check (`countDocuments`) and the upsert are separate operations. N parallel POSTs for different products all read a count below 100 and all insert. The only bound is the global IP limit (500 requests per 15 minutes), so one user can store roughly 600 rows. That defeats NFR-4 and lets one account grow the collection and the populate cost of `GET`.
- **Mitigation (proposed):** after the upsert, if it created a row, recount; if the count exceeds 100, delete the row just created and return 400. Under concurrency this may over-reject, which is the safe direction, and it bounds growth to the cap. Add a test with parallel adds. This replaces the "accepted soft cap" risk in the architecture.

### DR-03 (Medium, security/client state): Wishlist state can leak across users or apply stale responses
- **Where:** ADR-4/ADR-5, `WishlistContext`.
- **Problem:** The design resets state on logout but does not guard in-flight requests. If user A logs out and user B logs in (same tab) while A's `GET` or `POST` is still pending, A's response can land in B's context, showing A's saved products to B and attributing A's optimistic toggle to B's list. The token comes from shared `localStorage`, so each response is authentic to whoever sent it; the issue is applying it to the wrong session.
- **Mitigation (proposed):** key all state to `user._id`. Use an `AbortController` (or a request-generation counter) per session and discard any response whose generation or user id no longer matches. Reset `items`, `ids`, `loaded` and the in-flight map whenever `user?._id` changes. Add an RTL test that switches users mid-request.

### DR-04 (Low-Medium, correctness): Heart can issue the wrong action before the list has loaded
- **Where:** `WishlistButton` / `isSaved`.
- **Problem:** Until the first `GET` completes, every heart shows "unsaved". Clicking a product that is already saved sends a `POST` (a no-op) instead of the intended remove, and the UI then shows it as saved. This is confusing and contradicts AC-UI-5.
- **Mitigation (proposed):** expose a `loaded` flag; render the button disabled (or as a skeleton) until `loaded` is true; `toggle` does nothing before then.

### DR-05 (Low-Medium, consistency): `count` can disagree between endpoints
- **Where:** 6 (`count` in all three responses) and 6.1.
- **Problem:** `GET` computes `count` after dropping deleted products (ADR-3), but mutations return `countDocuments`, which includes stale rows. The cap check also counts stale rows, so a user can be blocked by entries they cannot see. The header badge could flicker between two numbers.
- **Mitigation (proposed):** the client derives its badge from `items.length` and ignores server `count` after the first load. Server-side, make `GET` also bulk-delete rows with a missing product (best-effort, no failure on error) so stale rows self-heal. Keep `count` in the contract for tests only.

### DR-06 (Low-Medium, auth handling): 401 leaves the UI "logged in" with failing wishlist calls
- **Where:** `api/axios.js` interceptor plus `WishlistContext`.
- **Problem:** On a 401 (expired 7-day token, deleted user) the interceptor removes `token` and `user` from `localStorage`, but `AuthContext` keeps `user` in React state. The header still shows Logout/Wishlist, the heart still appears usable, and each toggle fails and rolls back with an error. `PrivateRoute` also still lets the user into `/wishlist`. This is pre-existing behavior that the wishlist makes much more visible.
- **Mitigation (proposed):** on a 401 from any wishlist call, `WishlistContext` calls `logout()` from `AuthContext` and navigates to `/login` with `state.from`. Do not change the global interceptor in this feature (note it as tech debt, PX-1).

### DR-07 (Low, abuse): No per-user limit on wishlist mutations
- **Problem:** Only the global per-IP limiter applies, which is generous (500 per 15 minutes) and, without `trust proxy` (PX-2), may be keyed on a proxy address.
- **Mitigation (proposed):** add a small `rateLimit` on `POST`/`DELETE` keyed by `req.user._id` (for example 60 per minute), mounted after `protect`.

### DR-08 (Low, data hygiene): `seed.js` will orphan wishlist rows
- **Problem:** `config/seed.js` runs `Order.deleteMany()`, `Product.deleteMany()`, `User.deleteMany()` but not the new collection. After a reseed, `Wishlist` holds rows for users and products that no longer exist; unique-index conflicts are impossible but counts and cleanup get noisy.
- **Mitigation (proposed):** add `Wishlist.deleteMany()` to the seed script (task for the plan).

### DR-09 (Low, performance): Context value re-renders every product card
- **Problem:** Every `ProductCard` (12+ on the home page) consumes `WishlistContext`; an unmemoized value re-renders all of them on any toggle.
- **Mitigation (proposed):** `useMemo` the context value, `useCallback` the actions, wrap `WishlistButton` in `React.memo`, and keep `ids` as a `Set` identity that changes only on actual change.

### DR-10 (Low, integrity): Product delete and wishlist cleanup are not atomic
- **Problem:** `deleteProduct` deletes the product and then the wishlist rows; a failure in between leaves stale rows.
- **Mitigation (accept):** already covered by ADR-3 (null filtering) plus DR-05's self-heal. Wrap the cleanup so its failure is logged but does not fail the admin delete.

## 3. Verified OK (no action)

| Area | Evidence |
|---|---|
| IDOR on wishlist routes | Routes take `productId`, not a wishlist-row id; every query is scoped by `req.user._id`; there is no way to name another user. Add a test (user B cannot see or alter user A's rows) and a code-review checklist item that every `Wishlist` query includes `user`. |
| JWT verification | `protect` uses `jwt.verify` with `JWT_SECRET`; string secrets restrict `jsonwebtoken` 9 to HMAC algorithms, so `alg: none` and key-confusion attacks do not apply. A deleted user returns 401. |
| Secret handling | `server/.env` is git-ignored and not tracked; `JWT_SECRET` is 128 characters. |
| ObjectId validation | Ran `mongoose.isValidObjectId` on Mongoose 8.24.2: 12-character strings and bad hex are rejected, so malformed ids give 400 as AC-API-7 requires. |
| CSRF | Auth is a Bearer header, not a cookie, so CSRF does not apply. Keep it that way; if the JWT ever moves to a cookie, CSRF protection becomes mandatory. |
| CORS | Fixed single origin from `CLIENT_URL`. |
| Injection and mass assignment | No request body is read; only a validated ObjectId param is used. |
| XSS | Product fields render through React text nodes; `image` is only used as an `<img src>`. |
| Open redirect | Guest redirect uses router `state.from.pathname` (internal path only). |
| Duplicate-key race | Unique index plus catching `11000` as success is correct. Note: `updateOne` with upsert and `$setOnInsert` on the same fields as the filter is valid MongoDB, but confirm in the Supertest suite. |

## 4. Pre-existing issues (informational, out of scope for this feature)

| ID | Issue | Recommendation |
|---|---|---|
| PX-1 | JWTs last 7 days (`JWT_EXPIRE`), cannot be revoked, are not invalidated on password change, and are stored in `localStorage` (readable by any XSS). The 401 interceptor does not update `AuthContext`. | Track as tech debt: shorter access token plus refresh, or httpOnly cookie with CSRF protection. |
| PX-2 | `server.js` has no `app.set('trust proxy', ...)`; behind a proxy the IP limiter keys on the proxy address. | Set it when the deployment topology is known. |
| PX-3 | `errorHandler` returns `err.stack` unless `NODE_ENV === 'production'`; the local `.env` is not production. | Ensure `NODE_ENV=production` in deploys; consider never returning stacks. |
| PX-4 | `jwt.verify` does not pin `algorithms`. Safe by default today. | Pin `['HS256']` as defense in depth. |
| PX-5 | `server/package.json` has no test tooling. | First task in the Implementation Plan. |

## 5. Required changes to `architecture.md` (once approved)

1. ADR-1 table and 5.1/5.2: add index `{ product: 1 }`; correct the "indexed" and "serves the sort" wording (DR-01).
2. 6.1: replace the soft cap with post-insert verification and rollback (DR-02).
3. ADR-4/ADR-5 and 5.3: session-scoped state with request guard, `loaded` flag, 401 handling via `logout()`, memoization (DR-03, DR-04, DR-06, DR-09).
4. 6 and 6.1: client-derived count, best-effort stale-row cleanup on `GET` (DR-05, DR-10).
5. 5.1: add per-user mutation rate limiter (DR-07) and seed update (DR-08).
6. 9: add the new tests: parallel-add cap, cross-user isolation, user switch mid-request, 401 logout, heart disabled before load.
7. 10: update the risks table (soft cap removed; PX items listed).

## 6. Approval

- [x] Human reviewer approval ("Approved") received 2026-12-05. All mitigations DR-01 to DR-10 accepted without changes and folded into `architecture.md` Rev 2. Cleared to proceed to Step 4 (Implementation Plan).
