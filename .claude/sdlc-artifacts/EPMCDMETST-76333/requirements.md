# Requirements: Zoom product image in a centered max-width modal (Product Details)

- Run ID: EPMCDMETST-76333
- Stage: 1 - Requirements Analysis
- Status: **Approved (Stage 1 only)**
- Document date: 2026-12-17
- Branch: `implementation-plan`

## 1. Jira Reference

| Item | Value |
|---|---|
| Story | EPMCDMETST-76333 - "Zoom product image in a centered max-width modal (Product Details)" |
| Story type / status / priority | Story / Open (To Do) / Low; unassigned; no comments |
| Epic | EPMCDMETST-76332 - "Product Image Zoom (Centered Modal) on Product Details Page" (Epic / Open / Low; no comments) |
| Source | Both issues retrieved through Atlassian MCP (`jira_get_issue`) on 2026-12-17. No linked issues, Confluence pages or attachments were found or reviewed. |
| User clarifications | Nine questions answered by the user in the SDLC session on 2026-12-17, relayed by the coordinator (see Section 12). |

### Source labelling used in this document

- **Jira**: stated in the story or epic.
- **UC-nn**: user clarification (source: user clarification in SDLC session, 2026-12-17). Confirmed requirement, not an assumption. Relayed by the coordinator; the user's own message has not been independently verified by the orchestrator.
- **Repo**: observed in the repository during inspection.
- **ASM-nn**: analyst assumption, not a confirmed requirement.

### Repository evidence (inspected, read-only)

- `ecommerce-store/client/src/pages/ProductDetailsPage.jsx` renders one `<img src={product.image} alt={product.name} style={{ width: '100%' }} />` inside a `.panel` div (`padding: 0; overflow: hidden`). It has no zoom, modal or Escape handling. The page loads the product with `api.get('/products/:id')` and keeps it in component state.
- `ecommerce-store/server/models/Product.js`: a single `image` String field, default `'https://via.placeholder.com/500x500?text=Product'`. There is no `images[]` array.
- `ecommerce-store/client/src/styles/index.css`: no modal, overlay or backdrop styles exist. The only `z-index` values are 50 (line 184) and 1 (line 441). Existing transitions are 0.12s.
- `ecommerce-store/client/package.json`: React 18, react-router-dom 6, axios. No zoom or lightbox dependency. Test stack is Vitest 2, jsdom, Testing Library and user-event, run with `npm test` (`vitest run`).
- `ecommerce-store/client/src/pages/ProductDetailsPage.test.jsx` exists (currently covers the wishlist heart). Shared helpers are in `ecommerce-store/client/src/test/utils.jsx` (`renderWithProviders`, `makeProduct` with `image: 'mug.png'`).
- No client-side image-error or fallback handling (`onError`) was found. The only "placeholder" is the server schema default URL above.
- `ecommerce-store/server/config/seed.js` images use Unsplash `?w=500`.

## 2. Business Objective and Scope

**Objective (Jira):** As a customer, I want to open the product image in a centered modal and enlarge it, so that I can inspect the product more clearly before buying. Epic success metrics (suggested, not targets): higher add-to-cart conversion from the product details page; less pre-purchase uncertainty about product visuals. No numeric target is specified (Not Found).

**In scope**
- Centered modal overlay that shows the existing `product.image` on the Product Details page (Jira).
- Visible close control and Escape-to-close (Jira).
- Single image only; no thumbnails or gallery (Jira).
- Open by clicking the image or a visible Zoom control (UC-01).
- Backdrop click closes (UC-03); background scroll lock (UC-06); basic dialog accessibility (UC-05); ~200 ms open/close transition (UC-08).
- Placeholder and missing-image handling (UC-04, UC-09).

**Out of scope**
- Multi-image gallery, thumbnails, `images[]` schema, API or admin changes (Jira).
- Image upload or asset pipeline (Jira epic).
- Zoom on product listing cards (Jira epic).
- Mobile pinch-zoom gestures (Jira).
- Advanced focus trapping (Jira epic: "unless added later"; reaffirmed by UC-05).
- Additional magnification, zoom toggle, pan or scale inside the modal (UC-02).

## 3. Functional Requirements

| ID | Requirement | Source |
|---|---|---|
| FR-001 | Clicking the product image (or a visible "Zoom" control, per FR-008) on `ProductDetailsPage` opens a centered modal overlay that displays the same `product.image`. | Jira AC 1, Scenario 2 |
| FR-002 | The modal content container is horizontally and vertically centered and constrained by a max-width, so it does not grow indefinitely on large screens. | Jira AC 2 |
| FR-003 | The image in the modal is shown in an enlarged presentation compared with its size in the normal page view. | Jira AC 3 |
| FR-004 | A clearly visible close control closes the modal and returns to the normal Product Details view. (Refined by FR-014: it is a visible X button.) | Jira AC 4 |
| FR-005 | On desktop, pressing Escape while the modal is open closes the modal. | Jira AC 5, Scenario 2 |
| FR-006 | Only the single image (`product.image`) is shown. No thumbnails, carousel arrows or gallery navigation are rendered. | Jira AC 6, Scenario 3 |
| FR-007 | Opening or closing the modal does not navigate away and does not reset the loaded product context (product data, quantity, review form state and similar remain intact). | Jira AC 7 |
| FR-008 | Both triggers are supported: clicking the product image OR a visible "Zoom" control opens the modal. | UC-01 (Q1) |
| FR-009 | "Zoom in/out" means only opening and closing the modal. No extra magnification, toggle, pan or scale is provided inside the modal. | UC-02 (Q2) |
| FR-010 | Clicking the modal backdrop (the overlay outside the content container) closes the modal. | UC-03 (Q3) |
| FR-011 | If the product image is missing, the existing placeholder/fallback is shown and the modal does not open. See OI-01 and OI-02 for the unresolved definition of "missing". | UC-04 (Q4) |
| FR-012 | While the modal is open, background page scrolling is prevented. Scrolling is restored on close and on unmount. | UC-06 (Q6) |
| FR-013 | The Zoom control is not shown for the placeholder image. | UC-09 (Q9) |
| FR-014 | A visible close (X) button is required in the modal, and Escape also closes it (FR-005). | UC-07 (Q7) |

## 4. Non-Functional Requirements

| ID | Requirement | Measure / evidence | Source |
|---|---|---|---|
| NFR-001 | No additional API calls are introduced for zoom. The already-fetched `product.image` is reused. | Test: no extra `api.get`/`api.post` call on open/close. | Jira NFR note |
| NFR-002 | Modal open/close is smooth and causes no layout shift of the underlying page. | Target for "no layout shift" not quantified (see OI-05). | Jira NFR note |
| NFR-003 | The Escape key handler is attached only while the modal is open and is cleaned up on close and unmount. | Test: listener removed after close/unmount. | Jira Technical Notes |
| NFR-004 | A simple open/close transition of about 200 ms is used. | Tolerance not specified (see OI-06). | UC-08 (Q8) |
| NFR-005 | Basic dialog accessibility: `role="dialog"`, `aria-modal`, an accessible label, focus moved into the dialog on open and returned to the trigger on close. Advanced focus trapping is not required. | Test: attributes present; `document.activeElement` checked on open and close. | UC-05 (Q5) |

Other non-functional targets (performance budgets, browser matrix, WCAG level, reduced-motion): **Not Found** in the Jira issues or the user clarifications. Not invented here.

## 5. Acceptance Criteria

### Jira-sourced

| ID | Criterion | Jira AC |
|---|---|---|
| AC-001 | Clicking the product image (or a visible Zoom control) opens a centered modal overlay displaying the same `product.image`. | 1 |
| AC-002 | The modal content container is centered and constrained by a max-width. | 2 |
| AC-003 | The image is displayed enlarged within the modal compared with the normal page view. | 3 |
| AC-004 | A clearly visible close/zoom-out control closes the modal and returns to the normal Product Details view. | 4 |
| AC-005 | On desktop, pressing Escape while the modal is open closes the modal. | 5 |
| AC-006 | Only `product.image` is shown; no thumbnails, carousel arrows or gallery controls are rendered. | 6 |
| AC-007 | Opening/closing the modal does not navigate away and does not reset the loaded product context. | 7 |

### User-clarification-sourced

| ID | Criterion | Source |
|---|---|---|
| AC-008 | Both clicking the image and clicking a visible Zoom control open the modal. | UC-01 |
| AC-009 | The modal offers no magnification toggle, pan or scale beyond the enlarged display; the only interactions are open and close. | UC-02 |
| AC-010 | Clicking the backdrop closes the modal; clicking inside the content container does not. (Second clause is the analyst's reading of "backdrop"; see ASM-03.) | UC-03 |
| AC-011 | With a missing product image, the placeholder/fallback is displayed and clicking it does not open a modal. | UC-04 |
| AC-012 | With the modal open, the background page cannot be scrolled; after close or unmount, scrolling works again. | UC-06 |
| AC-013 | A visible X close button is present in the open modal and closes it; Escape also closes it. | UC-07 |
| AC-014 | The open modal has `role="dialog"`, `aria-modal="true"` and an accessible label; focus is inside the dialog after opening and returns to the trigger after closing. | UC-05 |
| AC-015 | Opening and closing use a transition of about 200 ms. | UC-08 |
| AC-016 | No Zoom control is rendered when the placeholder image is shown. | UC-09 |

## 6. Business and Validation Rules

- BR-001: The modal displays exactly `product.image` and nothing else from the product image model (single `image` field). Source: Jira constraint, AC 6.
- BR-002: Zoom is a view-only open/close interaction. It never changes product data, cart, wishlist or review state. Source: Jira AC 7, UC-02.
- BR-003: A product with no real image (missing or placeholder) is not zoomable. Source: UC-04, UC-09.
- BR-004: The Escape listener exists only while the modal is open. Source: Jira Technical Notes.

## 7. Error Scenarios and Edge Cases

| ID | Scenario | Expected behavior | Source |
|---|---|---|---|
| EC-01 | Product image missing | Placeholder/fallback shown; no modal; no Zoom control | UC-04, UC-09 |
| EC-02 | Product shows the placeholder image | No Zoom control; image click does not open modal | UC-09 |
| EC-03 | Image fails to load at runtime | Not specified | OI-02 |
| EC-04 | Modal open and user presses Escape | Modal closes; listener removed | Jira AC 5 |
| EC-05 | Click on backdrop | Modal closes | UC-03 |
| EC-06 | Component unmounts while the modal is open (for example browser Back) | Scroll lock released, listener removed | UC-06, NFR-003 |
| EC-07 | Low-resolution source image (seed uses `w=500`) | Zoomed view may look pixelated; accepted risk, no upscaling or hi-res requirement | Jira epic risk |
| EC-08 | Product route `id` changes while the modal is open | Not specified | OI-07 |
| EC-09 | Touch device | Pinch zoom is out of scope; close is possible through the visible X button | Jira out of scope, UC-07 |

## 8. Dependencies and Constraints

- Single image field only (`product.image`); no schema or API change (Jira).
- Likely change locations (Jira "likely", not mandated): `ecommerce-store/client/src/pages/ProductDetailsPage.jsx` (state plus conditional modal) and `ecommerce-store/client/src/styles/index.css` (overlay and centered max-width container). Design decisions belong to Stage 2.
- No new third-party zoom or lightbox dependency exists today; none is requested.
- Existing stack: React 18 and Vitest/Testing Library (Repo).
- Placeholder default is an external URL (`via.placeholder.com`) set by the server schema (Repo).
- Image quality depends on the source URL resolution (Jira epic risk).

## 9. Assumptions (not confirmed requirements)

- ASM-01: The Zoom control is a visible, keyboard-focusable button, and the image trigger is made focusable so that "focus returns to the trigger" (UC-05) is satisfiable. Jira and the user did not specify keyboard operability of the trigger.
- ASM-02: The modal image reuses `product.name` as its alt text and/or dialog label. Label wording was not specified.
- ASM-03: "Backdrop click closes" means a click on the overlay outside the content container; clicks inside the content container do not close it.
- ASM-04: Touch/mobile users close the modal with the visible X button (UC-07). Original Q7 (mobile/touch close behavior) is treated as answered by UC-07; the user's answer did not mention touch explicitly.
- ASM-05: Existing automated tests are in `ecommerce-store/client/src/pages/ProductDetailsPage.test.jsx` (Vitest + Testing Library). Where new tests go is a Stage 4/5 decision (see OI-04).

## 10. Open Items (residual ambiguity)

| ID | Item | Why it matters |
|---|---|---|
| OI-01 | What counts as "missing image" versus the "placeholder"? The repo has no client-side fallback; the only placeholder is the server schema default URL `https://via.placeholder.com/500x500?text=Product`. Is "missing" an empty/undefined `image`, and is "placeholder" a match on that default URL (and how is it detected)? Is a client-side fallback to be added, or is "existing placeholder/fallback" just the default URL? | FR-011, FR-013, AC-011, AC-016 cannot be implemented or tested unambiguously. |
| OI-02 | Does a runtime image load failure (broken URL, placeholder host unreachable) count as "missing"? The Jira precondition says the image is "successfully loaded" but does not state behavior otherwise. | Determines whether `onError` handling is in scope. |
| OI-03 | "Enlarged" (FR-003) has no concrete size rule given UC-02 (no extra magnification). What minimum enlargement or max-width value counts as enlarged and constrained? | AC-002/AC-003 are not measurable without a value. |
| OI-04 | Which test file to use for new tests (extend `ProductDetailsPage.test.jsx`, or add a new file/component test)? Not decided by the user. | Verification planning. |
| OI-05 | Scroll lock (FR-012) can remove the scrollbar and shift layout, in tension with NFR-002 (no layout shift). Is compensation required? Is "no layout shift" to be checked manually or automatically? | NFR-002 testability. |
| OI-06 | "About 200 ms" has no stated tolerance, and reduced-motion (`prefers-reduced-motion`) behavior is unspecified. | NFR-004 testability. |
| OI-07 | Behavior if the product `id` route param changes while the modal is open. | Edge case EC-08. |
| OI-08 | Wording, placement and visual style of the Zoom control and X button; exact accessible label text. | UI detail for design stage. |

## 11. Requirements Traceability Matrix

| Requirement | Source | Acceptance criteria | Verification (proposed) |
|---|---|---|---|
| FR-001 | Jira AC 1 | AC-001 | Component test: open shows modal with `product.image` |
| FR-002 | Jira AC 2 | AC-002 | Style/DOM check for centered, max-width container (see OI-03) |
| FR-003 | Jira AC 3 | AC-003 | Style/manual check (see OI-03) |
| FR-004 | Jira AC 4 | AC-004, AC-013 | Click X; modal removed |
| FR-005 | Jira AC 5 | AC-005, AC-013 | Keyboard Escape test |
| FR-006 | Jira AC 6 | AC-006 | Assert no thumbnail/carousel elements, single image |
| FR-007 | Jira AC 7 | AC-007 | Location unchanged; product data and form state retained; no new API call |
| FR-008 | UC-01 | AC-008 | Click image; click Zoom control |
| FR-009 | UC-02 | AC-009 | Assert no toggle, pan or scale controls |
| FR-010 | UC-03 | AC-010 | Backdrop click closes; content click does not |
| FR-011 | UC-04 | AC-011 | Missing image: no modal (see OI-01, OI-02) |
| FR-012 | UC-06 | AC-012 | Body scroll state during open, after close and unmount |
| FR-013 | UC-09 | AC-016 | Placeholder image: no Zoom control (see OI-01) |
| FR-014 | UC-07 | AC-013 | X button present and closes |
| NFR-001 | Jira NFR | AC-007 | Assert no extra API calls |
| NFR-002 | Jira NFR | AC-004 | Manual/visual check (see OI-05) |
| NFR-003 | Jira Tech Notes | AC-005 | Listener add/remove test |
| NFR-004 | UC-08 | AC-015 | Style check/manual (see OI-06) |
| NFR-005 | UC-05 | AC-014 | Attribute and focus tests |

## 12. User Clarifications (all nine questions Resolved)

Source for all rows: user clarification in SDLC session, 2026-12-17 (relayed by coordinator).

| UC | Question | Status | Answer | Folded into |
|---|---|---|---|---|
| UC-01 | Q1 Trigger | Resolved | Both: clicking the image or a visible Zoom control opens the modal. | FR-008, AC-008 |
| UC-02 | Q2 Meaning of zoom in/out | Resolved | Only open and close the modal; no extra magnification, toggle, pan or scale inside it. | FR-009, AC-009 |
| UC-03 | Q3 Backdrop click | Resolved | Clicking the backdrop closes the modal. | FR-010, AC-010 |
| UC-04 | Q4 Missing image | Resolved | Show the existing placeholder/fallback and do not open the modal. (Definition of "missing": OI-01, OI-02.) | FR-011, AC-011 |
| UC-05 | Q5 Accessibility | Resolved | Basic dialog accessibility (`role="dialog"`, `aria-modal`, accessible label, focus into dialog on open, returned to trigger on close). Advanced focus trapping stays out of scope. | NFR-005, AC-014 |
| UC-06 | Q6 Scroll lock | Resolved | Prevent background scrolling while open; restore on close/unmount. | FR-012, AC-012 |
| UC-07 | Q7 Close behavior (originally mobile/touch close) | Resolved | A visible close (X) button is required; Escape also closes. | FR-014, AC-013 |
| UC-08 | Q8 Animation | Resolved | Simple open/close transition of about 200 ms. | NFR-004, AC-015 |
| UC-09 | Q9 Placeholder image | Resolved | Do not show the Zoom control for the placeholder image. | FR-013, AC-016 |

## 13. Known Risks

- Zoomed image may look pixelated for low-resolution sources (seed `w=500`).
- Placeholder detection (OI-01) and load-failure handling (OI-02) are unresolved and may cause rework at design time.
- Scroll lock may cause layout shift (OI-05).

## 14. Approval Status

- Document status: **Approved (Stage 1 only)**
- Approval: Approved by the user on 2026-12-17, accepting open items OI-01..OI-08.
- Approval evidence: The user's own messages in the main conversation, recorded by the main assistant: "APPROVE" (with answers to Q1-Q9), "APPROVE Stage 1, accept the open items", and "APPROVE Stage 1, accept OI-01..OI-08".
- This document does not approve Stage 2 or any later stage.
- Commit authorization: Not requested and not granted. This file has not been committed.
