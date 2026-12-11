# Architecture: Wishlist & Saved Items

| Field | Value |
|---|---|
| Status | **APPROVED** by human reviewer on 2026-12-05, including ADR-1 option B (separate `Wishlist` collection) (HITL gate, SDLC Step 2) |
| Revision | Rev 2 (2026-12-05): design-review mitigations DR-01 to DR-10 applied; see section 12 |
| Inputs | `sdlc-artifacts/requirements.md` (approved 2026-12-05), `sdlc-artifacts/design-review.md` (approved 2026-12-05) |
| Epic / Stories | EPMCDMETST-74639 / EPMCDMETST-74642 (API), EPMCDMETST-74643 (UI) |
| Stack | React + Vite, Context API, Axios / Express 4, JWT, Mongoose 8 / MongoDB |
| Note | `.claude/agents/architect.md` is empty, so this follows the requirements plus project standards in `.claude/CLAUDE.md`. |

## 1. Summary

Add a per-user wishlist as a new `Wishlist` collection (one document per saved user/product pair), exposed through three JWT-protected endpoints under `/api/wishlist`. On the client, a `WishlistContext` holds the saved items, a reusable `WishlistButton` (heart) is added to product cards and the product details page, and a new protected `/wishlist` page shows and manages the list. No existing API contract changes.

## 2. Existing code the design must fit

| Area | Finding | Design implication |
|---|---|---|
| `server/controllers/wishlistController.js` | Already committed, but **orphaned**: not required by any route, `server.js` does not mount `/api/wishlist`, and `User` has no `wishlist` field, so it cannot work as is. It implements the embedded `User.wishlist` approach. | See ADR-1. It is rewritten, not reused as is. Requirements doc claim "no wishlist controller exists" was wrong and is corrected. |
| `authMiddleware.protect` | Verifies Bearer JWT, sets `req.user` (without password). | Reuse unchanged on every wishlist route. |
| `errorMiddleware` | Maps bad ObjectId to 404, duplicate key 11000 to 400, validation to 400. | Wishlist code sets `res.status()` then throws, like `orderController`. Duplicate-key races are caught in the controller so the generic 11000 to 400 mapping is not hit. |
| `server.js` | Global `/api` rate limit (500 / 15 min), JSON body limit 10kb. | Adequate; no per-route limiter needed. Mount `app.use('/api/wishlist', wishlistRoutes)`. |
| `client/src/api/axios.js` | Adds Bearer token; clears storage on 401. | Reuse for all wishlist calls. |
| `CartContext` / `AuthContext` | Provider hooks pattern, mounted in `main.jsx`. | Add `WishlistProvider` inside `AuthProvider` (it needs `user`). |
| `ProductCard` | Whole card is a `<Link>`. | A button nested inside an anchor is invalid and clicks would navigate; restructure (see 5.3). |
| `RouteGuards.PrivateRoute` / `LoginPage` | Redirects to `/login` with `state.from`; login returns to `from.pathname`. | Reuse for `/wishlist` and for the guest-clicks-heart flow. |
| `productController.deleteProduct` | Deletes the product only. | Add wishlist cleanup (ADR-3). |

## 3. Architecture decisions

### ADR-1: Separate `Wishlist` collection vs. `User.wishlist` array (decision needed from you)

| Criterion | A. `User.wishlist: [ObjectId]` (matches orphan controller) | B. `Wishlist` collection, one doc per (user, product) - **recommended** |
|---|---|---|
| Duplicate prevention (NFR-3) | `$addToSet` is atomic per user doc, but nothing is enforced by the schema/index | Unique compound index `{user, product}` enforces it in the database |
| Auth hot path | `protect` loads the User on every request, so the array is fetched on every API call (up to 100 ids) unless `protect` is changed to exclude it | User document untouched; no effect on auth |
| Save date / ordering | Not stored; order is insertion order only | `createdAt` per item; "newest first" is a simple sort |
| Cap of 100 (OQ-2) | Single conditional update on array length | Count check plus post-insert verification and rollback (see 6.1) |
| Cleanup when a product is deleted | Update every user doc (`$pull` across users) | `deleteMany({product})`, served by the extra `{product: 1}` index (DR-01) |
| Reuse of existing code | Controller nearly usable (add the schema field, route, mount) | Controller rewritten; model and routes new |
| Extensibility (notes, lists, sharing is out of scope) | Poor | Good |

**Recommendation: B.** It satisfies NFR-3 at the data layer, keeps wishlist data off the auth path, and gives a clean place for ordering and cleanup. The cost is rewriting the orphan controller (about 80 lines) and one extra collection. If you prefer minimum change, A is workable; the API contract in section 6 is identical for both, so the choice does not affect the frontend.

### ADR-2: Idempotent add/remove with product-summary responses
- `POST` and `DELETE` are idempotent (OQ-1 default): adding an existing product or removing an absent one succeeds. `POST` returns `201` when a new entry is created and `200` when it already existed, which keeps tests unambiguous.
- Mutations return only `{ productId, saved, count }`. Only `GET` returns product data. The orphan controller returned the whole populated list on every mutation, which would load full product documents (including `reviews`) on each heart click.
- `GET` populates `product` with a field projection (`name price image category brand countInStock rating numReviews`), excluding `description` and `reviews`.

### ADR-3: Stale-reference handling (A-4)
Three layers: (1) `deleteProduct` calls `Wishlist.deleteMany({ product })` after deleting the product; the cleanup is wrapped so its failure is logged but never fails the admin delete (DR-10); (2) `GET` filters out any entry whose populated `product` is `null`, so a race or manual DB delete never breaks the page; (3) `GET` also bulk-deletes those stale rows best-effort (errors ignored) so they self-heal and stop counting toward the cap (DR-05). `DELETE` does not require the product to still exist, so a user can always clear a stale entry (the orphan controller returned 404 here).

### ADR-4: Client state in a dedicated `WishlistContext`
Matches the existing Context API pattern. It holds the saved items and derives a `Set` of product ids for O(1) `isSaved(id)` checks used by every card. Loads when `user` becomes truthy, clears on logout. Not persisted to localStorage (server is the source of truth; logged-in only per D-1).

Hardening from the design review:
- **Session scoping (DR-03):** all state is keyed to `user._id`. Each load or mutation captures a session generation (and uses an `AbortController`); any response whose generation or user id no longer matches is discarded. `items`, `ids`, `loaded` and the in-flight map reset whenever `user?._id` changes.
- **Loaded flag (DR-04):** the context exposes `loaded`. `toggle` is a no-op and `WishlistButton` renders disabled until the first `GET` completes.
- **Badge count (DR-05):** the header count is `items.length` from client state; the server `count` is not used after the first load.
- **Memoization (DR-09):** the context value is `useMemo`'d, actions are `useCallback`'d, `WishlistButton` is wrapped in `React.memo`, and `ids` changes identity only on an actual change.

### ADR-5: Optimistic toggle with rollback
The heart flips immediately and rolls back with an error message if the request fails (AC-UI-8). Concurrent clicks on the same product are ignored while a request for that id is in flight.

On a 401 from any wishlist call (expired or revoked token, deleted user), `WishlistContext` rolls back, calls `logout()` from `AuthContext` and navigates to `/login` with `state.from` (DR-06). The global axios interceptor is intentionally left unchanged (tracked as PX-1).

## 4. System context and data flow

```mermaid
flowchart LR
  subgraph Client [React client]
    PC[ProductCard] --> WB[WishlistButton]
    PD[ProductDetailsPage] --> WB
    WB --> WC[WishlistContext]
    WP[WishlistPage /wishlist] --> WC
    HD[Header badge] --> WC
    WC --> AX[api/axios.js + JWT]
  end
  AX -->|/api/wishlist| RT[wishlistRoutes]
  subgraph Server [Express API]
    RT --> PR[protect middleware]
    PR --> CT[wishlistController]
    CT --> WM[(Wishlist model)]
    CT --> PM[(Product model)]
    PCTL[productController.deleteProduct] --> WM
  end
  WM --> DB[(MongoDB)]
  PM --> DB
```

Add-to-wishlist sequence:

```mermaid
sequenceDiagram
  participant U as User
  participant B as WishlistButton
  participant C as WishlistContext
  participant A as POST /api/wishlist/:productId
  participant D as MongoDB
  U->>B: click heart
  alt not logged in
    B->>U: navigate /login (state.from = current page)
  else logged in
    B->>C: toggle(product)
    C->>C: optimistic add to set
    C->>A: POST (Bearer JWT)
    A->>A: protect, validate ObjectId
    A->>D: Product exists? count < 100?
    A->>D: upsert {user, product} (unique index)
    A-->>C: 201/200 {productId, saved:true, count}
    C-->>B: saved state confirmed
    Note over C: on error: rollback + show message
  end
```

## 5. Component design

### 5.1 Backend (`ecommerce-store/server`)

| File | Change |
|---|---|
| `models/Wishlist.js` | **New.** Schema `{ user: ObjectId ref User (required), product: ObjectId ref Product (required) }`, `timestamps: true`. Indexes: unique `{ user: 1, product: 1 }` (serves per-user lookups and duplicate prevention) and `{ product: 1 }` (serves product-delete cleanup, DR-01). The newest-first sort is done in memory (max 100 rows per user); add `{ user: 1, createdAt: -1 }` only if profiling shows need. |
| `controllers/wishlistController.js` | **Rewrite** (`getWishlist`, `addToWishlist`, `removeFromWishlist`). Uses `express-async-handler`, `mongoose.isValidObjectId` (verified strict on Mongoose 8.24.2), `req.user._id` only. Every `Wishlist` query includes `user`. |
| `routes/wishlistRoutes.js` | **New.** `router.use(protect)`; `GET /`; `POST /:productId` and `DELETE /:productId` behind a per-user mutation limiter (e.g. 60 per minute, `keyGenerator: req.user._id`, DR-07). |
| `server.js` | Require and mount `/api/wishlist`. |
| `controllers/productController.js` | `deleteProduct`: also `Wishlist.deleteMany({ product: product._id })`, wrapped so a cleanup failure is logged and does not fail the delete (DR-10). |
| `config/seed.js` | Add `Wishlist.deleteMany()` next to the existing `Order/Product/User` wipes (DR-08). |
| `models/User.js`, `authMiddleware.js` | **No change** (benefit of ADR-1 B). |

### 5.2 Data model

```
Wishlist {
  _id:       ObjectId
  user:      ObjectId -> User     (required, indexed via compound)
  product:   ObjectId -> Product  (required)
  createdAt: Date                 (item save time)
  updatedAt: Date
}
Indexes: UNIQUE { user: 1, product: 1 }
         { product: 1 }            (cleanup on product delete)
```

### 5.3 Frontend (`ecommerce-store/client/src`)

| File | Change |
|---|---|
| `context/WishlistContext.jsx` | **New.** State: `items`, `loading`, `loaded`, `error`, derived `ids` Set, `count` (= `items.length`). API: `isSaved(id)`, `toggle(product)`, `remove(id)`, `refresh()`. Fetch on login; reset on logout or any `user._id` change; stale-response guard; 401 triggers `logout()` (see ADR-4/5). Memoized value. Exposes `useWishlist()`. |
| `components/WishlistButton.jsx` | **New.** `React.memo` heart button with `type="button"`, `aria-pressed` and `aria-label` ("Add to wishlist" / "Remove from wishlist"), disabled until `loaded` and while its own request is pending. Guest click navigates to `/login` with `state.from = location`. |
| `components/ProductCard.jsx` | Wrap in a positioned `div`; render `<Link>` and `<WishlistButton>` as **siblings** (button overlays the image corner). Avoids interactive-in-anchor. |
| `pages/ProductDetailsPage.jsx` | Add `WishlistButton` next to Add to Cart. |
| `pages/WishlistPage.jsx` | **New.** `Loader` while loading, `Message` on error, empty state ("Your wishlist is empty" + **Continue shopping** link to `/`), otherwise a grid of `ProductCard`s each with an explicit **Remove** button. |
| `components/Header.jsx` | "Wishlist" link plus count badge (reuses `cart-count` style) for logged-in users. |
| `App.jsx` | Add `/wishlist` inside the `PrivateRoute` block. |
| `main.jsx` | Wrap with `WishlistProvider` inside `AuthProvider`. |
| `styles/index.css` | Heart button, card wrapper, empty state styles. |

`LoginPage` already returns the user to `state.from.pathname`, so no change is needed for FR-UI-5.

## 6. API contract

All routes require `Authorization: Bearer <jwt>`. Responses use the project shape `{ success, ... }`; errors use `errorMiddleware` (`{ success:false, message }`).

| Method and path | Purpose | Success | Errors |
|---|---|---|---|
| `GET /api/wishlist` | List my items, newest first | `200 { success, count, wishlist: [Product summary] }` | 401 |
| `POST /api/wishlist/:productId` | Add (idempotent) | `201` new / `200` already saved: `{ success, productId, saved: true, count }` | 400 invalid id or cap reached, 401, 404 unknown product |
| `DELETE /api/wishlist/:productId` | Remove (idempotent) | `200 { success, productId, saved: false, count }` | 400 invalid id, 401 |

Product summary: `{ _id, name, price, image, category, brand, countInStock, rating, numReviews }`.

`count` is informational (used by tests and the first load). The UI badge is derived from client state (DR-05). Mutations are additionally limited per user (DR-07); exceeding the limit returns `429` from `express-rate-limit`.

### 6.1 Server logic notes
- **Add:** validate id, `Product.exists`, fast-fail if `countDocuments({user}) >= 100`, then `updateOne({user, product}, {$setOnInsert:{user, product}}, {upsert:true})`. If `upsertedCount === 1`, **verify the cap**: recount; if the count is now above 100, delete the row just created and return 400 "Wishlist limit reached (100)". This makes the cap effectively hard under concurrency; simultaneous requests may over-reject, never over-accept (DR-02). Otherwise respond 201 (new) or 200 (already saved). A caught `11000` from a concurrent upsert is treated as "already saved" (200).
- **Remove:** validate id, `deleteOne({user, product})`; always succeeds.
- **List:** `find({user}).sort({createdAt:-1}).populate('product', PROJECTION).lean()`, drop null products, map to product objects, and best-effort `deleteMany` the stale rows (errors ignored, DR-05).
- The user id always comes from `req.user._id`; no body or param can name another user (FR-API-6, AC-API-6). No request body is read, so there is no client-controlled payload to validate beyond `productId`.
- Every handler is wrapped in `asyncHandler`; failures flow to `errorMiddleware` (NFR-2).

## 7. Requirement coverage

| Requirement | Satisfied by |
|---|---|
| FR-API-1..3 | Three endpoints (section 6) |
| FR-API-4 | MongoDB `Wishlist` collection |
| FR-API-5, NFR-3 | Unique `{user, product}` index + upsert, 11000 handled |
| FR-API-6, NFR-1 | `protect` on router, `req.user._id` only |
| FR-API-7 | `isValidObjectId` (400), `Product.exists` (404) |
| FR-API-8, NFR-4 | Single `find().populate()` with projection, no N+1 |
| FR-UI-1, FR-UI-7 | `WishlistPage` with `Loader` / `Message` |
| FR-UI-2, FR-UI-3 | Remove button, empty state with Continue shopping |
| FR-UI-4, FR-UI-5 | `WishlistButton` in card and details; guest redirect with `state.from` |
| FR-UI-6 | Header link and badge |
| NFR-5 | `aria-pressed` / `aria-label`, keyboard-focusable `<button>` |
| NFR-7 | Test plan below |
| NFR-8 | Follows route/controller/model split, Context API, shared Axios instance |

## 8. Security considerations
- IDOR prevented structurally: queries always filter by `req.user._id`.
- NoSQL injection: `productId` is validated as an ObjectId before use; no request body is consumed.
- Token handling unchanged (existing `protect`); 401 clears stored auth in the Axios interceptor.
- Abuse limits: global per-IP rate limiter, a per-user mutation limiter (DR-07) and a verified 100-item cap (DR-02).
- Client session safety: wishlist state is scoped to the logged-in user id and stale responses are discarded (DR-03); a 401 forces logout (DR-06).
- Responses expose only the product summary projection.

## 9. Testing strategy (feeds Step 5/6)
- **Backend (Jest + Supertest, in-memory or test MongoDB):** add, list, remove, duplicate add (200, single row), remove absent, 401 (no/invalid/expired token), user isolation (user B cannot see or alter user A's rows), malformed id (400), unknown product (404), cap reached (400), **parallel adds never exceed 100 rows**, deleted-product cleanup and null filtering, stale rows removed by `GET`, product-delete still succeeds if cleanup fails, mutation rate limit (429), upsert with `$setOnInsert` behaves as expected, `{product:1}` index present.
- **Frontend (React Testing Library):** `WishlistButton` states, disabled before `loaded`, guest redirect, optimistic rollback on API failure, **user switch mid-request discards the stale response**, **401 triggers logout and redirect**, header badge uses client count, `WishlistPage` loading / empty / list / remove.
- **E2E (Playwright):** login, save from listing, see on `/wishlist`, remove, refresh persistence, guest redirect round trip.
- Note: the repo currently has no test setup (no Jest/Supertest in `server/package.json`); adding it is a prerequisite task for the Implementation Plan.

## 10. Risks and open items

| Item | Detail | Mitigation |
|---|---|---|
| Cap under concurrency | Over-rejection possible when many adds race near 100 | Accepted (safe direction); verified by a parallel-add test |
| No test framework | Jest/Supertest/RTL/Playwright not installed | Add as the first implementation task |
| Existing CSS | New styles must match current design tokens | Reuse `cart-count`, `badge`, `container page` classes |
| Pre-existing auth debt | 7-day non-revocable JWT in `localStorage`; no `trust proxy`; stack traces depend on `NODE_ENV`; `algorithms` not pinned (PX-1 to PX-4 in design-review.md) | Out of scope; tracked as tech debt |

## 11. Approval

- [x] Human reviewer approval ("Approved") received 2026-12-05 for Rev 1, including **ADR-1 option B**.
- [x] Rev 2 changes follow the approved design review (2026-12-05). Cleared to proceed to Step 4 (Implementation Plan).

## 12. Revision log

| Rev | Date | Change |
|---|---|---|
| 1 | 2026-12-05 | Initial architecture, approved. |
| 2 | 2026-12-05 | Applied design-review mitigations: `{product:1}` index (DR-01); verified cap (DR-02); session-scoped client state (DR-03); `loaded` gate (DR-04); client-derived count and stale-row self-heal (DR-05); 401 forces logout (DR-06); per-user mutation limiter (DR-07); seed wipes `Wishlist` (DR-08); memoization (DR-09); non-failing cleanup (DR-10); expanded tests and risks. |
