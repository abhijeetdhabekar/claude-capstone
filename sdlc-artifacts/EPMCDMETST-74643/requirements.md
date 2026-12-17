# Requirements: EPMCDMETST-74643 - Wishlist UI

| Field | Value |
|---|---|
| Run ID | EPMCDMETST-74643 |
| Stage | 1 - Requirements Analysis |
| Status | **Awaiting Approval** (not yet approved by a human) |
| Jira issue | [EPMCDMETST-74643](https://jiraeu.epam.com/browse/EPMCDMETST-74643), Story, Open, priority Low, 5 story points, unassigned |
| Parent epic | [EPMCDMETST-74639](https://jiraeu.epam.com/browse/EPMCDMETST-74639) Wishlist & Saved Items (Open, Low) |
| Sibling | [EPMCDMETST-74642](https://jiraeu.epam.com/browse/EPMCDMETST-74642) Wishlist API and persistence (Open, Low) |
| Traceability | Gap G-01, Theme T-01 |
| Jira access | Read-only via Atlassian MCP (`jira_get_issue`), 2026-12-14. Nothing created, edited, transitioned or commented. |
| Prior artifact | `sdlc-artifacts/requirements.md` (epic-level, approved 2026-12-05). Read, not modified. |

## 1. Source evidence (retrieved from Jira)

**Story summary:** As a Shopper/Customer, I want to view and manage my wishlist in the UI, so that I can easily buy saved items later.

**Description:** Add wishlist UI page and navigation entry points for viewing/removing saved products.

**Acceptance criteria (verbatim intent):**
1. Wishlist page exists and shows saved products.
2. User can remove an item from wishlist in UI.
3. Empty state is displayed when wishlist is empty.

**Gherkin in the story:** (a) View wishlist page: logged in, has items, open page, see list of saved products with basic details. (b) Empty wishlist: logged in, empty, open page, see an empty-state message and a "Continue shopping" action.

**Technical notes:** routes in `ecommerce-store/client/src/App.jsx`; components in `ecommerce-store/client/src/components`.
**Dependency:** requires wishlist API (EPMCDMETST-74642).

**Retrieval limits (not fabricated):**
- Comments: none on 74643, 74642 or 74639.
- The custom "Acceptance Criteria" field is empty; criteria live in the description.
- The `issuelinks`/`subtasks`/`parent` fields were requested but the MCP returned only the key, so formal Jira issue links are **unconfirmed**. The relationship to 74642 and 74639 is confirmed only through the description text and the Epic Link field (`EPMCDMETST-74639`).
- Epic 74639 states "Guest wishlist support is optional (localStorage)". Neither story mentions guests.

## 2. Confirmed vs assumed

**Confirmed by Jira:** Wishlist page showing saved products with basic details; remove from the UI; empty state with message and "Continue shopping"; navigation entry points; both Gherkin scenarios assume a logged-in user; depends on 74642. Epic scope also includes "entry points to save items from product listing/detail".

**Assumed or carried over (not in the 74643 text):** see section 7.

## 3. Conflict and consistency check

- **Decision D-1 (logged-in only, no guest wishlist):** No conflict. 74643 Gherkin is logged-in only and the epic calls guest support "optional". D-1 chooses the optional item as out of scope. Remains a recorded product decision, not a Jira requirement.
- **Decision D-2 (save/remove heart on cards and details added to 74643 scope):** Consistent with the epic scope but not literally in the 74643 text. Jira story still unchanged; recommend the BA update it (we do not edit Jira).
- **Navigation entry point:** description says "navigation entry points" (plural); only the header is specified. Treated as header link plus the heart toggles.
- **Basic details:** "basic details" is undefined. Interpreted as image, name, price, category, rating, out-of-stock indication, and link to product.
- **Artifact location conflict:** `sdlc-config.json` sets `artifactRoot` to `.claude/sdlc-artifacts`, but earlier runs wrote to `sdlc-artifacts/` at the repo root. This run uses the configured root. Earlier artifacts were not moved.
- **Config nit:** `sdlc-config.json` names the stage-1 agent `requirement-analyst`; the project agent is `requirements-analyst`. Not changed.

## 4. Documented deviation: branching

CLAUDE.md requires `feature/<KEY>` (first run `feature/EPMCDMETST-74643`). The user's standing preference (memory) is to use only the existing `implementation-plan` branch and never create branches off `main`. No branch was created or switched. **Awaiting user confirmation** that `implementation-plan` is the working branch for this run, and that the CLAUDE.md pre-PR checks (branch based on `main`) are waived or adapted. Current branch: `implementation-plan`; local branches: `implementation-plan`, `main`; `origin` has both (verified with `git ls-remote --heads origin`). Run ID for artifacts: `EPMCDMETST-74643`.

## 5. Requirements

### Functional

| ID | Requirement | Source |
|---|---|---|
| FR-UI-1 | A Wishlist page at protected route `/wishlist` lists saved products with basic details (image, name, price, link to product). | AC 1; Gherkin (a) |
| FR-UI-2 | The user can remove an item on that page; the list updates without a reload. | AC 2 |
| FR-UI-3 | Empty wishlist shows an empty-state message and a "Continue shopping" action to the product listing. | AC 3; Gherkin (b) |
| FR-UI-4 | A heart toggle on product cards and product details shows saved state and saves/removes. | Epic scope; D-2 |
| FR-UI-5 | A guest clicking the heart is sent to login and returned afterwards. | D-1/D-2 |
| FR-UI-6 | A header navigation link to the Wishlist for logged-in users, with optional count badge. | Description (nav entry points) |
| FR-UI-7 | Loading and error states for fetch and mutations; a failed toggle must not leave the wrong state. | Project standard |

### Non-functional

| ID | Requirement |
|---|---|
| NFR-1 | Security: UI never sends a user id; relies on JWT via the shared Axios instance (`client/src/api/axios.js`); a 401 logs the user out and redirects to login. |
| NFR-2 | Privacy: one user's wishlist is never shown to another after logout or user switch. |
| NFR-3 | Accessibility: heart is a labelled button with `aria-pressed`; remove buttons have item-specific labels; error banner uses `role="alert"`. |
| NFR-4 | Consistency: reuse `ProductCard`, `Loader`, `Message`, Context API, existing CSS. |
| NFR-5 | Compatibility/responsive: all browsers; layout consistent with existing grid pages. |
| NFR-6 | Testability: React Testing Library coverage of each AC; key flow ideally covered end to end. |

## 6. Acceptance criteria (Given/When/Then)

- **AC-UI-1 View** - Given I am logged in and my wishlist has saved items, When I open the Wishlist page, Then I see a list of saved products with basic details.
- **AC-UI-2 Remove** - Given I am on the Wishlist page with items, When I click Remove on one, Then it disappears immediately and stays removed after refresh.
- **AC-UI-3 Empty** - Given I am logged in and my wishlist is empty, When I open the Wishlist page, Then I see an empty-state message and a "Continue shopping" action linking to the home page.
- **AC-UI-4 Save** - Given I am logged in, When I click the heart on a card or details page, Then it shows the saved state and the product appears on the Wishlist page.
- **AC-UI-5 Unsave** - Given a product is saved, When I click its heart again, Then it is removed and the heart returns to unsaved.
- **AC-UI-6 Guest** - Given I am not logged in, When I click the heart, Then I go to login and, after login, return to the product page.
- **AC-UI-7 Route protection** - Given I am not logged in, When I open `/wishlist`, Then I am redirected to login.
- **AC-UI-8 Failure** - Given the API call fails, When I toggle a heart or remove an item, Then an error is shown and the state is reverted.
- **AC-UI-9 Loading** - Given the wishlist is being fetched, When the page opens, Then a loader shows until data arrives; a failed load shows a message with Retry.
- **AC-UI-10 Navigation** - Given I am logged in, When I view any page, Then the header has a Wishlist link (with count when above zero); Given I am a guest, Then the link is absent.

## 7. Gap analysis against existing code (commit e39d261)

Files inspected: `client/src/App.jsx`, `pages/WishlistPage.jsx`, `context/WishlistContext.jsx`, `components/WishlistButton.jsx`, `components/WishlistNotice.jsx`, `components/ProductCard.jsx`, `components/Header.jsx`, `pages/ProductDetailsPage.jsx` (usage only), `pages/LoginPage.jsx` (redirect line), `main.jsx` (provider), `server/controllers/wishlistController.js`, `server/routes/wishlistRoutes.js`, `server/models/Wishlist.js`, `server/app.js` (mount), `server/controllers/productController.js` (cleanup on delete). Test files were checked by test titles only; they were **not executed** in this stage.

| Requirement | Status | Evidence |
|---|---|---|
| FR-UI-1 / AC-UI-1 | Satisfied in code | `/wishlist` under `PrivateRoute` (App.jsx:35); page renders `ProductCard` grid with image, name, price, rating, link (WishlistPage.jsx:36-54, ProductCard.jsx) |
| FR-UI-2 / AC-UI-2 | Satisfied in code | Remove button calls context `remove`, optimistic update, `DELETE /wishlist/:id`; server `removeFromWishlist` persists |
| FR-UI-3 / AC-UI-3 | Satisfied in code | Empty state with "Continue shopping" `Link to="/"` (WishlistPage.jsx:21-33) |
| FR-UI-4 / AC-UI-4, 5 | Satisfied in code | `WishlistButton` in `ProductCard` and `ProductDetailsPage:126` |
| FR-UI-5 / AC-UI-6 | Partly satisfied | Button navigates to `/login` with `state.from`; `LoginPage:15` returns to `from.pathname` (drops query string; acceptable for `/product/:id`). Not verified end to end. |
| AC-UI-7 | Satisfied in code | `PrivateRoute` wrapper; `RouteGuards.jsx` not re-read this run (relied on earlier artifact) |
| FR-UI-6 / AC-UI-10 | Satisfied in code | Header.jsx:46-49 shows link and count only when `user` |
| FR-UI-7 / AC-UI-8, 9 | Satisfied in code | Context rollback, `WishlistNotice` with Retry/Dismiss, `Loader` in page |
| NFR-2 | Satisfied in code | `sessionRef` discards stale responses on user change (WishlistContext.jsx:36,92-109) |
| NFR-6 | **Gap** | Component/context tests exist (titles listed for WishlistPage, WishlistButton, WishlistNotice, WishlistContext; wishlist references in App, Header, ProductCard, ProductDetailsPage tests). **No Playwright/e2e test exists**, and nothing was run this stage. |
| Jira 74642 dependency | Satisfied in code | Routes mounted at `/api/wishlist` (app.js:49), `protect` on all routes, unique (user, product) index |

**Conclusion:** All three Jira acceptance criteria and the entry-point scope appear already implemented. Remaining work is verification, not new feature code: run client and server suites, add an e2e flow if NFR-6 is kept, and decide whether Jira scope drift (D-2) should be reported to the BA. Real status of these tests is **Not Verified** until Stage 7.

## 8. Assumptions

- A-1: Single wishlist per user; no sharing.
- A-2: "Basic details" as defined in section 3.
- A-3: Out-of-stock items may be saved and are labelled, not auto-removed.
- A-4: Products deleted by an admin disappear from the list (server cleans up on delete and on list).
- A-5: Cap of 100 items (server `MAX_ITEMS`) is accepted; epic is silent on it.
- A-6: Header link plus heart toggles satisfy "navigation entry points".

## 9. Risks

- Feature already exists, so the "implement" request may be a no-op or a verification/hardening exercise; the user should confirm intent.
- Jira says Open/To Do while code exists: status drift.
- Return-to-page after login drops query string.
- No e2e coverage; claims of behaviour rest on code reading only.
- Branch convention deviation (section 4).
- Pre-existing uncommitted changes to `.claude/` files and `sdlc-artifacts/pr-description.md` were left untouched.

## 10. Open questions

1. Confirm `implementation-plan` as the working branch (deviation from `feature/<KEY>`).
2. Since the feature already exists, should Stages 2-5 be scoped to gap closure (e2e test, any fixes), or to a re-implementation?
3. Is the 100-item cap acceptable, and should the header show a count badge (currently yes)?
4. May the BA be asked to update the Jira story for D-2?

## 11. Approval

- [ ] Awaiting explicit human approval of Stage 1. No approval has been received for this run.
