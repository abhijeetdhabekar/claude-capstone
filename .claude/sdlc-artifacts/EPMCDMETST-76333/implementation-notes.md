# Implementation Notes: Zoom product image in a centered max-width modal (Product Details)

- Run ID: EPMCDMETST-76333 (epic EPMCDMETST-76332)
- Stage: 5 - Implementation
- Status: **Approved (Stage 5 only)**. The user's own message "APPROVE Stage 5" (2026-12-17) was recorded by the main assistant. It does not start Stage 6.
- Date: 2026-12-17
- Branch: `implementation-plan` (verified with `git branch --show-current`)
- Implemented by: `implementation` agent (Claude Code), invoked by the main assistant
- Start evidence: the user's own message "APPROVE start Stage 5 Implementation", relayed by the main assistant. It approves starting Stage 5 only, not this output.
- Plan implemented: `impl-plan.md`, tasks T-01..T-08. T-09 (commit) was not performed.

Labels: **Executed** = run during this stage with the real result recorded. **Not Verified** = could not be checked here.

## 1. Changed files

| File | Change | Task |
|---|---|---|
| `ecommerce-store/client/src/components/ImageZoomModal.jsx` | New (untracked) | T-02 |
| `ecommerce-store/client/src/components/ImageZoomModal.test.jsx` | New (untracked) | T-03 |
| `ecommerce-store/client/src/styles/index.css` | Modified, append-only (+122 lines, 0 removed) | T-04 |
| `ecommerce-store/client/src/pages/ProductDetailsPage.jsx` | Modified (+59, -3) | T-05 |
| `ecommerce-store/client/src/pages/ProductDetailsPage.test.jsx` | Modified: imports extended, new `describe` appended, existing 3 tests untouched | T-06 |

Not touched: server, `package.json`, lockfile, `vite.config.js`, `src/test/setup.js`, `src/test/utils.jsx`, `AdminProductsPage.jsx`, README, requirements/architecture/design-review/impl-plan/workflow-session.

Pre-existing unrelated changes, left exactly as found, not staged, not restored: ` D .claude/hooks/block-secrets.cjs`, ` M .claude/hooks/secret-protection.json`, ` M .claude/settings.json` (the user confirmed these are intentional). Nothing is staged (`git diff --cached --name-only` is empty).

## 2. What was implemented

- `ImageZoomModal.jsx`: presentational modal with props `src`, `alt`, `label`, `onClose`. Overlay (`data-testid="zoom-overlay"`) with `role="dialog"`, `aria-modal="true"`, `aria-label` dialog, a sticky close row with one X button (`aria-label` "Close zoomed image"), and one `<img>`. Closes on X, Escape and backdrop click (only when the click target is the overlay itself). Default export only; no `onError`, no `tabIndex`, no portal, no `api` or router imports.
- `index.css`: `.zoom-*` block appended after the wishlist section.
- `ProductDetailsPage.jsx`: Zoom button and image click open the modal; blank image shows the placeholder URL; placeholder host and blank images are not zoomable.
- Tests: 18 new component tests and 17 new page tests (the page file now has 20 tests: 3 existing plus 17 new).

## 3. Key decisions (all from the plan)

- PC-1 sizing: overlay `position: fixed; inset: 0; display: flex; padding: 20px; overflow-y: auto; overscroll-behavior: contain`; no `align-items: center`; dialog `width: 100%; max-width: 900px; margin: auto` with no `max-height` and no `overflow`; image `width: 100%; height: auto`; no `vh`/`dvh` anywhere. The X is a zero-height `position: sticky; top: 8px` row as the first child of the dialog.
- PC-2: `setZoomOpen(false)` is the first statement of `load()`, not of the `useEffect([id])` body. Corrected claim (replaces architecture 4.13): the modal CAN be open when `load()` runs after a review submit, because `submitReview` awaits `api.post` while the page stays interactive. `load()` sets `loading=true`, the page returns `<Loader />`, the modal subtree unmounts, and without the reset `zoomOpen` would stay `true` and the modal would reappear after loading. Focus return is not possible in that case because the Zoom button DOM is recreated; this is accepted.
- PC-4: `closeRequestedRef` guards `requestClose` synchronously on both the animated path and the reduced-motion path. `onCloseRef` is refreshed in an effect on every render; the exit-timer effect depends on `closing` only. The page still passes a `useCallback([])` `closeZoom`.
- PC-5: `closeZoom` and the modal's focus-in both use `focus({ preventScroll: true })`.
- PC-7: click handler on the `<img>` only; Zoom button is `position: absolute; bottom: 12px; right: 12px` in a `position: relative` panel via the `zoom-panel` class (inline style object untouched).
- PC-9: exit keyframes specify `to` only (DR-11); comments cross-reference the admin modal and the server default placeholder (DR-10); inline mount, no portal (DR-12); placeholder variants covered by tests (DR-08).
- D-1: `PLACEHOLDER_IMAGE_URL` is a module-level constant mirroring `server/models/Product.js`. D-2: no `onError`. D-3: image click is mouse-only, the Zoom button is the keyboard control and the focus-return target for both open paths. D-4: scroll lock compensates padding using the previous computed padding plus the scrollbar width, only when `clientWidth > 0`. D-5: reduced motion closes immediately and CSS disables the animations.
- The modal receives `src={product.image}` (only rendered when `zoomable`, so it is always a real non-placeholder image); the page `<img>` uses `displayImage`.
- Tests: spies on `document.addEventListener` / `removeEventListener` only in `ImageZoomModal.test.jsx` (restored in `afterEach`); page tests are behavioural. `vi.stubGlobal('matchMedia', fn)` was confirmed visible as `window.matchMedia` (first test in the component file). The id-change and `LocationProbe` helpers live inside `ProductDetailsPage.test.jsx`; `src/test/utils.jsx` is unchanged.

## 4. Deviations from the plan

None of substance. Minor, for transparency:

- Extra tests beyond the plan list: component tests "ignores other keys", "uses the latest onClose without restarting the exit", "does not react to Escape after unmount", and a padding test with a pre-existing inline `padding-right`; page tests "closes on a backdrop click" and, per plan item 3, focus return parametrised over both open paths.
- A small `Harness` component inside `ImageZoomModal.test.jsx` unmounts the modal on close (like the page), to assert scroll-lock release and listener removal after close.
- T-06 item 11 (reload while open) uses a controlled `api.post` promise as planned.
- Sticky X (PC-1) is implemented as planned; the `position: fixed` fallback was not needed in code, but its behaviour in a real browser is Not Verified (M-07).

## 5. Tests actually executed (working directory `ecommerce-store/client`)

| Command | Exit / result |
|---|---|
| `npx vitest run` (T-01 baseline, before any edit) | 9 files passed, 49 tests passed (as the plan expected) |
| `npx vitest run src/components/ImageZoomModal.test.jsx` (first run) | 1 failed, 17 passed. The failing test, "ignores other keys", was a test bug (sent Enter while the close button had focus, which is a click). Fixed the test, not the component. |
| `npx vitest run src/components/ImageZoomModal.test.jsx` (after fix) | 18 passed |
| `npx vitest run src/components/ImageZoomModal.test.jsx --sequence.shuffle` (twice) | 18 passed both times |
| `npx vitest run src/pages/ProductDetailsPage.test.jsx` | 20 passed (3 existing plus 17 new) |
| Temporary mutation spot-check (not committed, file restored from a backup copy and the diff re-checked): removed `setZoomOpen(false)` from `load()` | 2 tests failed ("closes the modal when the product id changes", "does not reopen the modal after a review submit reloads the product"), so those tests detect the regression. Restored; the full suite was re-run afterwards. |
| `npx vitest run` (T-07 full regression) | **10 files passed, 84 tests passed, 0 failed** |
| `npm run build` (U-5: the script is `build` = `vite build`) | Succeeded (113 modules, CSS 8.08 kB, JS 526.71 kB). Warning: chunk larger than 500 kB, pre-existing in nature and unrelated. Output went to `client/dist`, which is git-ignored (`ecommerce-store/.gitignore` line 4). |

Final per-file counts: `ProductCard` 7, `WishlistButton` 7, `WishlistNotice` 4, `WishlistPage` 7, `WishlistContext` 11, `smoke` 2, `Header` 5, `App` 3, `ImageZoomModal` 18 (new), `ProductDetailsPage` 20 (3 existing plus 17 new). Total 84 (49 baseline plus 35 new).

Warnings in the output (React Router future-flag warnings, a Node `localStorage` ExperimentalWarning) are the same pre-existing ones seen in the baseline; they are not failures.

Not run: lint and format (none configured: Not Found), any browser or dev-server session.

## 6. Self-review checks (T-07 step 3-5)

- `git status --short`: only the five source files above plus the three unrelated pre-existing changes. No `package.json`, lockfile or server change. No stray scratch files.
- `git diff` of `index.css`: additions only (no removed lines). Animation durations are 200 ms in all four animation declarations and match `ZOOM_TRANSITION_MS = 200`.
- `grep` of the page and modal for `onError`, `tabIndex`, `dangerouslySetInnerHTML`, `createPortal`: no matches. Hooks (`useState`, `useRef`, `useCallback`) are declared before the early returns. Handler is on the `<img>` only.
- `grep` of the new files for token/secret/password/api-key literals: no matches. No secrets were read, printed or stored.
- Line endings: `ProductDetailsPage.jsx` is CRLF in the working copy (git `autocrlf` behaviour; index is LF); `git diff --stat` shows only the intended 59 insertions and 3 deletions, so no whole-file rewrite occurred.

## 7. Manual checks (Not Verified; none were run)

No dev server or browser was started, so M-01..M-08 are all **Not Verified**. Automated tests cannot prove layout, sizing, scrollbar compensation, animation or real-device behaviour (jsdom has no layout; `css: false`).

Hand-off steps for Stage 7 (run `npm run dev` in `ecommerce-store/client`, with a product that has a real image):

| ID | Check |
|---|---|
| M-01 | At 1440x900: open by image click and by Zoom; close with X, Escape and backdrop; a click inside the dialog does not close it. |
| M-02 | At 1440x900 and 1920x1080: dialog centered, width at most 900 px. At 1366x768: centered for a short image, top-aligned and scrollable for a tall image with nothing clipped above. |
| M-03 | At 1440, 1366, 1024, 768 and 375 widths: compare page image width and modal image width in devtools; modal wider at every width (about 1.6x at 1440 by CSS arithmetic, not yet measured). Pixelation of 500 px seed images is an accepted risk. |
| M-04 | Desktop with a classic scrollbar: no horizontal jump when opening and closing; background does not scroll while open; overlay scrolls for tall images; page scrolls again after close. |
| M-05 | About 200 ms fade/scale on open and close; closing during the enter animation does not pop; with reduced motion on, no animation and an immediate close. |
| M-06 | Keyboard: Tab to Zoom, Enter opens, focus on X, Escape closes, focus returns to the Zoom button (also after opening by image click); no page jump when the Zoom button is partly off-screen. Screen-reader announcement is Not Verified. |
| M-07 | At 375x667 or on a real phone: with a tall image the X stays visible while the overlay scrolls and closes the modal; backdrop tap closes. If the sticky X fails, use the PC-1 fallback (a plan deviation to report). |
| M-08 | iOS Safari background scroll with the modal open (known limitation R-06); Not Verified without a device. |

Also confirm visually: the Zoom button is fully visible in normal and hover states, the image shows the `zoom-in` cursor, and a placeholder or blank-image product shows no Zoom button and no zoom cursor.

## 7a. User decision: manual checks deferred (2026-12-17)

The user decided in their own message to skip manual checks M-01..M-08 for this iteration: no dev server setup, no real image data sourcing, no iOS or browser testing, and no implementation changes made solely to satisfy these checks.

- M-01..M-08 stay **Not Verified**. They are not passed and must not be reported as passed anywhere (code review, verification report, PR).
- The following known limitations are **accepted and deferred risks**, not resolved:
  - Sticky X positioning is unproven in a real browser. The PC-1 `position: fixed` fallback is documented in `impl-plan.md` but is not implemented and not tested.
  - Layout, centering, the 900 px max-width, the modal-to-page image size ratio (about 1.6x at 1440 by CSS arithmetic, not measured), scrollbar compensation and layout-shift behavior (AC-002, AC-003, NFR-002) are unproven.
  - The CSS half of the 200 ms transition and reduced-motion behavior (NFR-004) is unproven, as are closing during the enter animation and the visual state of the Zoom button.
  - iOS Safari background scroll (R-06) and screen-reader announcements are not tested.
  - Real-image pixelation (R-01), placeholder host availability (R-03), load failure still offering Zoom (R-04 / D-2) and no focus trap (R-08) remain accepted as before.
- U-6 is out of scope for this iteration.
- Evidence of this decision: the user's own message in the main conversation, 2026-12-17.

## 8. Unresolved items carried forward

- U-1 (Q-3): the user confirmed the three `.claude/hooks` and `settings.json` changes are intentional. They remain out of scope and must never be staged with this work.
- U-2: `.claude/sdlc-artifacts/` is git-ignored (`.gitignore` line 14) although CLAUDE.md section 7 says artifacts are committed with the branch. Unresolved; needs a user decision before the PR stage. This notes file is therefore also git-ignored.
- U-3: history secret scan not performed (`historySecretScan: Not Verified`). Must be done before any push; a finding blocks the push.
- U-5: the build script is `build` (`vite build`) and the smoke check passed (section 5). Resolved.
- U-6: out of scope for this iteration by user decision (see section 7a). M-01..M-08 stay Not Verified.
- New test files are untracked: `ImageZoomModal.jsx` and `ImageZoomModal.test.jsx` must be committed with the branch (CLAUDE.md section 17 item 5). That is T-09 and needs a separate explicit user approval to commit; stage by explicit path only and verify with `git diff --cached --name-only`.

## 9. Risks

- Layout, scrolling, sticky-X, animation and scrollbar-compensation behaviour is unproven until the manual checks run (architecture R-12).
- Accepted and unchanged: pixelation of small images (R-01), placeholder host availability (R-03), load failure still offers Zoom (R-04 / D-2), iOS scroll lock (R-06), no focus trap (R-08), drag-release backdrop close (R-09).
- The unrelated working-tree changes could be staged by mistake; use explicit paths only.

## 10. Approval status

- Status: **Approved (Stage 5 only)**, per the user's own message "APPROVE Stage 5". Stage 6 (Code Review) has not been started. Nothing was committed, staged, pushed or opened as a PR.
