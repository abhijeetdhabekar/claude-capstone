# Implementation Plan: Zoom product image in a centered max-width modal (Product Details)

- Run ID: EPMCDMETST-76333
- Jira: EPMCDMETST-76333 (epic EPMCDMETST-76332)
- Stage: 4 - Implementation Planning
- Status: **Approved (Stage 4 only)**
- Approval: Approved by the user on 2026-12-17 ("APPROVE Stage 4"). It does not start Stage 5.
- Document date: 2026-12-17
- Branch: `implementation-plan` (current; see Section 11)
- Planner: `implementation-planner` agent (Claude Code), invoked by the main assistant
- Start evidence: the user's own message "APPROVE start Stage 4 Implementation Planning", relayed by the main assistant. It approves starting Stage 4 only, not this output.

Labels: **Verified** = observed in the repository or by a read-only command during this stage. **Planned** = decided here. **Not Found** = looked for and absent. **Not Verified** = could not be checked here.

---

## 1. Inputs, Precedence and Scope

### 1.1 Approved inputs

| Input | Status | Used for |
|---|---|---|
| `requirements.md` | Approved (Stage 1) | FR-001..014, NFR-001..005, AC-001..016, EC-01..09 |
| `architecture.md` | Approved (Stage 2), decisions D-1..D-6 accepted. **Not amended.** | Component design, file list, test strategy |
| `design-review.md` | Approved (Stage 3), verdict Approve with changes | DR-01..DR-12, OBS-1 |
| User decisions at Stage 3 | Q-1 = Option A; Q-2 = DR-01/DR-02 carried as plan constraints | Sections 2 and 3 |
| Q-3 (unrelated `.claude/hooks` and `settings.json` changes) | **Unanswered** | Section 12 |

### 1.2 Precedence rule for Stage 5 and Stage 6

`architecture.md` is intentionally unchanged. Where `architecture.md` and this plan disagree, **this plan's constraints prevail** (user decision Q-2). The disagreements are exactly these, and no others:

| Architecture text | Replaced or corrected by |
|---|---|
| 4.12 modal image `max-height: calc(100vh - 120px)` and dialog `max-height: calc(100vh - 40px)` | Q-1 Option A, Section 2 (PC-1). The overlay scrolls; width alone guarantees enlargement. |
| 4.12 sentence "below about 600 px the enlargement approaches 1x" | Wrong, per DR-01. The page grid never collapses (`ProductDetailsPage.jsx` line 74), so width-based enlargement holds at every viewport width (Section 2, PC-1). |
| 4.13 "`setZoomOpen(false)` as the first statement of `useEffect([id])`" and "the modal cannot be open at that moment" (post-review reload) | DR-02 / PC-2: the reset moves into `load()`; the claim in 4.13 is false because the review POST is awaited while the page is interactive. |
| 4.5 / 4.7 idempotency via render-closure `if (closing) return`, and `onClose` identity relying on `useCallback([])` | DR-04 / PC-4: ref-based guard and "latest `onClose`" ref. |
| 4.10 `zoomTriggerRef.current?.focus()` | DR-05 / PC-5: `focus({ preventScroll: true })`. |

### 1.3 In scope and out of scope

In scope: the five files listed in Section 4. Out of scope: server, API, schema, `package.json`, lockfile, `vite.config.js`, `src/test/setup.js`, `src/test/utils.jsx`, `AdminProductsPage.jsx` (no refactor of its inline modal), `ecommerce-store/README.md` (no requirement; see T-08), listing-card zoom, gallery, pinch zoom, focus trap, image load-failure handling (D-2).

## 2. Plan Constraints Carried from Design Review (PC-1..PC-9)

These are binding on Stage 5. Section 3 maps each DR item to the task that satisfies it.

### PC-1 (DR-01 + DR-03, Q-1 Option A) - Sizing: the overlay scrolls, width alone guarantees enlargement

- `.zoom-overlay`: `position: fixed; inset: 0; display: flex; padding: 20px; overflow-y: auto; overscroll-behavior: contain; background: rgba(10,10,10,0.6); z-index: 100`. **Do not use `align-items: center`** on the overlay (a centered flex child taller than the container overflows upward and the top cannot be scrolled to). Centering uses `margin: auto` on the dialog, which centers on both axes when there is room and falls back to top-aligned scrolling when the dialog is taller than the viewport.
- `.zoom-dialog`: `position: relative; width: 100%; max-width: 900px; margin: auto`, panel look (`border: var(--border); background: var(--white); box-shadow: var(--shadow-lg)`). **No `max-height`, and no `overflow` property on the dialog** (an `overflow` value on the dialog would make it the scroll container and break the sticky close button below).
- `.zoom-image`: `width: 100%; height: auto`. **No `vh`, `dvh` or `max-height` cap.** `object-fit: contain` is not needed because the box is not height-clamped.
- The X button must stay reachable while a tall image is scrolled and must stay inside the `role="dialog"` element (focus must land inside the dialog, AC-014). Planned approach: the X sits in a zero-height, `position: sticky; top: 8px` row as the first child of the dialog, with the button aligned to the right. Because the dialog has no `overflow`, the nearest scroll container is the overlay, so sticky works. An animated `transform` on the dialog does not break sticky. If this approach does not behave in the manual check (Section 9), the fallback is `position: fixed` on the X relative to the overlay, with the animation moved from the dialog to a wrapper that is not an ancestor of the X; any such change is a plan deviation to report in `implementation-notes.md`.
- Computed (not measured) enlargement, from the verified CSS (`.container` 1200 px max, 20 px side padding, page grid `1fr 1fr` with 32 px gap and no breakpoint): page image is (min(viewport, 1200) - 40 - 32) / 2 wide; modal image is min(900, viewport - 40) wide. At 1440 px: 564 vs 900 (about 1.6x). At 1024 px: 476 vs 900 (about 1.9x). At 768 px: 348 vs 728 (about 2.1x). At 375 px: about 152 vs 335 (about 2.2x). The modal image is wider than the page image at every viewport width. These figures must be confirmed in the browser (Section 9) and not reported as passed from this arithmetic.
- Body scroll lock is unaffected: the page behind stays locked; only the overlay scrolls.

### PC-2 (DR-02, Q-2) - Reset `zoomOpen` in `load()`, correct architecture 4.13

- `setZoomOpen(false)` is the **first statement of `load()`**, not of the `useEffect([id])` body. `load()` is already called by the `useEffect([id])` (covers an `id` change) and by `submitReview` (covers the post-review reload).
- Corrected claim, to be copied into `implementation-notes.md`: the modal can be open when `load()` runs after a review submit, because `submitReview` awaits `api.post` while the page stays interactive. `load()` sets `loading=true`, the page returns `<Loader />`, the modal subtree unmounts (cleanups run), and without the reset `zoomOpen` would stay `true` and the modal would reappear after loading. The reset in `load()` prevents that. Focus return is not possible in this case because the Zoom button DOM is recreated; this is accepted.
- Must be covered by a page test (T-06): open the modal, trigger a reload through a review submit, assert no dialog after loading finishes.

### PC-3 (DR-03) - Mobile clipping

Satisfied by PC-1 (no `vh` caps, scrollable overlay, sticky X). Verified manually on a real mobile browser or recorded as Not Verified (Section 9).

### PC-4 (DR-04) - Ref-based close guard and latest-`onClose` ref in `ImageZoomModal`

- `closeRequestedRef = useRef(false)` is checked and set **synchronously** in `requestClose`. This guard applies to **both** the animated path and the reduced-motion path, so a second request (Escape then backdrop, double click) calls `onClose` at most once, even when the parent does not unmount the modal.
- `onCloseRef = useRef(onClose)`, updated on each render (`onCloseRef.current = onClose` inside an effect or during render per existing React 18 practice); the exit-timer effect calls `onCloseRef.current()` and depends on `closing` only, so it does not depend on the parent keeping `onClose` referentially stable. The page still passes a `useCallback([])` `closeZoom` (cheap, keeps the contract obvious).
- The idempotency test must run in **both** normal and reduced-motion modes (T-03).

### PC-5 (DR-05) - `preventScroll`

- `closeZoom` calls `zoomTriggerRef.current?.focus({ preventScroll: true })`.
- The modal's focus-in on mount also uses `closeButtonRef.current?.focus({ preventScroll: true })` (consistent, avoids scroll movement when the overlay mounts).

### PC-6 (DR-06) - Test constraints (apply to T-03 and T-06)

1. **`id` change test (page):** `renderWithProviders` builds the `MemoryRouter` from `initialEntries`, which is ignored on re-render, and `renderDetails` mounts only `Routes`. Add, **inside `ProductDetailsPage.test.jsx` only**, a small in-tree navigation affordance (a test-only `<Link to="/product/p2">` rendered beside the `Routes`, or a `useNavigate` helper component). `api.get` returns the same product for any id, so the assertion is on the dialog being gone, not on product data. Do not change `src/test/utils.jsx`.
2. **FR-007 / AC-007 "location unchanged":** `MemoryRouter` location is not visible on `window`. Add a `LocationProbe` test component that renders `useLocation().pathname` (and `search`) into the DOM, and assert it is unchanged by open and close.
3. **Backdrop handle:** the overlay has no role. Decision: add `data-testid="zoom-overlay"` to the overlay element (the repo already uses `data-testid` in 3 files, 10 occurrences, Verified). Query it with `screen.getByTestId('zoom-overlay')`.
4. **Spy hygiene:** in Vitest 2.1.9 `mockReset` replaces the implementation with a no-op (Verified in design review V-12). The page test file calls `vi.resetAllMocks()` in `beforeEach`. Therefore: (a) spies on `document.addEventListener` / `removeEventListener` are used **only** in `ImageZoomModal.test.jsx`, which must call `vi.restoreAllMocks()` in `afterEach`; (b) page tests use behavioural assertions only (Escape works while open, does nothing after close). In the spy test, do not assert absolute call counts (user-event and Testing Library may attach their own document listeners); capture the handler passed to `addEventListener('keydown', handler)` after mount and assert `removeEventListener('keydown', <same handler>)` after close and after unmount.
5. **`clientWidth`:** jsdom reports `documentElement.clientWidth` as 0 and `innerWidth` as 1024 (Verified in design review V-08). Mock with `Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: N })` and remove it with `delete document.documentElement.clientWidth` in cleanup. Set `window.innerWidth` through `Object.defineProperty` and restore the original in cleanup.
6. **`matchMedia`:** absent in jsdom. First step of T-03: confirm that `vi.stubGlobal('matchMedia', fn)` is visible as `window.matchMedia` in this Vitest jsdom environment (not yet verified). If not visible, assign `window.matchMedia = fn` directly and `delete window.matchMedia` in `afterEach`. Use `vi.unstubAllGlobals()` in `afterEach` when stubbing.
7. **Name collision:** the page `<img alt="Blue Mug">` and the modal `<img alt="Blue Mug">` share an accessible name. Scope all modal assertions with `within(screen.getByRole('dialog'))`.
8. **Timers:** real timers with `waitFor` / `findBy*` (the 200 ms exit delay is below the 1000 ms default timeout). "Not called immediately" assertions run right after the request, before awaiting.
9. **Scroll-lock release:** it happens at unmount (after about 200 ms, or immediately in reduced motion). Assert restoration only after `waitFor` / `waitForElementToBeRemoved` of the dialog.

### PC-7 (DR-07) - Trigger placement

- Click handler on the `<img>` element only, not on the `.panel` wrapper (the Zoom button is inside the panel and would otherwise bubble into the handler; panel border clicks would also open it).
- Zoom button is `position: absolute` inside a `position: relative` panel with at least **12 px** offset from the panel edges (`bottom: 12px; right: 12px`), because the panel has `overflow: hidden` and `.btn:hover` translates the button by (-2px,-2px) with a 4px shadow, which would be clipped if flush.
- `.btn` applies `text-transform: uppercase` (`index.css` line 69): the visible text reads "ZOOM" while the accessible name is "Zoom". Tests query `getByRole('button', { name: 'Zoom' })`. Testing Library string names match the full accessible name, so this does not collide with "Close zoomed image", "Add to Cart" or the wishlist button names.
- Panel positioning is done through a class (`zoom-panel`) in `index.css`, not by editing the inline style object, so the existing inline `padding: 0; overflow: hidden` stays untouched.

### PC-8 (DR-09) - Verification wording for AC-014

At Stage 7, AC-014 "focus returns to the trigger" is verified and reported as "focus returns to the Zoom button, for **both** open paths (image click and Zoom button)". Reporting it literally against the clicked image would produce a false failure (D-3).

### PC-9 (DR-10, DR-11, DR-12, DR-08) - Small notes carried into the code

- DR-11: the exit keyframes specify only `to { opacity: 0 }` (and `to { transform: scale(0.96) }` for the dialog), with **no `from`**, so closing during the 200 ms enter animation starts from the current computed value and does not pop.
- DR-10: add short comments cross-referencing the admin inline modal (`AdminProductsPage.jsx` lines 147-158; same `rgba(10,10,10,0.6)` and `z-index: 100`) and the server default placeholder (`server/models/Product.js`). No refactor of the admin modal.
- DR-12: keep the inline (non-portal) mount. Re-check that no ancestor of the mount point has `transform`, `filter` or `contain` (none found, Verified in design review V-05). If one is added later, switch to `createPortal`.
- DR-08: only the exact host `via.placeholder.com` is a placeholder (accepted). Add test cases for a protocol-relative, upper-case and whitespace-prefixed variant of that host to lock the behaviour verified in design review V-09.

## 3. Constraint Mapping

### 3.1 Design review findings to tasks

| Finding | Severity | Satisfied by | How it is verified |
|---|---|---|---|
| DR-01 | Major | T-04 (CSS, PC-1); T-02 (no height cap in markup); manual M-02, M-03 | Code review of rules; manual check at named viewports |
| DR-02 | Minor | T-05 (reset in `load()`); T-06 (reload test); T-08 (correction recorded in notes) | Page test; review |
| DR-03 | Minor (Potential) | T-04 (PC-1, sticky X, scrollable overlay); manual M-07 | Manual on mobile or recorded Not Verified |
| DR-04 | Minor | T-02 (refs); T-03 (idempotency in both modes) | Unit tests |
| DR-05 | Minor (Potential) | T-05 (`preventScroll` in `closeZoom`); T-02 (focus-in) | Review; manual M-06 |
| DR-06 | Minor | T-03 and T-06 (PC-6 items 1-9) | Test review |
| DR-07 | Minor | T-05 (handler on `<img>`, button class); T-04 (12 px offset); T-06 (name "Zoom") | Review; page tests |
| DR-08 | Note | T-06 (placeholder variant cases) | Page tests |
| DR-09 | Note | PC-8; T-08; Stage 7 report wording | Stage 7 |
| DR-10 | Note | T-02, T-04, T-05 (cross-reference comments) | Review |
| DR-11 | Note | T-04 (exit keyframes with `to` only) | Review; manual M-05 |
| DR-12 | Note | T-02 / T-05 (inline mount, no portal) | Review |
| OBS-1 / Q-3 | Note | Section 12; T-01 and T-09 (never stage the three files) | `git status` / `git diff --cached --stat` |

### 3.2 Architecture decisions to tasks

| Decision | Satisfied by | Notes |
|---|---|---|
| D-1 blank image shows the placeholder URL via a mirrored client constant | T-05 (`PLACEHOLDER_IMAGE_URL`, `hasImage`, display `src`); T-06 (blank-image test asserts the `<img>` `src`, no Zoom, no dialog) | Comment references `server/models/Product.js` |
| D-2 runtime image load failure out of scope | No task adds `onError`. T-07 review checks that none was added. | Accepted risk R-04 |
| D-3 image click mouse-only, Zoom button is the keyboard control and focus-return target for both paths | T-05 (handler on `<img>`, no `tabIndex` on the image, `zoomTriggerRef` on the Zoom button); T-06 (focus-return test for both open paths); PC-8 | Deviates from ASM-01, already accepted |
| D-4 scroll-lock `padding-right` compensation | T-02 (effect with saved/restored `overflow` and `paddingRight`, `clientWidth > 0` guard); T-03 (arithmetic tests); manual M-04 | Layout shift itself is manual only |
| D-5 `prefers-reduced-motion` | T-02 (`matchMedia?.` check, immediate close); T-04 (media query `animation: none`); T-03 (reduced-motion tests) | Removable without affecting any FR/AC |
| D-6 dialog `max-width: 900px` | T-04 (`.zoom-dialog`); manual M-02 | Combined with PC-1 |

## 4. Files Expected to Change

| File | Change | Task |
|---|---|---|
| `ecommerce-store/client/src/components/ImageZoomModal.jsx` | New | T-02 |
| `ecommerce-store/client/src/components/ImageZoomModal.test.jsx` | New | T-03 |
| `ecommerce-store/client/src/styles/index.css` | Modified (append `.zoom-*` section after the wishlist section, which ends near line 459; no existing rule edited) | T-04 |
| `ecommerce-store/client/src/pages/ProductDetailsPage.jsx` | Modified | T-05 |
| `ecommerce-store/client/src/pages/ProductDetailsPage.test.jsx` | Modified (new `describe`, existing 3 tests untouched) | T-06 |

Workflow artifacts produced later (not source): `implementation-notes.md` (Stage 5), `code-review.md`, `verification-report.md`, `pr-summary.md`. They are git-ignored today (Section 11).

Explicitly not changed: everything under `ecommerce-store/server/`, `client/package.json`, lockfile, `vite.config.js`, `src/test/setup.js`, `src/test/utils.jsx`, `AdminProductsPage.jsx`, `README.md`, and any file under `.claude/` except the Stage 5 notes artifact.

## 5. Task List

Order and dependencies at a glance:

```
T-01 Baseline and guardrails
  -> T-02 ImageZoomModal.jsx
        -> T-03 ImageZoomModal.test.jsx
        -> T-04 index.css            (can be done in parallel with T-03; needs T-02 class names)
              -> T-05 ProductDetailsPage.jsx   (needs T-02 and T-04)
                    -> T-06 ProductDetailsPage.test.jsx
                          -> T-07 Full regression run and scope/diff self-review (needs T-03, T-04, T-06)
                                -> T-08 Implementation notes and manual-verification hand-off
                                      -> T-09 Commit hygiene (only if the user separately approves a commit)
```

Class names fixed by this plan (so T-02 and T-04 agree): `zoom-overlay`, `zoom-overlay is-closing`, `zoom-dialog`, `zoom-close-row`, `zoom-close`, `zoom-image`, `zoom-panel`, `zoom-trigger-img`, `zoom-btn`. Overlay test id: `zoom-overlay`.

---

### T-01 - Baseline and guardrails (no file changes)

- Depends on: Stage 5 authorization (explicit user approval of this plan and of starting Stage 5).
- Files: none.
- Steps:
  1. `git status --short` and `git branch --show-current`. Expect branch `implementation-plan` and only the three unrelated changes: ` D .claude/hooks/block-secrets.cjs`, ` M .claude/hooks/secret-protection.json`, ` M .claude/settings.json`. If anything else is modified, stop and report.
  2. In `ecommerce-store/client`: `npx vitest run`. Expect **9 test files, 49 tests passed**. If the baseline differs, stop and report before editing.
  3. Re-read the current `ProductDetailsPage.jsx` and `index.css` end-of-file position (the wishlist block ends near line 459) to confirm nothing moved.
- Requirements covered: none directly (preconditions for all; CLAUDE.md sections 6, 9, 11).
- Tests to write: none.
- Acceptance: baseline recorded verbatim in `implementation-notes.md`; unrelated changes recorded as not part of this work.

### T-02 - New component `ImageZoomModal.jsx`

- Depends on: T-01.
- File: `ecommerce-store/client/src/components/ImageZoomModal.jsx` (new; default export, one component per file, like `WishlistButton.jsx`).
- Contract: props `src`, `alt`, `label`, `onClose`. No product or API knowledge. No `export` other than the default (react-refresh).
- Behaviour to implement:
  - Markup: overlay `div.zoom-overlay` (`data-testid="zoom-overlay"`, plus `is-closing` while closing, `onClick` closes only when `event.target === event.currentTarget`) containing `div.zoom-dialog` (`role="dialog"`, `aria-modal="true"`, `aria-label={label}`) containing the sticky close row with `<button type="button" className="zoom-close" aria-label="Close zoomed image" title="Close zoomed image">` (glyph in an `aria-hidden` span, like `WishlistButton.jsx`), then `<img className="zoom-image" src alt>`. Exactly one `<img>` and one button. No thumbnails, arrows, toggle or pan controls (FR-006, FR-009).
  - `const ZOOM_TRANSITION_MS = 200;` declared at the top of the file, not exported, with a comment pointing at the `.zoom-*` keyframe durations in `index.css` (R-07).
  - `requestClose`: guarded by `closeRequestedRef` (PC-4). If reduced motion (`window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches`) call `onCloseRef.current()` at once, with no `closing` phase and no timer. Otherwise `setClosing(true)`.
  - Escape effect: depends on `closing`; attaches `document.addEventListener('keydown', onKey)` only when `!closing`; cleanup removes the same handler. `onKey` calls `requestClose` when `event.key === 'Escape'`.
  - Exit-timer effect: when `closing` is true, `setTimeout(() => onCloseRef.current(), ZOOM_TRANSITION_MS)`; cleanup clears it.
  - Scroll-lock effect with `[]` deps: save `document.body.style.overflow` and `paddingRight`; compute `scrollbarWidth = window.innerWidth - document.documentElement.clientWidth`; set `overflow = 'hidden'`; if `scrollbarWidth > 0 && clientWidth > 0`, set `paddingRight` to the previous **computed** padding-right plus `scrollbarWidth` px; cleanup restores the two saved inline values exactly (works under StrictMode double invocation).
  - Focus-in effect on mount: `closeButtonRef.current?.focus({ preventScroll: true })`.
  - Cross-reference comment to the admin modal (PC-9).
- Requirements covered: FR-001 (display half), FR-004, FR-005, FR-006, FR-009, FR-010, FR-012, FR-014, NFR-003, NFR-004 (JS half), NFR-005, NFR-002 (JS half); AC-004, AC-005, AC-006, AC-009, AC-010, AC-012, AC-013, AC-014, AC-015; EC-04, EC-05, EC-06; BR-004. Constraints: PC-1 (markup, no height cap), PC-4, PC-5, D-4, D-5.
- Tests: written in T-03.
- Acceptance: the file compiles in the Vitest run (T-03 renders it); no import of `api` or router hooks; no `dangerouslySetInnerHTML`; no `onError`; no new dependency; exactly the props above.

### T-03 - Component tests `ImageZoomModal.test.jsx`

- Depends on: T-02.
- File: `ecommerce-store/client/src/components/ImageZoomModal.test.jsx` (new; colocated like `WishlistButton.test.jsx`).
- Setup: render `ImageZoomModal` directly with `onClose = vi.fn()`, `src="mug.png"`, `alt="Blue Mug"`, `label="Enlarged image of Blue Mug"`. `afterEach`: `vi.restoreAllMocks()`, `vi.unstubAllGlobals()`, remove any `clientWidth` / `innerWidth` / `matchMedia` overrides, reset `document.body.style`. Begin with the small `matchMedia` visibility check from PC-6 item 6.
- Tests (each tagged with its requirements):
  1. Dialog has `role="dialog"`, `aria-modal="true"`, accessible name `Enlarged image of Blue Mug` (NFR-005, AC-014).
  2. After mount `document.activeElement` is the close button (AC-014).
  3. Renders exactly one `img` with the given `src`/`alt` and exactly one button (the close button); no extra buttons or controls (FR-006, FR-009, AC-006, AC-009).
  4. X click: `onClose` not called immediately, then called once after the exit delay (waitFor) (FR-004, FR-014, AC-004, AC-013, AC-015).
  5. Escape: same behaviour as 4 (FR-005, AC-005, EC-04).
  6. Backdrop click (`getByTestId('zoom-overlay')`) closes; click on the dialog and on the image does not (FR-010, AC-010, EC-05).
  7. Idempotency, normal mode: Escape then backdrop then X in quick succession, `onClose` called exactly once (PC-4).
  8. Idempotency, reduced motion: with `matchMedia` reporting reduced motion, two requests call `onClose` exactly once, and the first call is immediate (PC-4, D-5, NFR-004).
  9. Reduced motion: `onClose` is called immediately with no delay (D-5, OI-06).
  10. Escape listener lifecycle: capture the `keydown` handler added after mount; after close (and unmount), `removeEventListener('keydown', sameHandler)` was called; after unmount while open the handler is also removed and no `onClose` call occurs afterwards; no stale timer fires after unmount (NFR-003, BR-004, EC-06).
  11. Scroll lock: `body.style.overflow` is `hidden` while mounted and the **previous inline value** (set to a non-empty value in the test) is restored after unmount and after close (FR-012, AC-012, EC-06).
  12. Padding compensation: with `innerWidth` 1040 and mocked `clientWidth` 1025, `paddingRight` gains 15px while mounted and is restored on unmount; with `clientWidth` 0 (jsdom default) no padding is applied (D-4, NFR-002 arithmetic).
  13. Click on X does not leave `body` locked after unmount (covered by 11) and unmount mid-exit clears the timer (no `onClose` call after unmount).
- Requirements covered: NFR-003, NFR-004 (JS half), NFR-005, FR-004, FR-005, FR-006, FR-009, FR-010, FR-012, FR-014; EC-04, EC-05, EC-06; PC-4, PC-6.
- Acceptance: `npx vitest run src/components/ImageZoomModal.test.jsx` all pass; each test fails when the behaviour it covers is removed (spot-check by temporarily disabling one behaviour is optional and must not be committed); no leaked spies or body styles between tests (run the file twice in a row, or with `--sequence.shuffle`, and confirm identical results).

### T-04 - Styles `index.css`

- Depends on: T-02 (class names fixed in Section 5 preamble). Can run in parallel with T-03.
- File: `ecommerce-store/client/src/styles/index.css`. Append a `/* Image zoom */` block after the wishlist block. Do not edit any existing rule.
- Rules (per PC-1, PC-7, PC-9):
  - `.zoom-panel { position: relative; }`; `.zoom-trigger-img { cursor: zoom-in; }`.
  - `.zoom-btn { position: absolute; bottom: 12px; right: 12px; }` (offset at least 12 px).
  - `.zoom-overlay`, `.zoom-dialog`, `.zoom-image` exactly as in PC-1; `.zoom-close-row` zero-height sticky row; `.zoom-close` styled like `.wishlist-btn` (border `var(--border)`, `var(--shadow-sm)`, white background, `:focus-visible` lime outline, 40 px square); cross-reference comment to the admin modal.
  - Keyframes `zoom-fade-in` (opacity 0 to 1; dialog scale about 0.96 to 1) and `zoom-fade-out` (`to` only, per PC-9). 200 ms duration on `.zoom-overlay` and `.zoom-overlay.is-closing` (`animation-fill-mode: forwards` on the exit); comment "keep in sync with `ZOOM_TRANSITION_MS` in `ImageZoomModal.jsx`".
  - `@media (prefers-reduced-motion: reduce) { .zoom-overlay, .zoom-dialog { animation: none; } }`.
- Requirements covered: FR-002, FR-003, AC-002, AC-003, NFR-004 (CSS half), AC-015, NFR-002 (supporting), D-5, D-6, PC-1, PC-7, PC-9.
- Tests: none possible in the automated suite (`css: false`, jsdom has no layout). Verification is code review plus manual checks M-01..M-07 (Section 9). These must be reported as manual or Not Verified, never as passed by unit tests (architecture R-12).
- Acceptance: no existing selector changed (`git diff` for the file shows additions only); durations equal 200 ms in both animations and match the JS constant; `box-sizing: border-box` already applies globally (Verified at `index.css` line 14), so `width: 100%` plus padding does not overflow.

### T-05 - Page integration `ProductDetailsPage.jsx`

- Depends on: T-02, T-04.
- File: `ecommerce-store/client/src/pages/ProductDetailsPage.jsx`.
- Changes:
  1. Imports: add `useCallback`, `useRef` to the React import; `import ImageZoomModal from '../components/ImageZoomModal';`.
  2. Module-level, not exported: `PLACEHOLDER_IMAGE_URL = 'https://via.placeholder.com/500x500?text=Product'` (comment: mirrors the server default in `server/models/Product.js`; keep in sync), `hasImage(image)` (string and non-blank after `trim()`), `isPlaceholderImage(image)` (`new URL(image, window.location.origin).hostname === 'via.placeholder.com'` in `try/catch`; `false` on error).
  3. **Hooks above the early returns** (architecture 4.5, R-10): `const [zoomOpen, setZoomOpen] = useState(false);`, `const zoomTriggerRef = useRef(null);`, `const openZoom = useCallback(() => setZoomOpen(true), []);`, `const closeZoom = useCallback(() => { setZoomOpen(false); zoomTriggerRef.current?.focus({ preventScroll: true }); }, []);`. These go with the existing `useState` block (lines 16-25), before `load` and before the `if (loading)` return on line 64.
  4. `load()`: `setZoomOpen(false);` as the **first statement** (PC-2). The `useEffect([id])` body stays unchanged.
  5. After the early returns, plain derived values (no hook): `const zoomable = hasImage(product.image) && !isPlaceholderImage(product.image);` and `const displayImage = hasImage(product.image) ? product.image : PLACEHOLDER_IMAGE_URL;`.
  6. Image panel (line 75): keep the inline style; add `className="panel zoom-panel"`. The `<img>` renders `src={displayImage}`, keeps `alt={product.name}` and the existing `style={{ width: '100%' }}`; when `zoomable` it also gets `className="zoom-trigger-img"` and `onClick={openZoom}` (handler on the image only, PC-7; no `tabIndex`, D-3; short comment explaining that the Zoom button is the keyboard path). When `zoomable`, render `<button type="button" className="btn btn-sm zoom-btn" aria-haspopup="dialog" ref={zoomTriggerRef} onClick={openZoom}>Zoom</button>` inside the panel. When not `zoomable`, no handler, no cursor class, no button.
  7. After the main grid (or at the end of the root `div`), `{zoomable && zoomOpen && <ImageZoomModal src={product.image} alt={product.name} label={`Enlarged image of ${product.name}`} onClose={closeZoom} />}`.
- Not changed: product fetch, cart, wishlist, review, navigation behaviour. No new `api` call.
- Requirements covered: FR-001, FR-007, FR-008, FR-011, FR-013, NFR-001, NFR-005 (focus return); AC-001, AC-007, AC-008, AC-011, AC-016; EC-01, EC-02, EC-06, EC-08; BR-002, BR-003; PC-2, PC-5, PC-7; D-1, D-3.
- Tests: written in T-06.
- Acceptance: the three existing wishlist tests still pass unchanged (the Zoom button now renders for `mug.png`; none of their queries collides with "Zoom"); `grep` of the file shows no `onError`, no `tabIndex` on the image, no hook after an early return; diff limited to the changes above.

### T-06 - Page tests `ProductDetailsPage.test.jsx`

- Depends on: T-05.
- File: `ecommerce-store/client/src/pages/ProductDetailsPage.test.jsx`. Add a new `describe('ProductDetailsPage image zoom')` with its own `beforeEach(() => vi.resetAllMocks())` and an `afterEach` restoring any matchMedia stub. Existing `describe` and its 3 tests are not edited. Reuse `renderDetails` and `detailed()`; add a local variant for the `id` change and `LocationProbe` cases (PC-6 items 1 and 2) rather than altering shared helpers.
- Tests:
  1. Click the product image (`getByRole('img', { name: 'Blue Mug' })`) opens a dialog; `within(dialog)` the `img` has `src` `mug.png` (FR-001, AC-001, FR-008, AC-008).
  2. Click the Zoom button (`getByRole('button', { name: 'Zoom' })`) opens the dialog (FR-008, AC-008).
  3. X click closes the dialog (after `waitFor`); focus is on the Zoom button; verified for **both** open paths (FR-004, FR-014, AC-004, AC-013, AC-014, PC-8, D-3).
  4. Escape closes (FR-005, AC-005). Pressing Escape while closed does nothing (NFR-003, BR-004; behavioural, no spies).
  5. Placeholder image `https://via.placeholder.com/500x500?text=Product`: no Zoom button; image click opens nothing (FR-013, AC-016, EC-02). Also the variants `//VIA.placeholder.com/x` and `' https://via.placeholder.com/y'` (DR-08).
  6. Blank image `''` and whitespace `'   '`: `<img>` `src` is the placeholder URL, no Zoom button, no dialog on image click (FR-011, AC-011, EC-01, D-1).
  7. Only one `img` and no thumbnail, carousel or toggle controls inside the open dialog; the only button inside the dialog is the close button (FR-006, FR-009, AC-006, AC-009).
  8. State preservation: set the quantity select and type in the review textarea (user is logged in via `testUser`), open and close, assert the values, the product heading and the `LocationProbe` path are unchanged (FR-007, AC-007, BR-002).
  9. NFR-001: after the page has loaded and settled, record `api.get` and `api.post` call counts; open and close; counts are unchanged.
  10. `id` change while open: navigate through the in-tree `<Link>`; after loading finishes there is no dialog (EC-08, OI-07, PC-2).
  11. Reload while open (PC-2 / DR-02): make `api.post` resolve after a controlled delay, open the modal, submit the review, wait for the reload; no dialog remains once the product is shown again.
  12. Optional if cheap: while open, `document.body.style.overflow` is `hidden`, and is restored after close (FR-012, AC-012 at page level; the unit coverage is in T-03).
- Acceptance: the file passes alone and with the rest of the suite; tests query by role and accessible name; no document-listener spies in this file (PC-6 item 4); no changes to `src/test/utils.jsx`.

### T-07 - Full regression run and self-review

- Depends on: T-03, T-04, T-06.
- Steps:
  1. In `ecommerce-store/client`: `npx vitest run`. Expect all files to pass: 10 files (9 baseline plus `ImageZoomModal.test.jsx`), with the 49 baseline tests plus the new tests. The exact new-test total is **Not Found** until written; record the actual number reported.
  2. Optional production-build smoke check: `npm run build` in `ecommerce-store/client` (script presence to be confirmed from `package.json`; if it is absent or fails for reasons unrelated to this change, report that rather than fixing it). Do not commit build output.
  3. `git status --short` and `git diff --stat`: only the five files in Section 4 (two new, three modified) plus the three unrelated pre-existing changes. No `package.json` or lockfile change. No stray files (including scratch tests).
  4. Self-review against Section 2 and Section 3: hook order, handler on image only, `preventScroll`, reset in `load()`, refs for close guard, no `vh` cap, no `onError`, no `tabIndex`, comment cross-references present.
  5. `grep` the new files for secrets and for literal tokens (none expected).
- Requirements covered: regression safety for all; NFR-001.
- Acceptance: results are recorded exactly as observed (passed/failed counts, any warnings). A failure is reported, not worked around by editing unrelated tests.

### T-08 - Implementation notes and manual-verification hand-off

- Depends on: T-07.
- File: `.claude/sdlc-artifacts/EPMCDMETST-76333/implementation-notes.md` (new, Stage 5 artifact).
- Content: changed files, important decisions, deviations from this plan (or "none"), actual test commands and results, the architecture corrections from Section 1.2 (including the corrected 4.13 explanation), the list of checks that are manual-only (Section 9), and the unresolved items from Section 12. No secrets.
- Documentation decision: no change to `ecommerce-store/README.md` (no requirement asks for it; the README lists features, and the user may add a line later). This is a Planned decision, flagged here so the user can overrule it.
- Acceptance: notes distinguish executed from not-executed checks; manual checks are marked Not Verified until performed.

### T-09 - Commit hygiene (only after separate explicit user approval to commit)

- Depends on: T-08, and a separate explicit user instruction to commit (not implied by approving this plan or Stage 5).
- Steps: stage **only** the five source files by explicit path (and the artifacts only if the user resolves Section 12 item U-2); never `git add -A`, `git add .` or `git commit -a`; verify with `git diff --cached --name-only` that none of the three unrelated `.claude/hooks/*` or `.claude/settings.json` paths is staged; secret scan before any push (Section 11); commit trailer `Co-Authored-By: Claude Code <noreply@anthropic.com>`. No push or PR in this stage.
- Acceptance: new test files (`ImageZoomModal.test.jsx`) are in the commit, not left untracked (CLAUDE.md section 17 item 5).

## 6. Requirements Coverage Matrix

| Requirement | Task(s) | Automated test | Manual check |
|---|---|---|---|
| FR-001 / AC-001 | T-02, T-05 | T-06 #1 | M-01 |
| FR-002 / AC-002 | T-04 | none possible | M-02 |
| FR-003 / AC-003 | T-04 | none possible | M-03 |
| FR-004 / AC-004 | T-02 | T-03 #4, T-06 #3 | M-01 |
| FR-005 / AC-005 | T-02 | T-03 #5, T-06 #4 | M-01 |
| FR-006 / AC-006 | T-02 | T-03 #3, T-06 #7 | - |
| FR-007 / AC-007 | T-05 | T-06 #8, #10, #11 | - |
| FR-008 / AC-008 | T-05 | T-06 #1, #2 | M-01 |
| FR-009 / AC-009 | T-02 | T-03 #3, T-06 #7 | - |
| FR-010 / AC-010 | T-02 | T-03 #6 | M-01 |
| FR-011 / AC-011 | T-05 | T-06 #6 | - |
| FR-012 / AC-012 | T-02 | T-03 #11, T-06 #12 | M-04, M-08 |
| FR-013 / AC-016 | T-05 | T-06 #5 | - |
| FR-014 / AC-013 | T-02 | T-03 #4, #5, T-06 #3 | M-01 |
| NFR-001 | T-05 | T-06 #9 | - |
| NFR-002 | T-02, T-04 | T-03 #12 (arithmetic only) | M-04 |
| NFR-003 | T-02 | T-03 #10, T-06 #4 | - |
| NFR-004 / AC-015 | T-02, T-04 | T-03 #4, #9 (JS half) | M-05 (CSS half) |
| NFR-005 / AC-014 | T-02, T-05 | T-03 #1, #2, T-06 #3 | M-06 |
| BR-001..BR-004 | T-02, T-05 | as above | - |
| EC-01, EC-02 | T-05 | T-06 #5, #6 | - |
| EC-03 | Out of scope (D-2) | none | - |
| EC-04, EC-05 | T-02 | T-03 #5, #6 | - |
| EC-06 | T-02 | T-03 #10, #11 | - |
| EC-07 | Accepted risk R-01 | none | M-03 (visual note) |
| EC-08 | T-05 | T-06 #10, #11 | - |
| EC-09 | T-04 (X visible) | none | M-07 |

Every FR-001..014, NFR-001..005 and AC-001..016 appears in at least one task. Items that cannot be proven by the automated suite (AC-002, AC-003, NFR-002, CSS half of NFR-004) are carried to Section 9.

## 7. Test Commands and Baseline

Working directory for every command: `ecommerce-store/client`.

| Purpose | Command | Expected |
|---|---|---|
| Baseline before any change (Verified during this stage, read-only run) | `npx vitest run` | **9 test files, 49 tests passed.** Warnings seen in the baseline output (React Router future-flag warnings, a Node `localStorage` ExperimentalWarning) are pre-existing and not failures. |
| Component tests while developing | `npx vitest run src/components/ImageZoomModal.test.jsx` | All new tests pass |
| Page tests while developing | `npx vitest run src/pages/ProductDetailsPage.test.jsx` | 3 existing plus the new zoom tests pass |
| Flakiness / leak check | `npx vitest run src/components/ImageZoomModal.test.jsx --sequence.shuffle` (run twice) | Same results both runs |
| Final regression | `npx vitest run` | 10 test files; the 49 baseline tests plus the new tests all pass. Exact new total: Not Found until written. |
| Optional build smoke check | `npm run build` (script name to be confirmed from `package.json`) | Builds, or the unrelated failure is reported as is |

`npm test` is documented as `vitest run` (requirements.md repo evidence). Lint and format commands: **Not Found** (no ESLint/Prettier config or script; no CI directory), so style is checked by review only.

## 8. Risks and Rollback

### 8.1 Risks specific to implementation

| ID | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| IR-1 | Hooks added after the early returns break the page | Medium if overlooked / high | T-05 step 3 and T-07 self-review; existing wishlist tests render the page and would fail |
| IR-2 | Sticky X does not stay visible while the overlay scrolls (PC-1) | Medium / medium | Manual M-07; fallback documented in PC-1 |
| IR-3 | `vi.stubGlobal('matchMedia')` not visible as `window.matchMedia` | Low-medium / low | Check first in T-03; direct-assignment fallback |
| IR-4 | Leaked spies or body styles between tests | Medium / medium | `restoreAllMocks`, body reset, shuffle run (PC-6) |
| IR-5 | `id`-change test harness is more involved than expected | Medium / low | Test-local `<Link>`; no shared-helper change |
| IR-6 | Timer-based close makes tests slow or flaky | Low / low | 200 ms is far below the 1000 ms `waitFor` default; real timers per architecture |
| IR-7 | CSS 200 ms and JS 200 constants drift (R-07) | Low / low | Cross-reference comments; code review |
| IR-8 | Unrelated working-tree changes (OBS-1) interfere with commits | Medium / medium | Explicit-path staging, `git diff --cached --name-only` check |
| IR-9 | Existing wishlist tests break because a Zoom button now exists | Low / low | Their queries are `Add to Cart`, `Add to wishlist`, `Remove from wishlist` (Verified); T-07 reruns them |

Architecture risks R-01 (pixelation), R-03 (placeholder host availability; one probe at design review returned 200, point in time only), R-06 (iOS scroll lock), R-08 (no focus trap), R-09 (drag-release backdrop close), R-12 (manual-only checks) remain accepted and unchanged.

### 8.2 Rollback

- All changes are additive client-side and confined to the five files. Before commit: revert only these paths (`git restore -- <path>` for the three modified files; delete the two new files). Do **not** use `git restore .`, `git checkout .` or `git clean`, because the three unrelated `.claude` changes must be preserved.
- After commit: `git revert <commit>` (new commit, no history rewrite), subject to the user's approval. No data migration, server change, dependency or configuration to undo.
- Partial rollback of D-4 or D-5 is isolated: remove the padding-compensation lines or the reduced-motion `matchMedia` branch plus its media query without touching any FR/AC (their tests are listed separately in T-03 #8, #9, #12).

## 9. Manual Verification (cannot be proven by jsdom)

These run at Stage 7 against `npm run dev` (client dev server; the client needs the server API for real product data, or a product with a known image; **how the dev environment is started and whether a database is available were not verified in this stage**). Results must be recorded as Passed, Failed or Not Verified, never inferred from unit tests.

Viewports (named, per DR-01): 1440x900 (primary desktop), 1366x768 (common laptop, the case that failed under the old height-cap rule), 1024x768, 768x1024 (tablet), 375x667 (phone).

| ID | Covers | Steps and pass condition |
|---|---|---|
| M-01 | AC-001, AC-004, AC-005, AC-008, AC-010, AC-013 | At 1440x900 with a real image: click image and, separately, click Zoom; the modal opens. Close with X, Escape and backdrop click; each closes it. Click inside the dialog does not close it. |
| M-02 | AC-002, FR-002, D-6 | At 1440x900 and 1920x1080: dialog is horizontally and vertically centered, and its width never exceeds 900 px (inspect computed width). At 1366x768 with a short image it is centered; with a tall image it starts at the top and scrolls (no clipping above the top). |
| M-03 | AC-003, FR-003, EC-07 | At each viewport, compare the page image width and the modal image width (devtools). Expected from the CSS arithmetic: modal wider at every width (about 1.6x at 1440). Includes 1366x768, where the old rule failed. Note pixelation for 500 px seed images as an accepted risk, not a failure. |
| M-04 | NFR-002, FR-012, AC-012, D-4 | In a desktop browser with a classic (non-overlay) scrollbar and a page tall enough to scroll: note element x-positions (for example the header and the product title) before opening, with the modal open, and after closing; no horizontal jump in either transition. Try to scroll the page behind the modal (wheel, keyboard, touch emulation): the background does not move; the overlay scrolls when the image is taller than the viewport. After close, the page scrolls again. |
| M-05 | AC-015, NFR-004 (CSS half), DR-11 | Visually: fade/scale about 200 ms on open and close. Close during the enter animation: no visual pop. Enable OS or devtools "prefers-reduced-motion: reduce": no animation and an immediate close. Record the CSS durations from devtools. |
| M-06 | AC-014, PC-8, DR-05 | Keyboard only: Tab to Zoom, Enter opens, focus is on X; Escape closes; focus returns to the Zoom button (also after opening by mouse click on the image). With the page scrolled so the Zoom button is partly off-screen, closing does not make the page jump. Screen-reader announcement of the dialog name is Not Verified unless a screen reader is available. |
| M-07 | EC-09, DR-03, FR-014, IR-2 | 375x667 and a real phone or emulation: with a tall image, the X stays visible while scrolling the overlay and closes the modal; backdrop tap closes. Real-device behaviour is Not Verified if no device is available. |
| M-08 | R-06 | iOS Safari: try to scroll the background with the modal open. Known limitation; record the observation. Not Verified if no iOS device or simulator is available. |

Also visually confirm: the Zoom button is fully visible (not clipped) in both normal and hover states, including the hover translation (DR-07); the image shows `zoom-in` cursor; no Zoom button and no zoom cursor for a product using the placeholder URL or a blank image.

## 10. Verification Performed During Planning (read-only)

- Read `requirements.md`, `architecture.md`, `design-review.md`, `workflow-session.json`, `.claude/config/sdlc-config.json`.
- Read `ProductDetailsPage.jsx` (178 lines): nine `useState` calls at lines 16-25, `load()` at 27-37 (sets `loading` first), `useEffect([id])` at 39-42, `submitReview` awaiting `api.post` then calling `load()` at 50-62, early returns at 64-66, image panel at 74-77. Confirmed the plan's insertion points.
- Read `ProductDetailsPage.test.jsx` (3 wishlist tests, `renderDetails`, `detailed`, `vi.resetAllMocks()` in `beforeEach`), `src/test/utils.jsx` (`renderWithProviders` with `MemoryRouter` `initialEntries`; `makeProduct` with `image: 'mug.png'`), `src/test/setup.js` (`afterEach` cleanup and `localStorage.clear()` only).
- Read relevant `index.css` sections: global `img`, `.container`, `.btn` (uppercase, hover translate), `.btn-sm`, `.panel`, `.wishlist-btn*`, `@keyframes spin` as the only keyframes, the `@media (max-width: 640px)` block, and `box-sizing: border-box` at line 14; z-index values 50, 1. Existing wishlist block ends near line 459.
- Searched `data-testid` use (3 files, 10 occurrences) to justify the overlay test id.
- `git status --short`: exactly ` D .claude/hooks/block-secrets.cjs`, ` M .claude/hooks/secret-protection.json`, ` M .claude/settings.json`. Branch `implementation-plan`. Local branches `implementation-plan`, `main`; `origin` reachable (`git ls-remote --heads origin` returned `refs/heads/implementation-plan` at `7eacb7b` and `refs/heads/main` at `8c6c099`).
- `git check-ignore -v` confirms `.claude/sdlc-artifacts/` is ignored by `.gitignore` line 14 (this artifact included).
- Ran `npx vitest run` in `ecommerce-store/client`: **9 test files passed, 49 tests passed** (baseline only; not evidence for the new feature).
- No source file, artifact other than this one, or Git state was modified. Nothing was committed, pushed, or opened as a PR. Stage 5 was not started. The `block-secrets.cjs` hook was found deleted; whether `.claude/settings.json` still references it was checked by a name search over `.claude/**/*.json` (no match found), so a dangling hook reference was **not** observed. The reason for the deletion is unknown (Q-3).
- Not Verified: dev-server start-up and database availability for manual checks; any browser, layout or device behaviour; `vi.stubGlobal('matchMedia')` visibility; the `npm run build` script name.

## 11. Commit, Branch and Secret-Scan Notes

- **Commits need explicit user approval.** Approving this plan or Stage 5 is not approval to commit, push or open a PR (CLAUDE.md sections 8 and 11). No commit is planned or made in Stage 4.
- **Branch:** the working branch is `implementation-plan` (Verified). The session records the user's choice "A - reuse existing implementation-plan branch (single-branch policy)" and the user's stored preference is to use only `implementation-plan`. Note the discrepancy for the record: `.claude/config/sdlc-config.json` has `git.workingBranch = "implementation-plan/<RUN_ID>"` and CLAUDE.md section 15 describes `implementation-plan/<KEY>`; the user's explicit single-branch decision takes precedence here. Also note that `origin/implementation-plan` exists at `7eacb7b`, which is the current local HEAD, and a PR from this branch into `main` would contain the four earlier commits (`e39d261`, `266597d`, `fa11ae6`, `7eacb7b`) in addition to this work, as already recorded in `workflow-session.json`.
- **Unrelated changes:** ` D .claude/hooks/block-secrets.cjs`, ` M .claude/hooks/secret-protection.json`, ` M .claude/settings.json` are not part of this work. Never edit, restore, stage or commit them. Stage by explicit path only and verify with `git diff --cached --name-only`.
- **New test files must be committed with the branch** (not left untracked): `ImageZoomModal.test.jsx` is new and untracked until staged. Section 17 of CLAUDE.md, preflight item 5.
- **Secret scan:** the working-tree check passed at preflight (no tracked secret files by name), but the **history secret scan is still outstanding** (`workflow-session.json`: `historySecretScan: Not Verified`). It must be done before any push and a finding blocks the push.
- **Artifacts are git-ignored** (`.gitignore` line 14), which conflicts with CLAUDE.md section 7 ("Artifacts are committed and pushed with the implementation-plan branch"). Unresolved; see U-2.

## 12. Unresolved Items and Decisions Needing the User

| ID | Item | Type | Recommended | Unblocks / effect |
|---|---|---|---|---|
| U-1 (Q-3) | Are the deletion of `.claude/hooks/block-secrets.cjs` and edits to `.claude/hooks/secret-protection.json` and `.claude/settings.json` intentional? | Open question, still unanswered | User to answer. Plan assumes they are unrelated and will be left out of every stage and commit. | Not a blocker for Stage 5 (the plan never touches them). It must be settled before any commit or PR stage (CLAUDE.md sections 11 and 17). |
| U-2 | `.claude/sdlc-artifacts/` is git-ignored but CLAUDE.md section 7 says artifacts are committed with the branch | Unresolved decision | User chooses: (a) un-ignore the directory in `.gitignore` (a change to a tracked config that needs human review), (b) force-add specific artifacts, or (c) amend the policy. Planner makes no change. | Needed before the PR stage. Not a blocker for Stage 5. |
| U-3 | History secret scan not performed | Outstanding check | Run before any push; a finding blocks the push | Needed before the PR stage |
| U-4 | Documentation: this plan skips `ecommerce-store/README.md` (no requirement) | Planned decision | Keep as planned unless the user wants a feature line added | Overrule would add a small docs task |
| U-5 | Optional build smoke check (`npm run build`) in T-07 | Planned, confirm script name | Keep, report as is | Reports only |
| U-6 | Manual verification environment: how the dev server and a product with real image data will be provided at Stage 7 (database availability Not Verified) | Open question for Stage 7 | Decide before Stage 7; a seeded or mocked product is acceptable if the user prefers | Without it M-01..M-08 are reported Not Verified |

Blockers for Stage 5: **none**, provided the user explicitly approves this plan and the start of Stage 5. Items U-1 to U-3 are carried risks that must be resolved before commit or PR, not before implementation.

## 13. Accepted and Deferred Risks (unchanged)

R-01 (pixelation), R-03 (placeholder host availability), R-04 (load failure still offers Zoom, D-2), R-06 (iOS scroll lock), R-08 (no focus trap), R-09 (drag-release backdrop close), R-12 (manual-only checks), EC-07. No new accepted risk is introduced by this plan.

## 14. Approval Status

- Document status: **Approved (Stage 4 only)**
- Approval: Approved by the user on 2026-12-17. Open decisions U-1..U-6 remain open and were not answered with this approval.
- Approval evidence: the user's own message "APPROVE Stage 4", recorded by the main assistant. The earlier "APPROVE start Stage 4 Implementation Planning" approved starting only.
- This document does not approve Stage 5. Stage 5 (Implementation) has not been started and must not start until the user explicitly approves starting it.
- Commit authorization: not requested and not granted. Nothing has been committed or pushed. No pull request was created.
- `requirements.md`, `architecture.md`, `design-review.md`, `workflow-session.json` and all source code were not modified by this stage.
