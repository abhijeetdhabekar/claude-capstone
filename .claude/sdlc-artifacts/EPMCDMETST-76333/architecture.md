# Architecture: Zoom product image in a centered max-width modal (Product Details)

- Run ID: EPMCDMETST-76333
- Jira: EPMCDMETST-76333 (epic EPMCDMETST-76332)
- Stage: 2 - Architecture Design
- Status: **Approved (Stage 2 only)**
- Document date: 2026-12-17
- Branch: `implementation-plan`
- Input: `.claude/sdlc-artifacts/EPMCDMETST-76333/requirements.md` (Stage 1, approved by the user; OI-01..OI-08 accepted for resolution here)
- Scope of this document: high-level design only. No source code has been modified in this stage.

Labels used: **Verified** = observed in the repository during this stage. **Proposed** = design decision made here. **ASM** = assumption. **D-nn** = decision that the user is asked to confirm by approving this document. **Not Found** = looked for and absent.

---

## 1. Architecture Overview and Objectives

Add a view-only "zoom" interaction to the Product Details page. A customer opens the single product image in a centered, max-width modal overlay and closes it again, without leaving the page or losing page state.

The change is **client-only** and **self-contained**: one new presentational component, small additions to `ProductDetailsPage.jsx`, and new CSS rules. There is no server, API, schema or dependency change.

Design goals, in priority order:

1. Meet FR-001..014 / NFR-001..005 with the smallest change that fits the existing codebase.
2. Keep the modal lifecycle-driven (mounted only while open), so that the Escape listener and scroll lock exist only while the modal exists (NFR-003, FR-012) and are cleaned up by a single `useEffect` cleanup.
3. Reuse existing conventions (plain CSS in `index.css`, `.btn` / `.panel` look, colocated Vitest + Testing Library tests, `renderWithProviders` / `makeProduct`).
4. No new dependency.

## 2. Requirements and Constraints (summary)

Full text is in `requirements.md`. Constraints that shape the design:

- Single image field `product.image` only; no gallery, no thumbnails, no `images[]` (FR-006, BR-001).
- Zoom is open/close only: no magnification toggle, pan or scale (FR-009).
- Both the image and a visible Zoom control open the modal (FR-008). Close by X button, Escape and backdrop click (FR-004, FR-005, FR-010, FR-014).
- No Zoom control and no modal for the placeholder image or a missing image (FR-011, FR-013).
- Background scroll lock while open, restored on close and unmount (FR-012).
- About 200 ms open/close transition (NFR-004). Basic dialog accessibility, no advanced focus trapping (NFR-005).
- No extra API calls (NFR-001). No layout shift (NFR-002). Escape listener only while open (NFR-003).
- Out of scope: pinch zoom, zoom on listing cards, admin/upload changes, gallery.

## 3. Existing System Context (Verified)

| Area | Finding | Evidence |
|---|---|---|
| Git | Branch `implementation-plan`, working tree clean at start of this stage. Note `.claude/sdlc-artifacts/` is git-ignored (already recorded in `workflow-session.json`), which is why artifacts do not show in `git status`. | `git status --short` (empty), `workflow-session.json` |
| Stack | React 18.3, react-router-dom 6, axios, Vite 5, Vitest 2 with jsdom 25, Testing Library (react 16, jest-dom, user-event 14). Plain JavaScript (`.jsx`), ES modules. | `ecommerce-store/client/package.json` |
| Test config | `environment: 'jsdom'`, `globals: true`, `setupFiles: ./src/test/setup.js`, **`css: false`** (stylesheet is not processed in tests; jsdom does no layout). `afterEach` runs `cleanup()` and `localStorage.clear()`. | `client/vite.config.js`, `client/src/test/setup.js` |
| Test helpers | `renderWithProviders(ui, { route, user })` (MemoryRouter + Auth/Wishlist/Cart providers), `makeProduct()` with `image: 'mug.png'`. | `client/src/test/utils.jsx` |
| Page under change | `ProductDetailsPage.jsx` (178 lines). Hooks `useState` x9 and one `useEffect([id])` are declared first; **early returns** for `loading`, `error` and `!product` come after them; the main JSX follows. The image is `<div className="panel" style={{ padding: 0, overflow: 'hidden' }}><img src={product.image} alt={product.name} style={{ width: '100%' }} /></div>` inside a `1fr 1fr` grid (gap 32) in `.container` (max-width 1200, padding 20). Product is loaded by `api.get('/products/${id}')`; `load()` sets `loading=true`, which makes the page return `<Loader />`. `load()` is also re-run after a review is submitted. | `client/src/pages/ProductDetailsPage.jsx` |
| Existing tests | `ProductDetailsPage.test.jsx` has one `describe('ProductDetailsPage wishlist heart')` with 3 tests, mocks `../api/axios` (`get/post/delete`), and a `renderDetails(product)` helper routing `/product/:id` at `/product/p1`. | `client/src/pages/ProductDetailsPage.test.jsx` |
| Styling | Single global stylesheet `client/src/styles/index.css`; CSS custom properties (`--black`, `--white`, `--red`, `--lime`, `--border`, `--shadow*`); neo-brutalist look (2px black borders, offset shadows). Class naming is flat kebab-case by feature (`.wishlist-btn`, `.wishlist-btn-lg`). Transitions are `0.12s`. Global `img { max-width: 100%; display: block; }`. z-index in use: 50 (sticky header), 1. **No** `prefers-reduced-motion` rule exists. **No** overlay/modal CSS exists. | `client/src/styles/index.css` |
| Existing modal precedent | `AdminProductsPage.jsx` renders an inline modal: `position: fixed; inset: 0; background: rgba(10,10,10,0.6); display:flex; center; zIndex: 100; padding: 20` with a `.panel` child (`maxWidth: 500, maxHeight: '90vh'`) using **inline styles**. It has no Escape handling, no scroll lock, no ARIA, no backdrop click. It is not a reusable component. | `client/src/pages/admin/AdminProductsPage.jsx` lines 146-159 |
| Component conventions | One default-exported function component per file in `client/src/components/`, colocated `*.test.jsx`, `memo` used on `WishlistButton`. Buttons are `type="button"` with `aria-label`/`title` and `aria-hidden` glyph spans (`WishlistButton.jsx`). | `client/src/components/*` |
| Placeholder / image defaults | Server schema `image: { type: String, default: 'https://via.placeholder.com/500x500?text=Product' }`. A Mongoose default applies only when the value is `undefined`; an explicit empty string is stored as is (general Mongoose behaviour, not exercised here). **No client-side fallback**: `grep` for `placeholder`, `onError`, `via.placeholder` finds only the schema default and the search-input placeholder text. | `server/models/Product.js`; grep over `ecommerce-store` excluding `node_modules`/`dist` |
| Zoom/modal/dialog dependencies | `Not Found` (no zoom, lightbox or dialog library). | `package.json`, grep |
| Lint / format config | `Not Found` (no ESLint/Prettier config or script; the page has an `eslint-disable` comment, so ESLint may be run externally). | glob for `.eslintrc*`, `eslint.config.*`, `.prettierrc*` |
| CI | `Not Found` (no `.github/` directory). | glob |
| Docs | `ecommerce-store/README.md` exists; it lists features (mentions "modal form" for admin). Updating it is not required by the requirements. | grep |

## 4. Proposed Architecture

### 4.1 Approach

**Chosen: a new, small, reusable presentational component `ImageZoomModal`, mounted conditionally by `ProductDetailsPage`, with the open/closed state kept in the page.**

Rationale:

- Conditional mounting ties every side effect (Escape listener, scroll lock, focus move) to the component's lifecycle: effects run on mount, cleanups run on unmount. This makes NFR-003 and FR-012 structurally true, including EC-06 (unmount while open, for example browser Back) with no extra code.
- The page already owns product data and all the state that must survive zoom (qty, review form, FR-007). Open/closed is one more piece of page state; the modal owns only its own transient state (`closing`).
- A separate component keeps `ProductDetailsPage.jsx` readable (it is already ~180 lines) and gives a focused unit-test target.

### 4.2 Component diagram

```mermaid
flowchart TB
  subgraph Client["ecommerce-store/client (React 18 SPA)"]
    subgraph Page["ProductDetailsPage (existing, modified)"]
      S["state: product, qty, review fields (existing)\nNEW: zoomOpen (bool), zoomTriggerRef (ref to Zoom button)"]
      H["NEW module-local helpers:\nhasImage / isPlaceholderImage -> zoomable"]
      IMG["Product image panel\nimg (click opens) + Zoom button (NEW)"]
    end
    MODAL["ImageZoomModal (NEW)\nprops: src, alt, label, onClose\nlocal state: closing"]
    CSS["styles/index.css (modified)\n.zoom-* rules, keyframes, reduced-motion"]
    API["api/axios (existing, unchanged)"]
  end
  Server["Express/Mongo server (existing, unchanged)\nProduct.image: String"]

  Page -->|"mounts when zoomOpen && zoomable"| MODAL
  IMG -->|"click -> setZoomOpen(true)"| S
  MODAL -->|"onClose()"| S
  S -->|"focus()"| IMG
  MODAL -.->|"className"| CSS
  Page -->|"GET /products/:id (existing, once per load)"| API
  API --> Server
  MODAL -. "no network access" .- API
```

### 4.3 Data-flow / event-flow diagram

```mermaid
sequenceDiagram
  actor U as Customer
  participant P as ProductDetailsPage
  participant M as ImageZoomModal
  participant D as document / body

  Note over P: product already loaded (existing flow).<br/>zoomable = has real image (not missing, not placeholder)
  U->>P: click image  OR  click/press Zoom button
  P->>P: zoomTriggerRef = Zoom button; setZoomOpen(true)
  P->>M: mount (src, alt, label, onClose)
  M->>D: body overflow hidden (+ padding-right compensation); add keydown listener
  M->>M: focus X (close) button
  Note over M: CSS enter animation ~200 ms
  alt X button / Escape / backdrop click
    U->>M: close request
    M->>D: remove keydown listener
    M->>M: closing = true (CSS exit animation); reduced motion: skip delay
    M->>P: onClose() after ~200 ms (or at once if reduced motion)
    P->>P: setZoomOpen(false); zoomTriggerRef.focus()
    P-->>M: unmount
    M->>D: cleanup: restore previous body overflow / padding-right
  end
  Note over P,M: No api.get / api.post call occurs anywhere in this flow (NFR-001)
```

### 4.4 Component responsibilities

| Component | Status | Responsibilities | Inputs | Outputs / side effects |
|---|---|---|---|---|
| `ProductDetailsPage` | Existing, modified | Owns `zoomOpen`; decides whether the image is zoomable; renders the image panel with the Zoom control and image click handler; conditionally mounts the modal; restores focus to the Zoom button on close; closes the modal when the product `id` changes. | `product.image`, `product.name`, route `id` | Mounts/unmounts `ImageZoomModal`; calls `.focus()` on the Zoom button |
| `ImageZoomModal` | **New** (`client/src/components/ImageZoomModal.jsx`) | Renders overlay + centered dialog + single image + X button; handles Escape, backdrop click and X; runs the exit delay; applies and restores scroll lock; moves focus in on mount; carries the ARIA attributes. Knows nothing about products or the API. | `src` (string), `alt` (string), `label` (string, dialog accessible name), `onClose` (stable callback) | Calls `onClose` once after the exit transition; modifies `document.body.style` and a `keydown` listener only while mounted |
| Helpers `hasImage`, `isPlaceholderImage` | New, **module-local** to `ProductDetailsPage.jsx` (not exported) | Pure functions deciding "missing" and "placeholder" (see 4.9). Kept local to avoid adding a new `utils/` directory (none exists) for two tiny functions; they are exercised through page behavior tests. | `product.image` | boolean |
| `styles/index.css` | Existing, modified | New `.zoom-*` rules (overlay, dialog, image, X button, Zoom button, cursor), two keyframe animations, reduced-motion override. | - | - |
| `api/axios`, server, `Product` model | Existing, **unchanged** | - | - | - |

### 4.5 State and where it lives

| State | Location | Reason |
|---|---|---|
| `zoomOpen: boolean` | `ProductDetailsPage` (`useState(false)`) | Page owns the trigger, the focus-return target, and the "close on id change" rule. |
| `zoomTriggerRef` | `ProductDetailsPage` (`useRef(null)`), attached to the Zoom button | Stable focus-return target (see D-3). |
| `closeZoom` | `ProductDetailsPage` (`useCallback`, empty deps) | Must be referentially stable so that the modal's exit timer is not reset by parent re-renders. Does `setZoomOpen(false)` then `zoomTriggerRef.current?.focus()`. |
| `closing: boolean` | `ImageZoomModal` (`useState(false)`) | Purely a presentation/lifecycle detail of the exit animation. |

**Hook-order constraint (important for Stage 5):** `ProductDetailsPage` has early `return`s (`loading`, `error`, `!product`). The new `useState`, `useRef`, `useCallback` calls and the `setZoomOpen(false)` reset in the existing `useEffect([id])` must be placed **above** those early returns, together with the existing hooks. Placing them after would violate the Rules of Hooks and break rendering. `zoomable` is a plain derived value computed after the early returns (no hook).

### 4.6 Triggers (FR-001, FR-008, AC-001, AC-008)

- **Image click:** an `onClick` on the image panel (the existing `.panel` wrapper or the `<img>`) calls the same `openZoom`. The image gets a `zoom-in` cursor via CSS. The image is **not** made a tab stop (see D-3).
- **Zoom control:** a real `<button type="button" className="btn btn-sm zoom-btn" aria-haspopup="dialog">Zoom</button>` positioned over the bottom-right corner of the image panel (`.panel` gets `position: relative`, the button `position: absolute`). It is the keyboard-accessible trigger and the focus-return target for **both** trigger paths.
- Both call `openZoom`, which does `setZoomOpen(true)`. Nothing else (no navigation, no fetch, no change to product/cart/wishlist/review state): FR-007, BR-002, NFR-001.
- Both triggers render only when `zoomable` is true; otherwise the image is shown as today with no handler, no cursor change and no button (FR-011, FR-013).

### 4.7 Close paths and the Escape handler (FR-004, FR-005, FR-010, FR-014, NFR-003)

All three paths call one internal `requestClose()` in `ImageZoomModal`:

1. **X button** (`<button type="button" className="zoom-close" aria-label="Close zoomed image">` containing an `aria-hidden` glyph) -> `requestClose`.
2. **Escape:** `useEffect` attaches `document.addEventListener('keydown', onKey)` where `onKey` calls `requestClose` when `event.key === 'Escape'`. The effect depends on `closing`; when `closing` is true the effect attaches nothing, and its cleanup removes the listener. So the listener is attached only while the modal is open and not already closing, and is removed on close and on unmount.
3. **Backdrop:** `onClick` on the overlay element; it calls `requestClose` only if `event.target === event.currentTarget`. Clicks inside the dialog bubble but have a different `target`, so they do not close it (AC-010 second clause, ASM-03).

`requestClose` is idempotent (`if (closing) return`), so Escape followed immediately by a backdrop click, or a double click, closes once.

**Exit sequence:** `requestClose` sets `closing = true` (adds `.is-closing` which plays the exit animation), then a second effect starts `setTimeout(onClose, ZOOM_TRANSITION_MS)` and clears it in its cleanup. If reduced motion is requested, `onClose()` is called immediately without the delay (see 4.11). `onClose` unmounts the modal.

### 4.8 Scroll lock and layout shift (FR-012, NFR-002, OI-05)

Implemented in a `useEffect` with `[]` deps inside `ImageZoomModal`, so it runs exactly while the modal is mounted:

1. Read and save `document.body.style.overflow` and `document.body.style.paddingRight` (previous inline values, not assumed empty).
2. Compute `scrollbarWidth = window.innerWidth - document.documentElement.clientWidth`.
3. Set `body.style.overflow = 'hidden'`. If `scrollbarWidth > 0` and `clientWidth > 0`, also set `body.style.paddingRight` to the previous computed padding plus `scrollbarWidth` px, so the content does not jump when the vertical scrollbar disappears.
4. Cleanup restores the saved inline values exactly.

Trade-off and decision (OI-05, **D-4**):

- Removing the scrollbar on desktop browsers that use classic (non-overlay) scrollbars would widen the viewport by ~15 px and shift the page, conflicting with NFR-002. Padding compensation avoids this without a global style change.
- Alternative considered: `html { scrollbar-gutter: stable }`. Rejected: it applies to every page of the app (reserves a gutter even where the page does not overflow) and has later Safari support than the other engines; it changes behavior outside this story's scope.
- Alternative considered: no compensation (accept the shift). Simpler but visibly violates NFR-002 on classic-scrollbar desktops. Not recommended.
- The `clientWidth > 0` guard exists because jsdom reports `clientWidth` 0 while `innerWidth` is 1024; without it a test would compute a 1024 px padding.
- The scroll lock is released at **unmount** (after the exit animation), not at the start of closing. Releasing earlier would bring the scrollbar back during the fade-out, causing a visible shift. Consequence: "scrolling works again" holds after about 200 ms (or immediately with reduced motion); tests must wait for unmount.
- Known limitation: iOS Safari historically ignores `overflow: hidden` on `body` for touch scrolling. Mobile pinch/gesture behavior is out of scope, and the effect on iOS is cosmetic (background may scroll). Not verified in this stage; recorded as a risk.
- Verification of "no layout shift" is **manual** (browser with a classic scrollbar, compare element positions before/after open). It cannot be automated here: jsdom does no layout and no browser/E2E tool exists in the repo (`Not Found`). The compensation arithmetic is unit-tested by mocking `clientWidth`.

### 4.9 Missing-image and placeholder handling (FR-011, FR-013, EC-01, EC-02, OI-01, OI-02)

Definitions (Proposed, resolving OI-01):

- **Missing:** `product.image` is not a string, or is empty/whitespace after `trim()`.
- **Placeholder:** the image URL's hostname is `via.placeholder.com`, determined with `new URL(src, window.location.origin)` inside `try/catch` (a malformed value is treated as not-a-placeholder). Host matching is used rather than an exact string match so that the server default and any variant of the same service (other size or text) are treated as placeholders. Relative paths such as the test fixture `mug.png` resolve to the local origin and are therefore zoomable.
- `zoomable = hasImage && !isPlaceholderImage`.

Behavior:

| Image state | Rendered in page | Zoom button | Image click | Modal |
|---|---|---|---|---|
| Real image | `<img src={product.image}>` | shown | opens | can open |
| Placeholder (host match) | `<img src={product.image}>` (unchanged) | **not rendered** (FR-013, AC-016) | no handler | never mounts |
| Missing (blank) | `<img>` with `src` set to the placeholder URL (D-1) | not rendered | no handler | never mounts (FR-011, AC-011) |

**D-1 (user to confirm):** for a *blank* image the repo has no client fallback, so "show the existing placeholder/fallback" (UC-04) is met by rendering the same placeholder URL the server uses. This introduces a client-side constant that mirrors the server default (`https://via.placeholder.com/500x500?text=Product`); the two must be kept in sync (duplication risk, low). Alternative: leave the blank `src` as-is (browser shows a broken-image icon, no zoom). Recommended: show the placeholder URL, since UC-04 explicitly asks for a placeholder.

**Runtime load failure (OI-02), D-2:** treated as **out of scope**; no `onError` handling. A broken URL that is not a placeholder host still shows the Zoom control and opens the modal with a broken image. Rationale: the Jira precondition assumes a successfully loaded image, no requirement defines the behavior, and adding an `imgFailed` state would introduce new behavior without a requirement. If the user wants it, the cheap extension is a page-level `imgFailed` state set from the page `<img onError>` that folds into `zoomable`; this is not part of the proposed design. Note: the `via.placeholder.com` host's availability was **not verified** in this stage; if it is unreachable the placeholder image itself would fail to load and nothing in this design would hide that.

### 4.10 Dialog accessibility (NFR-005, AC-014)

Basic dialog accessibility only; no focus trap (UC-05, out of scope).

- Dialog container (`.zoom-dialog`, a child of the overlay): `role="dialog"`, `aria-modal="true"`, `aria-label={label}` where `label` is passed by the page as `Enlarged image of ${product.name}` (OI-08 wording; `aria-label` chosen over `aria-labelledby` because there is no visible heading to reference).
- Image: `alt={alt}` with `alt = product.name`, same as the page image (ASM-02).
- Focus in: on mount, an effect focuses the X (close) button (via ref). It is the first and only interactive element, so keyboard users can dismiss immediately.
- Focus out: `closeZoom` in the page calls `zoomTriggerRef.current?.focus()` after setting `zoomOpen` false. The ref points at the Zoom button regardless of whether the user opened via image click or Zoom button. This is why the Zoom button is the focus-return target: browsers differ on whether mouse-clicking a button focuses it (notably Safari/macOS Firefox), so reading `document.activeElement` on open is unreliable, and a ref is deterministic.
- **D-3 (deviates from ASM-01, user to confirm):** ASM-01 suggested making the *image* trigger focusable. Proposed instead: the image click is a mouse convenience only and is not a tab stop; the Zoom button is the single keyboard-operable control and the focus-return target for both paths. Rationale: avoids two tab stops doing the same thing and avoids a focusable button wrapping an image whose accessible name would just be the product name. Cost: after opening with a mouse click on the image, focus returns to the Zoom button (a different element than was clicked). If the user prefers literal "return to the clicked element", the image would need to be wrapped in a button.
- **Known, accepted limitation:** with no focus trap, Tab from inside the dialog can reach background controls; `aria-modal` tells assistive technology the background is inert but does not enforce it in all browsers. Accepted per UC-05.
- No `inert`/`aria-hidden` is applied to the background (kept minimal; part of "advanced" handling).

### 4.11 Transition and reduced motion (NFR-004, AC-015, OI-06)

- Mechanism: CSS keyframe animations, not state-driven transitions. `.zoom-overlay` plays `zoom-fade-in` (opacity 0 to 1, with the dialog scaling from about 0.96 to 1) for **200 ms** on mount; `.zoom-overlay.is-closing` plays `zoom-fade-out` for 200 ms with `animation-fill-mode: forwards`.
- The JS exit delay uses a single constant `ZOOM_TRANSITION_MS = 200`. It is declared at the top of `ImageZoomModal.jsx` and is not exported (a component file that also exports non-components can disturb react-refresh), and the CSS carries a comment pointing at it. The two values (CSS 200 ms, JS 200) must be kept equal; this duplication is the cost of not reading computed styles. A test asserts the JS delay behavior; the CSS value is checked by review.
- Tolerance (OI-06 resolved): "about 200 ms" is defined as exactly 200 ms in both places; no measurement tolerance is imposed because real browser timing cannot be asserted in jsdom. Verification is by code review of the CSS and the constant, plus a manual visual check.
- **Reduced motion (OI-06 resolved, a small addition beyond the stated requirements, flagged as D-5):** `@media (prefers-reduced-motion: reduce)` sets `animation: none` on the overlay and dialog. In JS, `const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches` (optional chaining because jsdom does not implement `matchMedia`); when true, `requestClose` calls `onClose()` immediately with no `closing` phase and no timer. This adds no new visible feature; it only respects a user preference. Not a requirement in Jira or the clarifications; included because a ~200 ms fade is the kind of motion the preference exists for, and the cost is two small blocks. It can be dropped without affecting any FR/AC.

### 4.12 Measurable size recommendations (FR-002, FR-003, AC-002, AC-003, OI-03)

Recommended CSS values (Proposed; **D-6** to confirm):

| Property | Value | Notes |
|---|---|---|
| Overlay | `position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(10,10,10,0.6); z-index: 100` | Mirrors the existing admin modal (z-index 100 is above the header's 50). |
| Dialog container | `position: relative; width: 100%; max-width: 900px; max-height: calc(100vh - 40px)` | **max-width 900 px** is the constraint required by FR-002. Centering comes from the flex overlay. |
| Modal image | `width: 100%; height: auto; max-height: calc(100vh - 120px); object-fit: contain` | `width: 100%` is explicit because the global `img { max-width: 100% }` alone would not enlarge a small source. |
| Look | `.panel`-style border and `var(--shadow-lg)` | Matches the neo-brutalist theme. |

Enlargement is measurable like this: at a viewport of 1200 px or wider, the page image is about 564 px wide ((1200 - 40 padding - 32 gap) / 2) and the modal image up to 900 px wide, which is about 1.6 times larger. On narrow viewports the modal is limited by the viewport (width minus 40 px), so for viewports under about 600 px the enlargement approaches 1x and is not guaranteed; AC-003 is therefore verified at desktop width. Source resolution limits sharpness (seed images use `?w=500`, so the 900 px display is an upscale; EC-07 accepted risk). These numbers are computed from the verified CSS (container 1200 px, padding 20 px, grid gap 32 px), not measured in a browser.

CSS values cannot be asserted in the test setup (`css: false`, no layout in jsdom). Verification: code review of the rules plus manual browser check.

### 4.13 Route change while open (EC-06, EC-08, OI-07)

Two cases, both handled:

- **Unmount (browser Back, navigating away):** the modal unmounts with the page; the effect cleanups remove the listener and restore the body styles. Focus restore is a no-op because the trigger is detached. No extra code.
- **`id` param changes while the same component instance stays mounted** (for example following a link between products, if one is added later): `load()` sets `loading` true and the page returns `<Loader />`, which unmounts the modal subtree, but `zoomOpen` would remain `true` and the modal would **reappear with the new product's image** after loading. To prevent this, the existing `useEffect([id])` gets `setZoomOpen(false)` as its first statement. Resolution: the modal closes (no stale zoom of the wrong product).
- Same mechanism covers `load()` after a review submit: the modal cannot be open at that moment, so no behavior change.

### 4.14 Zoom and X wording and placement (OI-08)

| Element | Proposal |
|---|---|
| Zoom button | Visible text **"Zoom"** (no emoji), `.btn .btn-sm .zoom-btn`, overlaid on the bottom-right of the image panel, `aria-haspopup="dialog"`. Accessible name is its visible text, "Zoom" (label-in-name satisfied). |
| X button | Glyph "x" (multiplication sign, `aria-hidden`) in a `.zoom-close` square button at the top-right inside the dialog, `aria-label="Close zoomed image"` and matching `title`. Styled like `.wishlist-btn` (border, `var(--shadow-sm)`, `:focus-visible` lime outline). |
| Dialog label | `Enlarged image of <product name>` |

## 5. Technology Choices and Rationale

| Decision | Choice | Rationale | Alternatives considered |
|---|---|---|---|
| UI library | Plain React 18 component | No dependency needed; matches repo | Third-party lightbox/zoom (rejected: new dependency, supply-chain surface, out-of-scope features such as pan/zoom, FR-009) |
| Native `<dialog>` element | Not used | jsdom support for `showModal()` is partial (Not verified here), and test reliability matters more than the built-in focus trap, which UC-05 explicitly does not require | `<dialog>` + `showModal()` |
| Portal | Not used; modal rendered as a child at the page root | The overlay is `position: fixed` and the panel's `overflow: hidden` does not clip fixed descendants; no ancestor with `transform` was found on the path (`.container`, `.page`). A portal to `document.body` would be more robust against future ancestors with `transform`/`filter`. | `createPortal(modal, document.body)` (acceptable; low-cost change if Stage 3 prefers it) |
| Styling | Class rules appended to `index.css`, `zoom-` prefix | Repo convention (`wishlist-*`). The admin modal's inline styles are not a model to follow for a reusable component. | Inline styles; CSS modules (not used in repo) |
| Animation | CSS keyframes + JS exit delay | No library; works with `css: false` in tests because JS delay is independent of CSS | `transitionend` event (never fires in jsdom, flaky tests) |
| Open/close state | `useState` in page | Smallest sufficient; no context/store needed | Context (over-engineered), URL state (would cause navigation; contradicts FR-007) |
| New files | `ImageZoomModal.jsx`, `ImageZoomModal.test.jsx` | Separation + testability | Inline JSX in the page (page becomes harder to test; effects mixed with page effects) |

## 6. Security and Error-Handling Considerations

- **Security:** the modal renders `product.image` into an `<img src>` exactly as the page does today; it adds no new sink (no `dangerouslySetInnerHTML`, no URL-based navigation, no `href`). `new URL()` parsing is used only for a hostname comparison and its result is never rendered. No secrets, credentials or tokens involved. No new network calls, so no new CSRF/CORS/authz surface.
- **Privacy:** none; no data collected or stored.
- **Input validation:** `hasImage` rejects non-strings and blank strings; `new URL` is wrapped in `try/catch`.
- **Error handling:** image load failure is out of scope (D-2). `matchMedia` absent -> treated as no reduced-motion preference. `onClose` timer cleared on unmount (no state update on an unmounted component).
- **Failure scenarios:** (a) modal unmount mid-exit (route change) -> timer cleared, scroll lock and listener cleaned up; (b) rapid double close -> idempotent `requestClose`; (c) `id` change while open -> closed by reset (4.13); (d) blank/placeholder image -> never zoomable.
- **Scalability / performance:** negligible. The modal mounts only on demand; the image is already in the browser cache from the page render (same URL), so no additional request is expected under normal cache behavior (not measured). No server load.
- **Operational:** no config, feature flag, migration or deployment change.

## 7. Dependencies and Integration Points

- Internal: `ProductDetailsPage` <-> `ImageZoomModal` (props listed in 4.4); `index.css` classes; existing `.btn`, `.panel`, CSS variables.
- External: none new. The only external URL is the pre-existing placeholder host `via.placeholder.com`, whose availability is not verified here.
- API: **no** new or changed endpoint, request or response. **Server schema: no change.** `Product.image` stays a single String.
- Browser APIs: `document.addEventListener`, `document.body.style`, `window.matchMedia` (optional), `URL`.

## 8. Test Strategy (OI-04 resolved)

Framework: Vitest + Testing Library + user-event (existing). No new test dependency. Tests are written in Stage 5 and executed in Stage 7; this document runs nothing.

**Test file locations (Proposed, resolves OI-04):**

1. **Extend** `ecommerce-store/client/src/pages/ProductDetailsPage.test.jsx` with new `describe('ProductDetailsPage image zoom')` (its own `beforeEach(() => vi.resetAllMocks())`), reusing `renderDetails` and `detailed()`. Page-level integration tests: triggers, placeholder/missing gating, state preservation, NFR-001, id-change reset, focus return.
2. **New** `ecommerce-store/client/src/components/ImageZoomModal.test.jsx` (colocated, like `WishlistButton.test.jsx`): modal-in-isolation tests for ARIA, close paths, listener lifecycle, scroll lock, exit delay, reduced motion.

Conventions to follow: query by role/name; scope modal assertions with `within(screen.getByRole('dialog'))` because the page `<img alt="Blue Mug">` and the modal `<img alt="Blue Mug">` share a name (`getAllByRole('img', ...)` otherwise); use `userEvent`; real timers with `waitFor`/`findBy*` (the 200 ms delay is below the 1000 ms default timeout) rather than fake timers; stub `matchMedia` with `vi.stubGlobal` and call `vi.unstubAllGlobals()` in `afterEach`; spy `document.addEventListener/removeEventListener` for the listener test; spy `document.documentElement.clientWidth` getter and set `window.innerWidth` for the compensation test.

| Test | Level | Covers |
|---|---|---|
| Clicking the product image opens a dialog with the same `src` (`mug.png`) and name | page | FR-001, AC-001, FR-008, AC-008 |
| Clicking the Zoom button opens the dialog | page | FR-008, AC-008 |
| Dialog has `role="dialog"`, `aria-modal="true"`, accessible name `Enlarged image of Blue Mug` | modal | NFR-005, AC-014 |
| After open, `document.activeElement` is the close button | modal/page | NFR-005, AC-014 |
| X click closes (dialog gone), focus returns to the Zoom button | page | FR-004, FR-014, AC-004, AC-013, AC-014 |
| Escape closes | modal/page | FR-005, AC-005, AC-013 |
| Backdrop click closes; click inside dialog/on the image does not | modal | FR-010, AC-010 |
| `keydown` listener added only while open; removed after close and after unmount while open | modal | NFR-003, EC-04, EC-06 |
| Escape pressed with modal closed does nothing; listener not attached | page | NFR-003, BR-004 |
| `body.style.overflow` is `hidden` while open; the previous inline value is restored after close and after unmount while open | modal | FR-012, AC-012, EC-06 |
| Padding compensation applied when `innerWidth - clientWidth > 0` and removed on close; not applied when `clientWidth` is 0 | modal | NFR-002 (arithmetic), OI-05 |
| Exit delay: `onClose` not called immediately after close request, called after about 200 ms; called immediately when `matchMedia` reports reduced motion | modal | NFR-004, AC-015, OI-06 |
| Repeated close requests call `onClose` once | modal | robustness |
| Placeholder URL image (`https://via.placeholder.com/500x500?text=Product`): no Zoom button; image click opens nothing | page | FR-013, AC-016, EC-02 |
| Blank/missing image: no Zoom button, no dialog on image click, `<img>` shows the placeholder URL (per D-1) | page | FR-011, AC-011, EC-01 |
| Real image shows exactly one `img` inside the dialog and no thumbnail/carousel/toggle/pan controls (only the close button is a button) | page/modal | FR-006, FR-009, AC-006, AC-009 |
| Open and close do not change location, quantity selection, or review textarea content; product heading still present | page | FR-007, AC-007 |
| `api.get`/`api.post` call counts are unchanged by open/close | page | NFR-001 |
| Product `id` change while open closes the modal (rerender at another route) | page | EC-08, OI-07 |

**Not automatable here (manual / review evidence for Stage 7):** AC-002 (centered, max-width 900 px), AC-003 (enlarged at desktop width), NFR-002 (no visible layout shift with a classic scrollbar), and the CSS half of NFR-004 (200 ms). Reasons: `css: false` and no layout engine in jsdom; no browser/E2E tool exists in the repo (`Not Found`). These must be reported as manual or Not Verified, never as passed by unit tests.

Existing tests must still pass unchanged (3 wishlist tests; `App.test.jsx` and component tests as a regression run). The `makeProduct` helper in `test/utils.jsx` does not need changes (`image` can be overridden by `detailed({ image: '' })`).

## 9. Requirements-to-Design Traceability

| Req | Design element | Section |
|---|---|---|
| FR-001 | `zoomOpen` state + conditional `<ImageZoomModal src={product.image}>`; image click handler | 4.4, 4.6 |
| FR-002 | `.zoom-overlay` flex centering + `.zoom-dialog { max-width: 900px }` | 4.12 |
| FR-003 | Modal image `width: 100%` of up to 900 px vs ~564 px page image (desktop) | 4.12 |
| FR-004 | X button -> `requestClose` | 4.7, 4.14 |
| FR-005 | Document `keydown` Escape listener inside modal | 4.7 |
| FR-006 | Modal renders one `<img>` and the X button only; no gallery elements | 4.4, 4.7 |
| FR-007 | State is a boolean in the page; no navigation, fetch or reset of other state | 4.5, 4.6 |
| FR-008 | Image `onClick` and Zoom button both call `openZoom` | 4.6 |
| FR-009 | Modal has no toggle/pan/scale controls; only the X button | 4.4, 4.12 |
| FR-010 | Overlay `onClick` with `target === currentTarget` check | 4.7 |
| FR-011 | `zoomable` false for missing image: no handler, no button, modal never mounts; placeholder shown (D-1) | 4.9 |
| FR-012 | Body overflow lock in modal effect, restored in cleanup (close and unmount) | 4.8 |
| FR-013 | Zoom button rendered only when `zoomable` (not placeholder host) | 4.6, 4.9 |
| FR-014 | X button plus Escape | 4.7 |
| NFR-001 | Modal has no API access; props only; test on call counts | 4.4, 8 |
| NFR-002 | Scrollbar-width padding compensation; manual verification | 4.8 |
| NFR-003 | Listener attached in effect gated on `closing`; cleanup removes it; conditional mount | 4.7 |
| NFR-004 | CSS keyframes 200 ms + JS exit delay 200 ms; reduced-motion handling | 4.11 |
| NFR-005 | `role`, `aria-modal`, `aria-label`; focus to X on mount; ref focus return | 4.10 |
| AC-001 | as FR-001 | 4.6 |
| AC-002 | as FR-002 | 4.12 |
| AC-003 | as FR-003 | 4.12 |
| AC-004 | as FR-004 | 4.7 |
| AC-005 | as FR-005 | 4.7 |
| AC-006 | as FR-006 | 4.4 |
| AC-007 | as FR-007, NFR-001 | 4.5, 4.6 |
| AC-008 | as FR-008 | 4.6 |
| AC-009 | as FR-009 | 4.4 |
| AC-010 | as FR-010 | 4.7 |
| AC-011 | as FR-011 | 4.9 |
| AC-012 | as FR-012 | 4.8 |
| AC-013 | as FR-014, FR-005 | 4.7 |
| AC-014 | as NFR-005 | 4.10 |
| AC-015 | as NFR-004 | 4.11 |
| AC-016 | as FR-013 | 4.9 |

Every FR-001..014, NFR-001..005 and AC-001..016 has a design element above and a test or manual-verification entry in Section 8. BR-001..004 and EC-01..09 are covered in 4.4, 4.7-4.9, 4.13 and Section 8 (EC-03 is intentionally out of scope, D-2; EC-07 and EC-09 are accepted risks).

## 10. Files Expected to Change

| File | Change | Type |
|---|---|---|
| `ecommerce-store/client/src/components/ImageZoomModal.jsx` | New component (overlay, dialog, image, X button, effects) | New |
| `ecommerce-store/client/src/pages/ProductDetailsPage.jsx` | `zoomOpen`, `zoomTriggerRef`, `openZoom`, `closeZoom`; reset in `useEffect([id])`; module-local `hasImage` / `isPlaceholderImage` and placeholder constant; Zoom button + image click; conditional modal. Hooks placed before early returns. | Modified |
| `ecommerce-store/client/src/styles/index.css` | `.zoom-*` rules, 2 keyframes, reduced-motion media query, `cursor: zoom-in`, panel `position: relative` for the page image panel (via a class rather than editing the inline style, to be settled in Stage 4) | Modified |
| `ecommerce-store/client/src/components/ImageZoomModal.test.jsx` | Modal unit tests | New |
| `ecommerce-store/client/src/pages/ProductDetailsPage.test.jsx` | New `describe` for zoom | Modified |

Explicitly **not** changed: `server/**` (no API, route, controller or schema change), `client/package.json` and lockfile (no dependency), `client/src/test/utils.jsx` and `setup.js`, `vite.config.js`, `.claude/**` other than this artifact and the session file the orchestrator maintains. `ecommerce-store/README.md` update is optional and not required by any requirement.

## 11. Risks, Trade-offs and Accepted Risks

| ID | Risk / trade-off | Likelihood / impact | Mitigation / status |
|---|---|---|---|
| R-01 | Pixelated enlargement for low-res sources (seed `w=500`, upscaled to up to 900 px) | High / low-medium | Accepted (EC-07, Jira epic risk); recommend `max-width` rather than a larger value; no upscaling logic |
| R-02 | Placeholder client constant duplicates the server default; the two can drift. Host matching mitigates URL variants. | Low / low | Single constant, commented with the server file reference; D-1 |
| R-03 | `via.placeholder.com` availability not verified; when the host is down the placeholder shows a broken image | Unknown / low | Pre-existing; out of scope; noted |
| R-04 | Runtime image load failure still offers Zoom (D-2) | Low / low | Accepted; cheap extension described in 4.9 |
| R-05 | Scroll lock compensation can mis-compute in unusual browsers (zoomed pages, overlay scrollbars, `clientWidth` 0 in jsdom) | Low / low | Guards; manual check; restores exact prior values |
| R-06 | iOS Safari may still scroll the background | Medium / low | Known platform limitation; mobile gestures out of scope; not verified |
| R-07 | CSS 200 ms and JS 200 ms constants can drift | Low / low | Comment cross-reference; review check |
| R-08 | No focus trap: Tab can leave the dialog | Medium / low | Accepted per UC-05 |
| R-09 | Drag started inside the dialog and released on the overlay may count as a backdrop click | Low / low | Accepted; the single non-text image makes text-selection drags unlikely. Mitigation if needed: track `mousedown` target |
| R-10 | Hooks placed after early returns would break the page | Medium if overlooked / high | Called out in 4.5; Stage 4 plan and Stage 6 review must check; existing wishlist tests cover page rendering |
| R-11 | Accessible-name collision in tests (page image and modal image share the same `alt`) | High / low | Scope queries with `within(dialog)` (Section 8) |
| R-12 | NFR-002, AC-002, AC-003 and the CSS half of NFR-004 cannot be proven by the available automated tests | Certain / medium | Report as manual/Not Verified at Stage 7; do not claim passed |
| R-13 | Artifacts directory is git-ignored (pre-existing finding, `workflow-session.json`), conflicting with CLAUDE.md section 7 | n/a | Out of scope for this design; to be settled before the PR stage |

Trade-offs: reduced-motion handling and scroll-lock compensation go slightly beyond the literal requirements (D-4, D-5) for quality; both are small, isolated and removable. Delayed unmount adds a timer and a `closing` state (modest complexity) in exchange for satisfying "open/close transition" literally.

## 12. Assumptions

- ASM-A1: The product details page is the only place `product.image` needs zoom; listing cards are out of scope (Jira).
- ASM-A2: Desktop-first; touch users close the modal with the X button or a backdrop tap (UC-07, ASM-04); no pinch.
- ASM-A3: A single modal instance exists at a time; there is no other code that locks `body` scroll. Verified: grep found no other `body.style` / `overflow` handling in the client.
- ASM-A4: The `via.placeholder.com` URL is the only placeholder in use. Verified in the repo; data already stored in a database could contain other placeholder values (Not Found / not inspectable here).
- ASM-A5: Existing `renderWithProviders` / `makeProduct` helpers suffice for new tests; `vitest` `css: false` stays unchanged.
- ASM-A6: jsdom provides `document.activeElement`, `focus()`, and `userEvent.keyboard('{Escape}')` behavior needed by the tests; `matchMedia` is absent in jsdom and must be stubbed (not verified by running in this stage).
- ASM-A7: A 900 px max-width is acceptable to the product owner as "constrained" (OI-03).

## 13. Proposed Resolution of Open Items

| OI | Proposed resolution | Where |
|---|---|---|
| OI-01 | Missing = non-string or blank `image`. Placeholder = hostname `via.placeholder.com`. A blank image is displayed using the placeholder URL (D-1). | 4.9 |
| OI-02 | Runtime load failure is out of scope; no `onError` (D-2). Optional extension described. | 4.9 |
| OI-03 | Dialog `max-width: 900px`; image `width: 100%`, `max-height: calc(100vh - 120px)`; about 1.6x the page image at 1200 px or wider; verified at desktop width, manually (D-6). | 4.12 |
| OI-04 | Extend `ProductDetailsPage.test.jsx` for page-level behavior; add colocated `components/ImageZoomModal.test.jsx` for the component. | 8 |
| OI-05 | Compensate for the scrollbar with `body` `padding-right` while locked, restore exact prior values; verify layout shift manually (D-4). | 4.8 |
| OI-06 | Exactly 200 ms in CSS and JS; no measured tolerance; reduced-motion: no animation and immediate close (D-5). | 4.11 |
| OI-07 | Reset `zoomOpen` to false in the `useEffect([id])`; unmount handled by cleanups. | 4.13 |
| OI-08 | Zoom button text "Zoom", bottom-right over the image; X button top-right inside the dialog, `aria-label="Close zoomed image"`; dialog label `Enlarged image of <name>`. | 4.14 |

## 14. Decisions Needing the User's Confirmation (by approving this document or requesting changes)

| ID | Decision | Recommended | Alternative |
|---|---|---|---|
| D-1 | Blank image: display the placeholder URL via a mirrored client constant | Yes | Leave blank `src` as-is (broken-image icon) |
| D-2 | Runtime image load failure is not handled (out of scope) | Yes | Add `imgFailed` via `onError` that hides Zoom |
| D-3 | Image click is mouse-only (not a tab stop); the Zoom button is the keyboard control and focus-return target for both paths (deviates from ASM-01) | Yes | Wrap the image in a focusable button and return focus to whichever trigger opened |
| D-4 | Scroll-lock layout-shift compensation via `padding-right` | Yes | Accept the shift; or `scrollbar-gutter: stable` globally |
| D-5 | Add `prefers-reduced-motion` handling (not in any requirement) | Yes | Omit |
| D-6 | Dialog `max-width: 900px` | Yes | Another value (for example 800 or 1000 px) |

Unresolved questions that remain after this design: none that block Stage 3. Items for the design reviewer to scrutinize: D-3 (accessibility deviation), the hook-order constraint (R-10), and the placement of helpers (module-local vs a shared file).

## 15. Validation Performed (this stage)

- Read the approved `requirements.md` in full and mapped every FR, NFR and AC (Section 9).
- Checked `git status` (clean) and branch (`implementation-plan`) before inspecting.
- Inspected, read-only: `ProductDetailsPage.jsx`, `ProductDetailsPage.test.jsx`, `index.css`, `AdminProductsPage.jsx` (modal precedent), `ProductCard.jsx`, `WishlistButton.jsx`, `test/utils.jsx`, `test/setup.js`, `vite.config.js`, `package.json`, `server/models/Product.js`, `.claude/config/sdlc-config.json`, `workflow-session.json`, and searched the client and server for `zoom`, `placeholder`, `onError`, `overflow`, `matchMedia`, `modal`, `dialog`, lint/CI configuration.
- No source code was modified. No tests, builds or Jira/GitHub actions were run in this stage. Test strategy and behavior claims about jsdom (for example `matchMedia` absence, `clientWidth` 0) are stated from general jsdom behavior and are to be confirmed when the tests are run in Stage 5/7.
- The 564 px and 1.6x figures are derived from the verified CSS values, not measured.

## 16. Approval Status

- Document status: **Approved (Stage 2 only)**
- Approval: Approved by the user on 2026-12-17, including the recommended choices D-1..D-6.
- Approval evidence: the user's own message "APPROVE", sent in the main conversation after the Stage 2 summary listing D-1..D-6, recorded by the main assistant. This does not approve Stage 3 or any later stage.
- Next stage (Design Review) is not started and must not start until the user explicitly approves this stage.
- Commit authorization: not requested and not granted. Nothing has been committed or pushed.
