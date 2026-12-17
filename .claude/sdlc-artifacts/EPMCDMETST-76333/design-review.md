# Design Review: Zoom product image in a centered max-width modal (Product Details)

- Run ID: EPMCDMETST-76333
- Jira: EPMCDMETST-76333 (epic EPMCDMETST-76332)
- Stage: 3 - Design Review
- Status: **Approved (Stage 3 only)**
- Reviewer: `design-reviewer` agent (Claude Code), invoked by the main assistant
- Document date: 2026-12-17
- Branch: `implementation-plan`
- Verdict: **Approve with changes** (see Section 6)
- Approval: **None recorded.** This document is a draft for human review. It does not approve Stage 3, and it does not approve or start Stage 4.

Severity scale used: **blocker** (cannot proceed to planning until resolved), **major** (a requirement is not met by the design as written, or a design claim is wrong in a way that affects planning; needs a decision or a change before Stage 4), **minor** (a real defect or gap with a small fix, to be folded into the plan), **note** (observation, confirmation or accepted risk). Findings are labelled **Confirmed** (observed in the repository or by a read-only check) or **Potential** (reasoned, not reproduced).

---

## 1. Scope and Inputs

Reviewed:

- `.claude/sdlc-artifacts/EPMCDMETST-76333/requirements.md` (Stage 1, approved).
- `.claude/sdlc-artifacts/EPMCDMETST-76333/architecture.md` (Stage 2, approved, including decisions D-1..D-6).
- `.claude/sdlc-artifacts/EPMCDMETST-76333/workflow-session.json` (approval evidence for Stages 1 and 2; Stage 3 start evidence).
- `.claude/config/sdlc-config.json` (review areas: Correctness, Security, Error handling, Test coverage, Code clarity, DRY principle, Dependency safety).

Instructions applied: D-1..D-6 are accepted by the user and are **not re-litigated**. Where this review touches the same area (D-6 sizing, D-3 focus return), the finding is about a concrete defect in how the decision is specified, not about the decision itself.

Out of scope for this review: writing or changing code, editing `architecture.md`, `requirements.md` or `workflow-session.json`, committing, pushing, Stage 4.

## 2. Verification Performed

All checks were read-only. No source file, artifact other than this one, or Git state was changed by this review.

| # | Architecture claim | Check | Result |
|---|---|---|---|
| V-01 | Git: branch `implementation-plan`, clean tree | `git status --short`, `git branch --show-current` | Branch confirmed. Tree was clean at the start of the conversation. When re-checked during this review it showed changes in `.claude/hooks/` and `.claude/settings.json` that this review did not make (see OBS-1). |
| V-02 | Server schema default is `https://via.placeholder.com/500x500?text=Product` | Read `server/models/Product.js` lines 34-37 | **Confirmed.** |
| V-03 | A Mongoose default applies only to `undefined`, so a blank string can be stored ("not exercised") | Traced the write path: `AdminProductsPage.jsx` line 10 (`emptyForm.image = ''`), lines 79-88 (payload spreads `form`), `productController.js` lines 87-92 (create passes `image`) and 112-116 (update writes any `!== undefined`) | **Confirmed by code reading.** A product saved from the admin form with the image field left blank is sent with `image: ''`. The Missing case in 4.9 is therefore a realistic path, not a theoretical one. Mongoose behaviour itself was not executed. |
| V-04 | `ProductDetailsPage` hook order and early returns | Read `ProductDetailsPage.jsx` | **Confirmed.** Imports only `useEffect, useState` (line 1). Nine `useState` calls (lines 16-25), `useEffect([id])` (lines 39-42), early returns at lines 64-66 (`loading`, `error`, `!product`). `load()` (lines 27-37) sets `loading=true`. `submitReview` awaits `api.post` then calls `load()` (lines 55, 58). Image markup is at lines 75-77 inside a fixed `1fr 1fr` grid (line 74) with no breakpoint. |
| V-05 | `index.css` conventions | Read and grepped `index.css` | **Confirmed.** Global `img { max-width: 100%; display: block }` (47-50). `.container` max-width 1200, padding 0 20 (52-56). `.btn` hover applies `transform: translate(-2px,-2px)` and a 4px shadow (59-78). `.panel` (109-114). Sticky header `z-index: 50` (179-185). `.wishlist-btn` incl. `:focus-visible` lime outline (402-428). Only keyframes: `spin` (373). No `prefers-reduced-motion` rule. No overlay or modal rules. No `transform`/`filter`/`contain` on `.container`, `.page` (316-319), `main` or the root div (`App.jsx` 22-24), so an inline `position: fixed` overlay is not trapped by an ancestor. |
| V-06 | `AdminProductsPage` modal precedent | Read lines 146-159 | **Confirmed.** Inline-styled `position: fixed; inset: 0; rgba(10,10,10,0.6); zIndex: 100; padding: 20` overlay with a `.panel` child (`maxWidth: 500`). No Escape, no scroll lock, no ARIA, no backdrop click. |
| V-07 | Test setup: jsdom, `css: false`, `afterEach` cleanup | Read `vite.config.js` lines 23-28 and `test/setup.js` | **Confirmed.** `css: false`, `environment: 'jsdom'`, `globals: true`. `afterEach` runs `cleanup()` and `localStorage.clear()` only (lines 26-29). |
| V-08 | jsdom has no `matchMedia`; `clientWidth` is 0 while `innerWidth` is 1024 | Ran a one-off Node script against the repo's installed jsdom 25.0.1 (no files written) | **Confirmed.** `typeof window.matchMedia === 'undefined'`; `innerWidth 1024`, `documentElement.clientWidth 0`. Also confirmed: `window.location.origin` is `http://localhost:3000`. |
| V-09 | Placeholder detection via `new URL(src, origin).hostname` | Same script, using jsdom's `URL` | **Confirmed.** `' //VIA.placeholder.com/x'` gives host `via.placeholder.com`; `mug.png` gives `localhost`; a `data:` URL gives an empty host; `''` resolves to the origin (so the `hasImage` blank check must run first, as designed). |
| V-10 | `via.placeholder.com` availability "not verified" (R-03) | DNS lookup and one HTTP GET from the review machine | At review time the host resolved and returned HTTP 200 `image/png` (1364 bytes) for the schema-default URL. A single probe; no guarantee of future availability. |
| V-11 | Existing tests and patterns | Read `ProductDetailsPage.test.jsx`, `test/utils.jsx`; ran `npx vitest run` in `ecommerce-store/client` | **Confirmed.** 3 existing page tests mock `../api/axios` and use `vi.resetAllMocks()` in `beforeEach`. Baseline: **9 test files, 49 tests passed** (baseline only; not evidence for the new feature). |
| V-12 | Vitest mock-reset semantics (affects the proposed spy-based tests) | Read `node_modules/@vitest/spy/dist/index.js` lines 76-80 (vitest 2.1.9) | **Confirmed.** `mockReset` replaces the implementation with `() => void 0`; it does not restore the original. See DR-06. |
| V-13 | StrictMode | `main.jsx` line 11 | **Confirmed.** `React.StrictMode` is on, so effects double-invoke in development. |
| V-14 | Admin and other consumers of `product.image` | Grepped client and server | `ProductCard`, `CartPage`, `OrderDetailsPage`, `AdminProductsPage`, wishlist and order models read `image` as-is. None add a fallback; the feature adds the first client-side blank handling and only on the details page. |
| V-15 | Every FR, NFR, AC mapped | Cross-checked `architecture.md` Section 9 and Section 8 against `requirements.md` Sections 3-5 | See Section 5. |

Not verified (no browser, no layout engine, no E2E tool in the repo): real layout, scrollbar-width behaviour, focus rings, iOS Safari behaviour, animation timing. Findings that depend on these are marked Potential.

## 3. Review of the Lifecycle Areas Called Out

| Area | Assessment |
|---|---|
| Mount-gated effects (Escape, scroll lock, focus-in) | Sound. Conditional mounting does make cleanup structural (unmount, route change, Back). StrictMode double-invocation is safe because the scroll-lock cleanup restores saved values before the effect re-runs, and the timer effect only acts when `closing` is true. |
| Escape listener gated on `closing` | Sound. At the first `closing` render the cleanup removes the listener and the effect attaches none. Escape then Escape, or Escape then backdrop, cannot re-trigger it. |
| Exit timer | Sound for the non-reduced path: timer started in an effect keyed on `closing`, cleared in cleanup. Depends on `onClose` being referentially stable (DR-04). |
| Idempotency of close | Weak in one path. The `if (closing) return` guard reads state from the render closure and does not protect the reduced-motion path, which never sets `closing` (DR-04). |
| Scroll-lock release at unmount | Consistent and justified (no scrollbar flicker during fade-out). Cost, documented in 4.8: scroll is re-enabled after about 200 ms. Acceptable. |
| Focus return | Works with React 18 batching: `closeZoom` runs from the timer, `focus()` executes immediately while the X button still has focus, then the modal unmounts. Two gaps: scroll jump (DR-05) and the focus target disappearing when `load()` remounts the page (DR-02). |
| Unmount during exit or while open | Sound: timer cleared, listener removed, body style restored, `focus()` on a detached ref is a no-op through `?.`. |
| `id` change and reload | Claim in 4.13 is incorrect for the post-review-submit reload (DR-02). |
| Placeholder-hostname detection | Logic is correct for the cases the design lists (V-09). Observations in DR-08. |

## 4. Findings

### Summary by severity

| Severity | IDs |
|---|---|
| Blocker | none |
| Major | DR-01 |
| Minor | DR-02, DR-03, DR-04, DR-05, DR-06, DR-07 |
| Note | DR-08, DR-09, DR-10, DR-11, DR-12, OBS-1 |

---

### DR-01 - Major - Confirmed - Modal image sizing rule does not deliver "enlarged" (FR-003, AC-003) on common viewport heights, and letterboxes

- Category: Requirement coverage / correctness.
- Evidence:
  - `architecture.md` 4.12: modal image `width: 100%; height: auto; max-height: calc(100vh - 120px); object-fit: contain`, dialog `max-width: 900px`.
  - The page image is about 564 px wide at viewports of 1200 px or wider: `.container` max-width 1200 with 20 px padding (`index.css` 52-56) and a `1fr 1fr` grid with a 32 px gap (`ProductDetailsPage.jsx` 74); (1200 - 40 - 32) / 2 = 564.
  - For a square source (the schema placeholder is 500x500; seed images are `?w=500`), the height cap decides the displayed size once `100vh - 120` is less than 900. The modal image is larger than the 564 px page image only if the viewport height exceeds about 684 px. On a typical 1366x768 laptop the viewport is roughly 600-650 CSS px high, which gives a displayed image of about 480-530 px, **smaller than the page image**.
  - Because `width: 100%` keeps the `<img>` box at the full dialog width while `max-height` clamps its height, `object-fit: contain` leaves empty bands left and right inside a box up to 900 px wide, and the X button (top-right of the dialog) sits far from the visible image. (Potential visual outcome; reasoned from the CSS, not rendered.)
  - 4.12 also says that below about 600 px viewport width the enlargement "approaches 1x". This is wrong in the other direction: the page grid never collapses (no breakpoint at line 74), so the page image is always about half the viewport and the modal is nearly full width, i.e. at least about 1.6x by width at every width. The real limiter is height, which 4.12 does not analyse.
- Impact: AC-003 can fail on ordinary laptops while the design claims it is met "at desktop width". The Stage 7 manual check has no defined viewport, so the result would be arbitrary.
- Recommendation (one of; this needs the user's decision, see Q-1):
  - **Option A (guarantees enlargement):** make the overlay the scroll container (`overflow-y: auto`, dialog `margin: auto` for safe centering), drop the viewport-height cap on the image, keep `width: 100%` and the 900 px max. Tall images then scroll inside the overlay; body scroll lock is unaffected.
  - **Option B (fit to viewport):** keep the height cap but (1) shrink-wrap the dialog to the image so there is no letterboxing, and (2) restate AC-003 as "enlarged when the viewport height allows" with a named verification viewport (for example 1440x900) and an explicit statement that on shorter viewports the image can be at or below the page size. This needs the user's acceptance of that qualification.
  - In both cases the Stage 7 manual check for AC-002/AC-003 must name the viewport size.
- Blocker status: not a true blocker. It is a risk that must be resolved by decision before the CSS is specified in the plan. Unblock condition: the user picks A or B (or accepts the current rule with a documented AC-003 qualification), and the choice is recorded in the plan or an architecture amendment.

### DR-02 - Minor - Confirmed - 4.13 claim "the modal cannot be open" during `load()` is false; modal can reappear

- Category: Race condition / correctness.
- Evidence: `submitReview` (`ProductDetailsPage.jsx` 50-62) awaits `api.post` (line 55) and only then calls `load()` (line 58). While the POST is in flight the page is fully interactive, so the user can click Zoom. When the POST resolves, `load()` sets `loading=true` (line 28) and the page returns `<Loader />` (line 64), which unmounts the modal subtree (cleanups run, but the page-level `zoomOpen` stays `true`). When loading ends the modal remounts in the open state. 4.13 asserts that this case is covered "because the modal cannot be open at that moment" and puts the reset only in `useEffect([id])` (which does not run for a reload).
- Impact: Low likelihood, but the symptom is a modal that disappears and then reopens by itself, and an in-progress close (Escape or X during the 200 ms exit) is lost. Focus restore also does not happen because the Zoom button DOM is recreated.
- Recommendation: put `setZoomOpen(false)` as the first statement of `load()` (this covers the `id`-change effect, since the effect calls `load()`, and the post-review reload) instead of in the `useEffect` body. Update the 4.13 text accordingly and add a page test: open the modal, trigger a reload, assert no dialog after loading finishes.
- Blocker status: risk; fix can be carried as a plan constraint.

### DR-03 - Minor - Potential - `100vh` caps can clip the dialog, including the X button, on mobile browsers

- Category: Accessibility / robustness (EC-09, FR-014).
- Evidence: 4.12 uses `max-height: calc(100vh - 40px)` on the dialog and `calc(100vh - 120px)` on the image inside a `position: fixed; inset: 0` flex overlay. On mobile browsers with dynamic toolbars, `100vh` is larger than the visible fixed-overlay height. A centered flex child taller than its container overflows equally top and bottom, and the top overflow cannot be scrolled to. The X button is anchored at the dialog's top-right and is the only touch close path (UC-07, EC-09). Not reproduced; no browser available.
- Impact: On tall images on phones the X button could be partially or fully off-screen, which would leave touch users without a close control (backdrop tap still works, per ASM-A2).
- Recommendation: fold into the DR-01 CSS decision. Use a scrollable overlay with `margin: auto` on the dialog, or use `%`/`dvh` units with a `vh` fallback. Keep the X inside the visible region (for example `position: sticky` or fixed to the overlay corner).
- Blocker status: risk; verify manually on a real mobile browser at Stage 7 or record as Not Verified.

### DR-04 - Minor - Confirmed - Close idempotency and `onClose` dependency rely on closure state and parent discipline

- Category: Race condition / maintainability.
- Evidence: 4.7 `requestClose` is idempotent via `if (closing) return`, where `closing` is render-closure state. In the reduced-motion path (4.11) `requestClose` calls `onClose()` immediately and never sets `closing`, so the guard does not apply. In the production page, React 18 flushes discrete click/keydown updates synchronously so a second event normally sees an unmounted modal. In the isolated modal test the parent is a mock `onClose`, the modal does not unmount, and two close requests in reduced-motion mode would call `onClose` twice (the planned test "Repeated close requests call onClose once" is satisfiable only in the non-reduced path). Separately, the exit-timer effect depends on `onClose`; the design makes it stable only through `useCallback([])` in the page (4.5), so correctness depends on a caller convention.
- Impact: Low in production; makes the component's contract fragile and the test ambiguous.
- Recommendation: guard with a ref (`closeRequestedRef`) set synchronously in `requestClose`, and keep `onClose` in a ref ("latest callback") so the timer effect depends only on `closing`. State in the plan that the idempotency test runs in both normal and reduced-motion modes.
- Blocker status: risk; plan-level constraint.

### DR-05 - Minor - Potential - Focus return can scroll the page

- Category: Accessibility / UX.
- Evidence: 4.10 `closeZoom` calls `zoomTriggerRef.current?.focus()`. `focus()` scrolls the element into view by default. For the image-click path the Zoom button is at the bottom-right of the panel, which can be outside the viewport if the user clicked the upper part of the image on a short viewport. During exit the scroll lock is still active, but programmatic focus scrolling is not blocked by `overflow: hidden`, and when the lock releases the page position may differ from where the user was.
- Impact: Page jumps after closing the modal.
- Recommendation: `focus({ preventScroll: true })`.
- Blocker status: risk; plan-level constraint.

### DR-06 - Minor - Confirmed - Test-strategy gaps that would make planned tests unreliable or infeasible as written

- Category: Testability.
- Evidence and recommendations:
  1. "Product `id` change while open closes the modal (rerender at another route)" (Section 8): `renderWithProviders` builds a `MemoryRouter` with `initialEntries` (`test/utils.jsx` 29), which is ignored on re-render, and `renderDetails` (`ProductDetailsPage.test.jsx` 11-21) mounts only `Routes`. The test needs an in-tree navigation affordance (a test-only `<Link>` or a `useNavigate` helper component placed inside the providers), and `api.get` already returns the same product for any id, so the test must assert on the dialog, not on product data. Specify this in the plan.
  2. FR-007 / AC-007 "location unchanged": a `MemoryRouter` location is not observable from `window`. Use a location probe component or assert that `navigate` is not invoked.
  3. Backdrop click: the overlay has no role (the dialog is its child), so the test needs a handle (`data-testid` on the overlay, or `dialog.parentElement`). Decide which in the plan.
  4. Spying on `document.addEventListener` / `removeEventListener`: in Vitest 2.1.9 `mockReset` sets the implementation to a no-op (V-12). A leftover spy in a file whose `beforeEach` calls `vi.resetAllMocks()` (the page test file does) would silently disable later `addEventListener` calls and break the Escape tests. Require `vi.restoreAllMocks()` in `afterEach`, or prefer behavioural assertions (Escape works while open, does nothing after close) and use the spy only in the isolated modal file.
  5. `clientWidth` mocking: jsdom reports 0 (V-08). A getter spy on `documentElement` for an accessor defined on `Element.prototype` is easy to get wrong; `Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value })` plus `delete` in cleanup is more predictable. Also not verified: that `vi.stubGlobal('matchMedia', ...)` is visible as `window.matchMedia` in this Vitest jsdom environment (the design assumes `window === globalThis`; not executed here).
- Impact: wasted Stage 5 effort or false-passing tests.
- Blocker status: risk; plan-level constraints.

### DR-07 - Minor - Confirmed - Zoom control and click-handler placement details the plan must fix

- Category: Maintainability / UX.
- Evidence: 4.6 allows the image click handler on "the existing `.panel` wrapper or the `<img>`" and places the Zoom `.btn` inside the `.panel`, which has `overflow: hidden` (`ProductDetailsPage.jsx` 75). Consequences: (a) a handler on the wrapper also receives the Zoom button's click (opens twice, harmless but untidy) and clicks on the panel border; (b) `.btn:hover` translates the button by (-2px,-2px) and enlarges its shadow to 4px (`index.css` 75-78), which `overflow: hidden` clips if the button is flush with the panel edge; (c) `.btn` is `text-transform: uppercase` (line 69), so the visible text will read "ZOOM" while the accessible name stays "Zoom" (acceptable for label-in-name, but tests must query by the accessible name, not the rendered text).
- Recommendation: attach the handler to the `<img>` only; offset the Zoom button at least 12 px from the panel edges; specify the query name "Zoom" in tests.
- Blocker status: risk; plan-level constraint.

### DR-08 - Note - Confirmed - Placeholder and missing-image detection verified; D-1 is supported by repository evidence

- Evidence: V-03, V-09, V-10. A blank `image` can really reach the details page through the admin form (`AdminProductsPage.jsx` 10, 79-88; `productController.js` 87-92, 112-116), which supports D-1 and the Missing branch. Host-based matching, relative paths and protocol-relative/whitespace variants behave as designed. `data:` URLs are treated as zoomable (empty host), which is appropriate.
- Residual: only the exact host `via.placeholder.com` is treated as a placeholder (accepted, ASM-A4); other placeholder services, and values already stored in a database, are not detected. `new URL` is evaluated on each render; negligible cost (a `useMemo` is optional).
- R-03 status: the host was serving the default image at review time (V-10); this is a point-in-time check only.

### DR-09 - Note - Confirmed - D-3 consequence for verification wording

- D-3 is accepted and not re-litigated. For Stage 7, AC-014 ("focus returns to the trigger") must be verified as "focus returns to the Zoom button, for both open paths", otherwise a literal reading against the image click path would report a false failure. A mouse user who clicked the image will see focus land on a button they did not touch; that is the accepted cost recorded in 4.10.

### DR-10 - Note - Confirmed - Scope, DRY and convention consistency

- Scope: D-4 (padding compensation) and D-5 (reduced motion) are approved additions, each isolated. Nothing else beyond the requirements was found. The `closing` phase plus timer is the main added complexity and is justified by NFR-004.
- DRY: the overlay colours, `z-index: 100` and flex centering duplicate the inline Admin modal (`AdminProductsPage.jsx` 147-158), and the placeholder URL duplicates the server default (R-02). Both are accepted: refactoring the Admin modal is out of scope and the duplication is small. The plan should add a comment cross-referencing both.
- Conventions: component-per-file default export, colocated tests, flat kebab CSS names (`.zoom-*`), `type="button"` with `aria-label`/`aria-hidden` glyph all match `WishlistButton.jsx` and existing files. No dependency added; no lint or CI config exists in the repo (Not Found), so style compliance can only be checked by review.

### DR-11 - Note - Confirmed - Accessibility residuals

- Basic dialog semantics in 4.10 are adequate for UC-05. No focus trap and no `inert` background are an accepted limitation (R-08), not a defect. Two small points: (a) the fade-out keyframe should not start from a different opacity than the element currently has, otherwise closing during the 200 ms enter animation causes a visible pop (cosmetic; Potential); (b) `aria-label` on the dialog plus the image `alt` duplicate the product name for screen readers, which is acceptable. Not a requirement issue.

### DR-12 - Note - Confirmed - Portal decision and stacking

- The inline (non-portal) mount is acceptable: no `transform`/`filter`/`contain` ancestors (V-05), overlay `z-index: 100` is above the sticky header's 50 and the wishlist card button's 1. If a later change adds such an ancestor, switch to `createPortal`. No change needed now.

### OBS-1 - Note - Confirmed - Working-tree change not made by this review

- At the start of the conversation `git status` was clean. When re-checked near the end of this review, `git status --short` listed: ` D .claude/hooks/block-secrets.cjs`, ` M .claude/hooks/secret-protection.json`, ` M .claude/settings.json` (126 deletions in total). This review made no writes other than this file, so these changes come from another actor. They concern the secret-file hook referred to in the project instructions (CLAUDE.md sections 12 and 16). They are outside this story's scope and were left untouched. The user should confirm they are intentional (Q-3) before any commit or PR stage (CLAUDE.md sections 11 and 17 require a clean preflight and no unrelated changes).

## 5. Requirement Coverage Check

Result key: **Covered** = design element and verification entry exist and are adequate; **Covered (manual)** = covered by design but verified only by review or manual check (acknowledged R-12); **Partial** = gap noted in a finding.

| Req | Design element (architecture.md) | Verification entry | Result |
|---|---|---|---|
| FR-001 / AC-001 | 4.4, 4.6 | Section 8 page test | Covered |
| FR-002 / AC-002 | 4.12 (flex center, `max-width: 900px`) | Review plus manual | Covered (manual); viewport to be named (DR-01) |
| FR-003 / AC-003 | 4.12 | Review plus manual | **Partial** (DR-01) |
| FR-004 / AC-004 | 4.7, 4.14 | X click test | Covered |
| FR-005 / AC-005 | 4.7 | Escape test | Covered |
| FR-006 / AC-006 | 4.4, 4.7 | Single `img` test | Covered |
| FR-007 / AC-007 | 4.5, 4.6 | State preservation, location, API-count tests | Covered; location assertion needs a probe (DR-06); reload case needs DR-02 |
| FR-008 / AC-008 | 4.6 | Two trigger tests | Covered; handler placement per DR-07 |
| FR-009 / AC-009 | 4.4 | No toggle/pan/scale controls test | Covered |
| FR-010 / AC-010 | 4.7 | Backdrop and inside-click tests | Covered; overlay test handle per DR-06 |
| FR-011 / AC-011 | 4.9, D-1 | Blank image test | Covered (blank path confirmed realistic, DR-08) |
| FR-012 / AC-012 | 4.8 | Body overflow tests (close and unmount) | Covered; release occurs at unmount after ~200 ms, documented |
| FR-013 / AC-016 | 4.6, 4.9 | Placeholder test | Covered |
| FR-014 / AC-013 | 4.7 | X plus Escape tests | Covered; touch visibility of X per DR-03 |
| NFR-001 | 4.4, 8 | API call count test | Covered |
| NFR-002 | 4.8 | Arithmetic unit test plus manual | Covered (manual) |
| NFR-003 | 4.7 | Listener lifecycle tests | Covered; spy hygiene per DR-06 |
| NFR-004 / AC-015 | 4.11 | JS delay test plus CSS review | Covered (manual for CSS); DR-04 for idempotency |
| NFR-005 / AC-014 | 4.10 | Attribute and focus tests | Covered; D-3 wording per DR-09; scroll per DR-05 |
| BR-001..004 | 4.4, 4.6, 4.9, 4.7 | As above | Covered |
| EC-01, EC-02 | 4.9 | Placeholder and blank tests | Covered |
| EC-03 | Out of scope (D-2) | None | Accepted by user |
| EC-04 | 4.7 | Escape test | Covered |
| EC-05 | 4.7 | Backdrop test | Covered |
| EC-06 | 4.8, 4.13 | Unmount-while-open tests | Covered |
| EC-07 | Accepted risk R-01 | None | Accepted |
| EC-08 | 4.13 | Id-change test | **Partial** (DR-02, DR-06) |
| EC-09 | 4.14 X button | Manual only | Partial (DR-03) |
| OI-01..OI-08 | Section 13 | - | All proposed resolutions are consistent with the repository (V-03, V-09); OI-03 weakened by DR-01 |

Traceability table (architecture Section 9) is complete: every FR, NFR and AC listed in the requirements appears with a design element. No requirement is missing from the design; the gaps are quality gaps within covered requirements (DR-01, DR-02).

### Review-area results (project config and task focus)

| Area | Result |
|---|---|
| Correctness | One major (DR-01) and one minor (DR-02) |
| Security | No findings. No new sink: `img src` only; `new URL` result is not rendered; no new network surface; no secrets |
| Privacy | No findings. No data collected or stored |
| Error handling | Adequate. `matchMedia` absence handled by optional chaining (verified absent in jsdom, V-08); load failure out of scope (D-2) |
| Test coverage | Good breadth; reliability gaps in DR-06 |
| Code clarity / maintainability | Sound structure; DR-04, DR-07 |
| DRY principle | Accepted duplications (DR-10) |
| Dependency safety | No new dependency |
| Accessibility | Adequate for UC-05; DR-03, DR-05, DR-09, DR-11 |
| Regression risk | Low. Existing 49 tests pass at baseline (V-11). Existing wishlist tests use `image: 'mug.png'`, so a Zoom button will now render in them; none query buttons by index or by a name that collides with "Zoom". Hooks must be added above the early returns (V-04, R-10) |
| Scope creep | None beyond approved D-4, D-5 |
| Repo conventions | Consistent (DR-10) |

## 6. Overall Verdict

**Approve with changes.**

The architecture is sound: the mount-gated lifecycle design, hook-order constraint, placeholder detection and security posture hold up against the repository. No blocker was found. One major item (DR-01) needs a user decision because, as written, the sizing rule can fail FR-003/AC-003 on ordinary laptop viewports. Six minor findings are small fixes.

### Changes required before Stage 4 (Implementation Planning)

1. **DR-01:** the user chooses sizing Option A or B (or accepts an AC-003 qualification), and the choice is written into the plan (or an architecture 4.12 amendment). The verification viewport for AC-002/AC-003 is named.
2. **DR-02:** the reset of `zoomOpen` moves into `load()`, and 4.13's claim is corrected (plan constraint or architecture amendment).
3. **DR-03..DR-07:** carried into the implementation plan as constraints (ref-based close guard, `onClose` in a ref, `preventScroll`, scrollable/`dvh`-safe overlay, test-hygiene rules, handler and button placement).

How the changes are recorded is the user's decision (Q-2): amend `architecture.md` (requires Stage 2 re-approval, since it is an approved artifact) or carry them as explicit constraints in `impl-plan.md` under this approved review. This review has not changed `architecture.md`.

### Open questions needing the user's decision

- **Q-1 (DR-01):** Sizing: Option A (scrollable overlay, enlargement guaranteed by width) or Option B (fit to viewport, AC-003 qualified and a verification viewport named)? Recommended: Option A, because it makes FR-003 hold at any height and also resolves DR-03.
- **Q-2:** Record DR-01/DR-02 as an amendment to `architecture.md` (with re-approval of Stage 2) or as plan constraints in Stage 4? Recommended: plan constraints, since D-1..D-6 are unchanged and only implementation-level CSS and reset placement change.
- **Q-3 (OBS-1):** Are the deletions and edits under `.claude/hooks/` and `.claude/settings.json` intentional?

### Unresolved accepted risks (no action needed for Stage 4)

R-01 (pixelation), R-03 (placeholder host availability, point-in-time check only), R-06 (iOS scroll lock), R-08 (no focus trap), R-09 (drag-release backdrop close), R-12 (manual-only checks), plus items marked Not Verified in Section 2.

## 7. Approval Status

- Document status: **Approved (Stage 3 only)**
- Approval: Approved by the user on 2026-12-17 with decisions Q-1 = Option A (overlay scrolls; width alone guarantees enlargement; also resolves DR-03) and Q-2 = DR-01/DR-02 recorded as plan constraints in `impl-plan.md`, not as an amendment to `architecture.md`. Q-3 (unexpected `.claude/hooks/` and `.claude/settings.json` changes) is not yet answered.
- Approval evidence: the user's own message "APPROVE Stage 3, Q-1 A, Q-2 plan constraints", recorded by the main assistant. The earlier "APPROVE start Stage 3 Design Review" approved starting only.
- This document does not approve Stage 4 and Stage 4 has not been started.
- No source code, `architecture.md`, `requirements.md` or `workflow-session.json` was modified. Nothing was committed, pushed or opened as a PR.
