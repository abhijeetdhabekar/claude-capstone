# Requirements: Wishlist & Saved Items

| Field | Value |
|---|---|
| Status | **APPROVED** by human reviewer on 2026-12-05 (HITL gate, SDLC Step 1) |
| Epic | [EPMCDMETST-74639](https://jiraeu.epam.com/browse/EPMCDMETST-74639) - Wishlist & Saved Items |
| Stories | [EPMCDMETST-74642](https://jiraeu.epam.com/browse/EPMCDMETST-74642) (backend, 8 pts), [EPMCDMETST-74643](https://jiraeu.epam.com/browse/EPMCDMETST-74643) (frontend, 5 pts) |
| Traceability | Gap G-01, Theme T-01 |
| Source | Jira via Atlassian MCP, ingested 2026-12-05 |
| Product | MERN Storefront (`ecommerce-store/client`, `ecommerce-store/server`) |

## 1. Goal and business value

Let customers save products for later so they return and convert on longer-consideration purchases. No wishlist pages, routes or model exist today (gap G-01). Success metrics are non-numeric: more repeat visits and better conversion from returning shoppers.

## 2. Scope

**In scope**
- Wishlist add / remove / list capability (persistence model and API).
- Wishlist page for viewing and managing saved items.
- Save/remove entry points on product listing and product detail (see decision D-2).
- Basic empty state and user guidance.

**Out of scope**
- Wishlist sharing and social features (epic).
- Guest / localStorage wishlist (decision D-1).
- Moving wishlist items to cart in one click, price-drop alerts, multiple named lists (not requested; not assumed).

## 3. Decisions recorded from clarifying questions

| ID | Question | Decision |
|---|---|---|
| D-1 | Guest wishlist support (epic: optional; stories: authenticated only) | **Logged-in only.** Guests who click save are redirected to login and returned afterwards. No localStorage wishlist and no merge logic. |
| D-2 | Epic scope lists save entry points on listing/detail, but no story covers them | **Added to EPMCDMETST-74643 scope** as FR-UI-4/5. Recommend the BA updates the Jira story to match so Jira and this document do not drift. |

## 4. Personas

- **Shopper / Customer (authenticated):** saves, views and removes wishlist items.
- **Guest visitor:** can browse, is prompted to log in when attempting to save.

## 5. Functional requirements

### 5.1 EPMCDMETST-74642 - Wishlist API and persistence (backend)

User story: As a Shopper/Customer, I want to save products to a wishlist, so that I can come back later and purchase after comparing options.

| ID | Requirement |
|---|---|
| FR-API-1 | The API shall let an authenticated user list their wishlist items. |
| FR-API-2 | The API shall let an authenticated user add a product to their wishlist. |
| FR-API-3 | The API shall let an authenticated user remove a product from their wishlist. |
| FR-API-4 | The wishlist shall persist in MongoDB and survive logout/login and page refresh. |
| FR-API-5 | A product shall appear at most once per user's wishlist. Re-adding an existing product shall be handled gracefully (idempotent success, no duplicate entry). |
| FR-API-6 | All wishlist endpoints shall require a valid JWT via the existing `protect` middleware, and shall only ever read or modify the requesting user's own wishlist. |
| FR-API-7 | Adding a non-existent or invalid product id shall return an error (400 for malformed id, 404 for unknown product) and not create an entry. |
| FR-API-8 | Listed items shall return product details needed by the UI (id, name, price, image, stock/availability) via population, not just ids. |

Acceptance criteria (Given/When/Then):

- **AC-API-1 Add** - Given I am logged in and product P is not in my wishlist, When I add P, Then the response is success and P appears in my wishlist list, And it is still present after refresh / re-login.
- **AC-API-2 Remove** - Given P is in my wishlist, When I remove P, Then it no longer appears in my wishlist list.
- **AC-API-3 List** - Given I am logged in with N saved items, When I request my wishlist, Then I receive N items with product details.
- **AC-API-4 Duplicate** - Given P is already in my wishlist, When I add P again, Then the call succeeds without error and the list still contains P exactly once.
- **AC-API-5 Unauthenticated** - Given I have no token or an invalid/expired token, When I call any wishlist endpoint, Then I receive 401 and no data is returned or changed.
- **AC-API-6 Isolation** - Given user A and user B each have wishlists, When A lists/modifies the wishlist, Then B's wishlist is unaffected and never exposed.
- **AC-API-7 Invalid product** - Given I am logged in, When I add a malformed or non-existent product id, Then I receive 400/404 and my wishlist is unchanged.
- **AC-API-8 Remove absent** - Given P is not in my wishlist, When I remove P, Then the call completes without error (idempotent) and the wishlist is unchanged.

### 5.2 EPMCDMETST-74643 - Wishlist UI (frontend)

User story: As a Shopper/Customer, I want to view and manage my wishlist in the UI, so that I can easily buy saved items later. Depends on EPMCDMETST-74642.

| ID | Requirement |
|---|---|
| FR-UI-1 | A Wishlist page shall exist at a protected route (e.g. `/wishlist`, wrapped in `PrivateRoute`) and list saved products with basic details (image, name, price, link to product). |
| FR-UI-2 | The user shall be able to remove an item from the wishlist on that page, and the list shall update without a full reload. |
| FR-UI-3 | When the wishlist is empty, the page shall show an empty-state message and a "Continue shopping" action linking to the home/product listing. |
| FR-UI-4 | A save/remove (heart) toggle shall appear on product cards (listing) and on the product details page, reflecting whether the product is currently saved. *(added by D-2)* |
| FR-UI-5 | A guest who clicks the toggle shall be redirected to login and returned to the originating page afterwards. *(D-1/D-2)* |
| FR-UI-6 | A navigation entry point to the Wishlist page shall be available in the header for logged-in users (optionally with a count). |
| FR-UI-7 | The UI shall show loading and error states for wishlist fetch/mutations (per project standard) and shall not leave the toggle in a wrong state on failure. |

Acceptance criteria:

- **AC-UI-1 View** - Given I am logged in and my wishlist has saved items, When I open the Wishlist page, Then I see a list of saved products with basic details.
- **AC-UI-2 Remove** - Given I am on the Wishlist page with items, When I remove one, Then it disappears from the list immediately and stays removed after refresh.
- **AC-UI-3 Empty** - Given I am logged in and my wishlist is empty, When I open the Wishlist page, Then I see an empty-state message and a "Continue shopping" action.
- **AC-UI-4 Save from listing/detail** - Given I am logged in, When I click the heart on a product card or details page, Then the product is saved, the heart shows the saved state, and it appears on the Wishlist page.
- **AC-UI-5 Unsave toggle** - Given a product is saved, When I click its heart again, Then it is removed and the heart returns to the unsaved state.
- **AC-UI-6 Guest** - Given I am not logged in, When I click the heart, Then I am sent to the login page and, after login, returned to the product page.
- **AC-UI-7 Route protection** - Given I am not logged in, When I open `/wishlist` directly, Then I am redirected to login.
- **AC-UI-8 Failure** - Given the API call fails, When I toggle a heart, Then an error message is shown and the heart state is not changed.
- **AC-UI-9 Loading** - Given the wishlist is being fetched, When the Wishlist page opens, Then a loader is shown until data arrives.

## 6. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-1 | Security | JWT-protected endpoints only; user id taken from `req.user`, never from the request body/params; ObjectId validation on all ids. |
| NFR-2 | Reliability | Every controller wrapped in try/catch (or `express-async-handler`) with errors routed to existing `errorMiddleware`. |
| NFR-3 | Data integrity | Uniqueness of (user, product) enforced at the data layer, not only in application code. |
| NFR-4 | Performance | List returns in a single query with populate; no N+1 queries. Wishlist size is capped (proposed 100 items; see OQ-2). |
| NFR-5 | UX | Loading and error states on all wishlist views; keyboard-accessible, labelled toggle (aria-label / aria-pressed). |
| NFR-6 | Compatibility | Works on all supported browsers (Jira: "All browsers"); responsive layout consistent with existing pages. |
| NFR-7 | Testability | Backend covered by Jest/Supertest (add, remove, list, duplicate, 401, isolation, invalid id). Frontend covered by React Testing Library; key flow by Playwright. |
| NFR-8 | Consistency | Follows existing patterns: routes/controllers/models layout, Context API for client state, Axios instance in `client/src/api/axios.js`. |

## 7. Codebase observations (verified against the repo)

- `server/models/User.js` has no wishlist field; `server/models/` contains `Order`, `Product`, `User`. No wishlist route or model exists. *(Correction, 2026-12-05: an orphaned `server/controllers/wishlistController.js` is committed. It is not routed or mounted and relies on a `User.wishlist` field that does not exist, so it is non-functional; see architecture.md ADR-1.)*
- `server/middleware/authMiddleware.js` exports `protect` (Bearer JWT, loads `req.user`) and `admin`; reuse `protect`.
- Routers are in `server/routes/` (`authRoutes`, `orderRoutes`, `productRoutes`); a new `wishlistRoutes` would be mounted in `server.js`.
- Client routes live in `client/src/App.jsx`; authenticated pages sit under `PrivateRoute` (`components/RouteGuards.jsx`) which already redirects to `/login` with `state.from`, supporting FR-UI-5.
- Existing UI building blocks: `ProductCard`, `Loader`, `Message`, `Header`; state via `context/AuthContext.jsx` and `CartContext.jsx` (a `WishlistContext` is the natural fit).
- Note: project memory (`.claude/CLAUDE.md`) names `frontend/` and `backend/` but the actual directories are `ecommerce-store/client` and `ecommerce-store/server`, matching the Jira technical notes. Recommend correcting CLAUDE.md.

## 8. Assumptions

- A-1: Wishlist is a single list per user (no named lists).
- A-2: Persistence design (embedded array on `User` vs. separate `Wishlist` model) is deferred to the Architecture step. NFR-3 and NFR-4 must hold either way. A separate model with a unique compound index is a likely fit.
- A-3: Out-of-stock products may be saved and shown, with availability displayed; they are not removed automatically.
- A-4: If a saved product is later deleted by an admin, it is dropped from the list view gracefully rather than breaking the page.
- A-5: Story points from Jira (8 backend, 5 frontend) are taken as given; the epic and both stories are priority Low and status Open.

## 9. Dependencies and risks

| Item | Detail | Mitigation |
|---|---|---|
| Story ordering | 74643 depends on 74642 | Implement API first; UI can mock until ready. |
| Scope drift | Entry points (FR-UI-4/5) not in the original 74643 text | Update Jira per D-2. |
| Data model choice | User-doc vs. separate model | Decide in Architecture step. |
| Deleted products | Stale references in wishlist | A-4, populate with null filtering. |

## 10. Open questions (non-blocking, proposed defaults)

- OQ-1: Duplicate add response: proposed idempotent 200 with the current list (alternative: 409).
- OQ-2: Max wishlist size: proposed 100 items. Confirm or remove the cap.
- OQ-3: Should the header show a wishlist item count badge? Proposed: yes, optional.

## 11. Traceability matrix

| Jira | Requirements | Acceptance criteria |
|---|---|---|
| EPMCDMETST-74639 (Epic) | Sections 1-2 | all |
| EPMCDMETST-74642 | FR-API-1..8, NFR-1..5, NFR-7 | AC-API-1..8 |
| EPMCDMETST-74643 | FR-UI-1..7, NFR-5..8 | AC-UI-1..9 |

## 12. Approval

- [x] Human reviewer approval ("Approved") received 2026-12-05. Cleared to proceed to Step 2 (Architecture).
