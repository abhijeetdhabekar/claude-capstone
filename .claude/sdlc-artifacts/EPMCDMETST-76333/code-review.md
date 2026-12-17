# Code Review: Zoom product image in a centered max-width modal (Product Details)

- Run ID: EPMCDMETST-76333 (epic EPMCDMETST-76332)
- Stage: 6 - Code Review
- Status: **Awaiting Approval** (no approval recorded; this document does not approve Stage 6 or start Stage 7)
- Date: 2026-12-17
- Branch: `implementation-plan`
- Reviewer: `code-reviewer` agent (Claude Code), invoked by the main assistant
- Start evidence: the user's own message "APPROVE start Stage 6 Code Review", verified and relayed by the main assistant. It approves starting Stage 6 only, not this output.
- Review mode: read-only. No source, test, artifact (other than this file), Git state or configuration was changed. Nothing was staged, committed, pushed or opened as a PR.

Labels: **Confirmed** = observed in code or by an executed command. **Potential** = reasoned from code or spec, not demonstrated. **Not Verified** = could not be checked here.

## 1. Verdict

**Approve.** No blocker or major finding. Three minor and four note-level findings remain; none must be fixed before Stage 7 (they are optional hardening, see Section 6). The full suite passes (10 files, 84 tests) and the implementation matches the plan constraints and decisions (Section 5). Layout, sizing, animation and real-device behaviour are **Not Verified** by user decision (M-01..M-08 deferred) and are carried as accepted risks (Section 8), not as passed.

## 2. Scope and Method

Reviewed the actual code and the Git diff against the approved `requirements.md`, `architecture.md`, `design-review.md`, `impl-plan.md` (PC-1..PC-9 prevail, Q-1 Option A) and `implementation-notes.md`.

| File | State | Reviewed |
|---|---|---|
| `ecommerce-store/client/src/components/ImageZoomModal.jsx` | New, untracked | Full file (105 lines) |
| `ecommerce-store/client/src/components/ImageZoomModal.test.jsx` | New, untracked | Full file (250 lines) |
| `ecommerce-store/client/src/pages/ProductDetailsPage.jsx` | Modified | Full file (234 lines) and diff stat |
| `ecommerce-store/client/src/pages/ProductDetailsPage.test.jsx` | Modified | Full file (275 lines) |
| `ecommerce-store/client/src/styles/index.css` | Modified, append-only | Full diff (+122, 0 removed, lines 472-593) |

Excluded as user-confirmed intentional and unrelated: `.claude/hooks/block-secrets.cjs` (deleted), `.claude/hooks/secret-protection.json`, `.claude/settings.json`. Not touched.

Diff baseline: a baseline commit exists (`7eacb7b`), so the diff scope is established. `git diff --cached --name-only` is empty (nothing staged). `package.json`, `package-lock.json` and `ecommerce-store/server` have no diff.

## 3. Tests Actually Run by the Reviewer

Working directory `ecommerce-store/client`.

| Command | Result |
|---|---|
| `npx vitest run` | **10 test files passed, 84 tests passed, 0 failed** (duration 8.68 s). Matches the expected 10/84. Output contained only the pre-existing React Router future-flag warnings and the Node `localStorage` ExperimentalWarning. |
| `npx vitest run src/components/ImageZoomModal.test.jsx src/pages/ProductDetailsPage.test.jsx --sequence.shuffle` | 2 files passed, 38 tests passed (18 + 20). One shuffled run; no leakage between tests observed. |

Not run by the reviewer: `npm run build` (it writes `dist/`; the implementer reported success in `implementation-notes.md` section 5, which I did not re-verify), lint and format (none configured: Not Found), any browser, dev server or screen reader (deferred by user), dependency audit (no dependency change in the diff).

## 4. Findings

No blocker or major findings.

| ID | Severity | Status | Area | Evidence | Finding and recommendation |
|---|---|---|---|---|---|
| CR-01 | note | Potential | Correctness (CSS, cosmetic) | `index.css:504-506`, `index.css:519-521`, `index.css:568-571`, `index.css:581-584` | The exit keyframes use `to` only and `.is-closing` swaps `animation-name`. By the CSS Animations rule an omitted `from` keyframe uses the element's underlying computed value (opacity 1, scale 1), not the mid-animation value of the replaced enter animation. If the user closes within the first ~200 ms, the overlay may jump to full opacity and then fade out. This weakens the premise of DR-11 ("no pop"), although the keyframes literally satisfy the PC-9 text. Cosmetic, tiny time window, not demonstrated in a browser (overlaps deferred M-05). Recommendation: accept as is; no change required. If ever revisited, set the exit animation start from the current value in JS, or accept the pop. |
| CR-02 | minor | Confirmed | DRY / maintainability | `ProductDetailsPage.jsx:12` and `ProductDetailsPage.jsx:19` | The placeholder host is written twice in the page: once inside `PLACEHOLDER_IMAGE_URL` and once as the literal `'via.placeholder.com'` in `isPlaceholderImage`. They can drift apart (for example if the server default changes and only one is edited), which would silently make the Zoom control appear for the placeholder. Recommendation (optional): derive the host from the constant, for example `new URL(PLACEHOLDER_IMAGE_URL).hostname`, and keep the existing "mirrors server/models/Product.js" comment. The tests at `ProductDetailsPage.test.jsx:156-167` would still guard the behaviour. |
| CR-03 | minor | Confirmed | Test quality | `ImageZoomModal.test.jsx:163-184`, `ProductDetailsPage.test.jsx:134-145` | (a) The test titled "adds one Escape listener while open ..." asserts `keydownAdds.length > 0` (line 169), not exactly one, so the title overstates the check. The removal assertions (lines 174 and 183) are valid. (b) In the page test "Escape does nothing while closed", the second Escape (lines 142-144) asserts only that no dialog exists, which cannot fail even if a stray listener remained (there is nothing that would reopen the modal). The listener lifecycle is genuinely covered by the component test, so this is weak redundancy, not a coverage hole. Recommendation (optional): rename (a) to "adds an Escape listener ...", and either drop or strengthen (b). |
| CR-04 | note | Confirmed | Test coverage gaps (non-blocking) | `ProductDetailsPage.jsx:17-23`, `ImageZoomModal.jsx:7-8`, `main.jsx:11` | Branches with no automated test: the `catch` branch of `isPlaceholderImage` (a string that `new URL` cannot parse returns `false`, so it is treated as zoomable); `null`/`undefined` image (covered only by `typeof` reasoning, tests use `''` and `'   '`); reduced-motion close at page level (the component is tested, page integration is not); and `React.StrictMode` double-invoked effects (the app uses StrictMode in `main.jsx`; by reading, the scroll-lock and timer effects restore and re-apply correctly, but this is not tested). Recommendation (optional): add small cases if Stage 7 or a later iteration wants them. |
| CR-05 | note | Confirmed | Maintainability / contract | `ImageZoomModal.jsx:15-18`, `ImageZoomModal.jsx:25-33`, test `ImageZoomModal.test.jsx:137-149` | `closeRequestedRef` is set once and never reset. The modal is therefore single-use per mount: if a parent calls `onClose` but keeps the modal mounted (the reduced-motion test deliberately simulates this), the modal can no longer be closed by Escape, backdrop or X. The page always unmounts it (`ProductDetailsPage.jsx:224`), so there is no user-visible effect. Recommendation (optional): add one sentence to the comment at line 15-17 saying the component is single-use per mount and expects the parent to unmount it. |
| CR-06 | note | Confirmed | Privacy | `ProductDetailsPage.jsx:12`, `ProductDetailsPage.jsx:95`, `ProductDetailsPage.jsx:107` | For a product with a blank image the page now renders `<img src="https://via.placeholder.com/...">`, which makes the browser contact a third-party host (before, an empty `src` requested nothing). This is the accepted decision D-1 and equals what a stored product with the server default already does. Recommendation: none; recorded for completeness. |
| CR-07 | note | Confirmed | Code clarity | `ProductDetailsPage.jsx:105`, `ImageZoomModal.jsx:3-12` | Comments are accurate and explain the non-obvious choices (mouse-only image click, 200 ms sync with CSS, admin modal cross-reference). Positive observation; no action. |

## 5. Verification of Plan Constraints and Decisions

### 5.1 Design-review items (DR-01..DR-07) and plan constraints

| Item | Status | Evidence (file:line) |
|---|---|---|
| DR-01 / PC-1 sizing (Q-1 Option A) | Satisfied in code; rendering Not Verified (deferred M-02, M-03) | `.zoom-overlay` `index.css:493-503`: `position: fixed; inset: 0; display: flex; padding: 20px; overflow-y: auto; overscroll-behavior: contain; background rgba(10,10,10,0.6); z-index: 100`, and no `align-items`. `.zoom-dialog` `index.css:509-518`: `width: 100%; max-width: 900px; margin: auto`, panel look, no `max-height`, no `overflow`. `.zoom-image` `index.css:522-526`: `width: 100%; height: auto`. No `vh`/`dvh` value in the block (the word appears only in a comment). The header (`index.css:182-184`, z-index 50) sits below the overlay (100). |
| DR-02 / PC-2 reset in `load()` | Satisfied | `ProductDetailsPage.jsx:50-54` (`setZoomOpen(false)` is the first statement of `load()`; comment explains the review-submit case). `useEffect([id])` unchanged (lines 65-68). Tests: `ProductDetailsPage.test.jsx:240-252` (id change) and `254-274` (review reload). The implementer reports a mutation check that made both fail; not re-run by me. |
| DR-03 / PC-3 mobile clipping | Satisfied in code; behaviour Not Verified (deferred M-07) | No height caps; scrollable overlay; sticky close row `index.css:529-537`. |
| DR-04 / PC-4 ref guard and latest `onClose` | Satisfied | `ImageZoomModal.jsx:15-33` (`closeRequestedRef` checked and set synchronously, applies to both reduced-motion and animated paths; `onCloseRef` refreshed every render). Timer effect depends on `closing` only (lines 46-50). Tests: `ImageZoomModal.test.jsx:124-161` (both motion modes, latest `onClose`). |
| DR-05 / PC-5 `preventScroll` | Satisfied | `ProductDetailsPage.jsx:47`, `ImageZoomModal.jsx:75`. Not asserted by a test (jsdom has no scrolling); accepted. |
| DR-06 / PC-6 test constraints | Satisfied | (1) id change via in-tree `<Link>`: `ProductDetailsPage.test.jsx:77-91`, used at 240-252; `utils.jsx` unchanged. (2) `LocationProbe`: lines 71-74, used at 193-209. (3) `data-testid="zoom-overlay"`: `ImageZoomModal.jsx:85`. (4) spies only in the component file with `vi.restoreAllMocks()` in `afterEach` (`ImageZoomModal.test.jsx:38-48, 163-184`); no listener spies in the page file; handler identity captured, no absolute counts. (5) `clientWidth`/`innerWidth` mocks restored (lines 41-47, 228-241). (6) `matchMedia` stub visibility checked (lines 51-54) and `unstubAllGlobals` in `afterEach`. (7) `within(dialog)` scoping, e.g. `ProductDetailsPage.test.jsx:108-109, 186-190`. (8) real timers with `waitFor`. (9) scroll-lock release asserted after `waitFor` (`ImageZoomModal.test.jsx:217-226`). |
| DR-07 / PC-7 trigger placement | Satisfied | Handler on `<img>` only: `ProductDetailsPage.jsx:106-112` (panel div at line 104 has no handler). Button inside the panel with `ref` and `aria-haspopup`: lines 113-123. Offset 12 px: `index.css:482-486`. `zoom-panel` class added while the inline style object is untouched (line 104). Tests query the name `Zoom`. |
| DR-08 / PC-9 placeholder variants | Satisfied | `ProductDetailsPage.jsx:17-23` (exact host via `URL.hostname`, `try/catch`); variants tested at `ProductDetailsPage.test.jsx:156-167`. |
| DR-09 / PC-8 focus return for both paths | Satisfied | `ProductDetailsPage.test.jsx:121-132` (`it.each` over image click and Zoom button asserts focus on the Zoom button). |
| DR-10 cross-reference comments | Satisfied | `ImageZoomModal.jsx:10-12`, `ProductDetailsPage.jsx:11`, `index.css:487-492`. |
| DR-11 exit keyframes use `to` only | Satisfied literally (`index.css:568-571, 581-584`); effectiveness Potential, see CR-01 |
| DR-12 inline mount, no portal | Satisfied | Mount at `ProductDetailsPage.jsx:224-231`. The only `transform` rules in `index.css` are on buttons and cards (lines 76, 80, 86, 271, 418, 422) and the new animations; none on an ancestor of the mount point (`App.jsx:22-24` uses plain flex styles). No `createPortal` (grep: none). |

### 5.2 Architecture decisions

| Decision | Status | Evidence |
|---|---|---|
| D-1 blank image shows the placeholder URL | Satisfied | `ProductDetailsPage.jsx:11-14, 94-95, 107`; tests `ProductDetailsPage.test.jsx:169-180` assert the `src`, no Zoom, no dialog. |
| D-2 no image-load-failure handling | Satisfied (accepted risk R-04) | Grep of the four source and test files for `onError`: no match. |
| D-3 image click mouse-only; Zoom button is keyboard path and focus target | Satisfied | `ProductDetailsPage.jsx:105-122`; grep for `tabIndex`: no match. |
| D-4 scroll-lock padding compensation | Satisfied; visual shift Not Verified (deferred M-04) | `ImageZoomModal.jsx:53-71` (saves and restores exact inline values; guard `scrollbarWidth > 0 && clientWidth > 0`). Tests `ImageZoomModal.test.jsx:208-249`. |
| D-5 reduced motion | Satisfied in JS and CSS; CSS Not Verified | `ImageZoomModal.jsx:7-8, 28-31`; `index.css:586-593`. Tests `ImageZoomModal.test.jsx:137-149`. |
| D-6 dialog `max-width: 900px` | Satisfied in code; rendering Not Verified | `index.css:512`. |

### 5.3 Hook order and unmount cleanup

- Hook order: all hooks in `ProductDetailsPage` (`useParams`, `useNavigate`, contexts, nine `useState`, `useState`, `useRef`, two `useCallback`, `useEffect`) are declared at lines 26-68, before the first early return at line 90. No hook is conditional. `ImageZoomModal` has no early return.
- Cleanup on unmount (`ImageZoomModal.jsx`): Escape listener removed (lines 41-42), exit timer cleared (line 49), `body.style.overflow` and `paddingRight` restored (lines 67-70). Tests cover each: `ImageZoomModal.test.jsx:163-206, 208-241`.

## 6. Review Areas (from `.claude/config/sdlc-config.json`)

| Area | Status | Notes |
|---|---|---|
| Correctness | Passed for code and jsdom behaviour; layout and animation Not Verified | Open, close (X, Escape, backdrop), reset on id change and review reload, placeholder and blank handling, focus movement and return all match requirements and are tested. No defect found. CR-01 is a cosmetic Potential. Layout, centering, sizing, scrollbar shift and animation are unproven (deferred M-01..M-08). |
| Security | Passed | No `dangerouslySetInnerHTML`, no `onError`, no portal (grep). `src` and `alt` are bound as React props, so `alt` and the dialog label are escaped by React. A `javascript:` value in an `<img src>` is not executed by browsers; the value comes from server data (admin-controlled) and the URL scheme is not validated, which is pre-existing and server-side (out of scope). `new URL(image, window.location.origin)` is wrapped in `try/catch`. Placeholder host test is an exact `hostname` equality, so `via.placeholder.com.evil.com` and subdomains are not treated as the placeholder (only the exact host is, by DR-08). No secrets, tokens or credentials in the five files (grep). CR-06 notes the third-party request for blank images (accepted D-1). |
| Error handling | Passed | `isPlaceholderImage` fails safe; `typeof`/`trim` guard in `hasImage`; `focus` uses optional chaining; `matchMedia` optional-chained for jsdom and old browsers; double-close guarded. Runtime image load failure is out of scope by D-2 (accepted R-04). |
| Test coverage | Passed with minor gaps | 35 new tests (18 component, 17 page) assert real behaviour (roles, attributes, focus, `src`, body styles, API call counts, location text, `onClose` counts). No leaked spies, timers or body styles found: spies restored in `afterEach`, body style reset, `clientWidth` deleted, `innerWidth` restored, stubs unstubbed; shuffled run clean. Tests that assert a negative use a 300 ms real wait (slow but valid). See CR-03 and CR-04. AC-002, AC-003 and the CSS half of AC-015 cannot be tested in jsdom and are not claimed as passed. |
| Code clarity | Passed | Small focused component, comments explain the non-obvious decisions. CR-07. |
| DRY principle | Passed with one minor | Accepted, commented duplicates: placeholder URL mirrors the server default, overlay colour and z-index mirror the admin inline modal (DR-10). Unaccepted: host literal repeated within the page (CR-02). `ZOOM_TRANSITION_MS` and the four CSS `200ms` values are kept in sync by comments (verified equal at `ImageZoomModal.jsx:5` and `index.css:502, 505, 517, 520`). |
| Dependency safety | Not Applicable (no dependency change) | `package.json`, `package-lock.json` and server have no diff; no import added beyond React, `react-router-dom` and project files already used. No scanner was run, so the existing dependency posture is Not Verified by this review. |

## 7. Acceptance Criteria Traceability

"Automated" means a test I read and saw pass in the 84-test run. "Code" means verified by reading the code. "Not Verified" means it needs a browser and is deferred by the user.

| AC | Requirement | Code evidence | Test evidence | Status |
|---|---|---|---|---|
| AC-001 | Image click or Zoom opens a centered modal with `product.image` | `ProductDetailsPage.jsx:106-123, 224-231`; `ImageZoomModal.jsx:82-103` | `ProductDetailsPage.test.jsx:103-119` (dialog, `src` `mug.png`) | Behaviour passed (automated); centering Not Verified (see AC-002) |
| AC-002 | Content container centered with a max-width | `index.css:493-518` (`margin: auto`, `max-width: 900px`) | None possible in jsdom | Code matches; rendering **Not Verified** (deferred M-02) |
| AC-003 | Image enlarged versus the page view | `index.css:522-526`, `ProductDetailsPage.jsx:109` (page image is half the grid) | None possible in jsdom | Code matches (CSS arithmetic only); **Not Verified** (deferred M-03) |
| AC-004 | Visible close control closes and returns to the page | `ImageZoomModal.jsx:90-99` | `ImageZoomModal.test.jsx:80-88`; `ProductDetailsPage.test.jsx:121-132` | Passed (automated) |
| AC-005 | Escape closes on desktop | `ImageZoomModal.jsx:36-43` | `ImageZoomModal.test.jsx:90-98`; `ProductDetailsPage.test.jsx:134-145` | Passed (automated) |
| AC-006 | Single image, no thumbnails, arrows or gallery | `ImageZoomModal.jsx:101` (one `<img>`, one button) | `ImageZoomModal.test.jsx:69-78`; `ProductDetailsPage.test.jsx:182-191` | Passed (automated) |
| AC-007 | No navigation, no reset of product context, no extra API call | `ProductDetailsPage.jsx:42-48` (state only; no `navigate`, no `api` call on open or close) | `ProductDetailsPage.test.jsx:193-209` (location, quantity, textarea, heading), `211-227` (call counts) | Passed (automated) |
| AC-008 | Both image click and Zoom button open it | `ProductDetailsPage.jsx:111, 119` | `ProductDetailsPage.test.jsx:103-119` | Passed (automated) |
| AC-009 | No magnification, toggle, pan or scale | `ImageZoomModal.jsx:82-103` (no such controls) | `ImageZoomModal.test.jsx:69-78`; `ProductDetailsPage.test.jsx:182-191` | Passed (automated) |
| AC-010 | Backdrop click closes; click inside does not | `ImageZoomModal.jsx:78-80, 86` (`event.target === event.currentTarget`) | `ImageZoomModal.test.jsx:111-122`; `ProductDetailsPage.test.jsx:147-154` | Passed (automated) |
| AC-011 | Missing image shows placeholder, click does not open | `ProductDetailsPage.jsx:14, 94-95, 110-111` | `ProductDetailsPage.test.jsx:169-180` (`''`, `'   '`) | Passed (automated); `null`/`undefined` by code only (CR-04) |
| AC-012 | Background cannot scroll while open; restored after close or unmount | `ImageZoomModal.jsx:53-71` | `ImageZoomModal.test.jsx:208-249`; `ProductDetailsPage.test.jsx:229-238` | Style lock and restore passed (automated); actual scroll prevention and layout shift **Not Verified** (deferred M-04) |
| AC-013 | Visible X closes; Escape also closes | `ImageZoomModal.jsx:90-99, 36-43` | `ImageZoomModal.test.jsx:80-98` | Passed (automated) |
| AC-014 | `role="dialog"`, `aria-modal`, label; focus inside on open and back to trigger on close | `ImageZoomModal.jsx:74-76, 88`; `ProductDetailsPage.jsx:45-48` | `ImageZoomModal.test.jsx:56-67`; `ProductDetailsPage.test.jsx:121-132` (focus on the Zoom button for both open paths, per PC-8) | Passed (automated); screen-reader announcement **Not Verified** |
| AC-015 | About 200 ms open and close transition | `ImageZoomModal.jsx:5, 46-50`; `index.css:502, 505, 517, 520` | `ImageZoomModal.test.jsx:80-98` (close is delayed, then called once) | JS half passed (automated); CSS animation **Not Verified** (deferred M-05) |
| AC-016 | No Zoom control for the placeholder | `ProductDetailsPage.jsx:94, 113` | `ProductDetailsPage.test.jsx:156-167` (default URL, protocol-relative upper-case host, whitespace-prefixed) | Passed (automated) |

Totals: 10 criteria passed by automated tests (AC-004 to AC-011, AC-013, AC-016); 4 passed only for their jsdom-testable half, with the rest Not Verified (AC-001 centering, AC-012 real scrolling and layout shift, AC-014 screen reader, AC-015 CSS animation); 2 not testable in jsdom and Not Verified (AC-002, AC-003). No criterion was reported as passed on the strength of CSS reading alone.

## 8. Accepted and Deferred Risks (not re-opened, not reported as passed)

By user decision (implementation-notes.md section 7a and `acceptedDeferredRisks` in `workflow-session.json`), manual checks M-01..M-08 are **Not Verified** and stay so. This review does not require them and recommends no change whose only purpose is to satisfy them.

- Sticky X positioning is unproven in a real browser; the PC-1 `position: fixed` fallback is not implemented.
- Layout, centering, the 900 px max-width, the modal-to-page size ratio (about 1.6x at 1440 px by arithmetic only), scrollbar compensation and layout shift (AC-002, AC-003, NFR-002).
- The CSS half of the 200 ms transition, reduced-motion CSS, closing during the enter animation (see CR-01), Zoom button clipping and hover appearance (NFR-004).
- iOS Safari background scroll (R-06) and screen-reader announcements.
- Accepted earlier: pixelation of low-resolution images (R-01), placeholder host availability (R-03), load failure still offering Zoom (R-04 / D-2), no focus trap with `aria-modal="true"` so background controls remain tabbable (R-08, D-3), drag-release backdrop close (R-09), manual-only checks (R-12).

## 9. Changes Needed Before Stage 7

None required. Optional, at the user's discretion (all small, none affect behaviour): CR-02 (derive host from the constant), CR-03 (rename or strengthen two assertions), CR-05 (one-line comment), CR-04 (extra tests). If the user wants any of them, they need an explicit instruction and must be re-reviewed; otherwise Stage 7 can proceed on the current code.

## 10. Items Carried for the User (outside this review's scope)

- U-2: `.claude/sdlc-artifacts/` is git-ignored although CLAUDE.md section 7 says artifacts are committed; decide before the PR stage.
- U-3: history secret scan not performed; must precede any push.
- Commit hygiene (T-09): `ImageZoomModal.jsx` and `ImageZoomModal.test.jsx` are untracked and must be committed with the branch (CLAUDE.md section 17 item 5); stage by explicit path only and never the three unrelated `.claude` changes. No commit has been requested or made.

## 11. Approval Status

- Document status: **Awaiting Approval**
- Approval: none recorded. Stage 6 is not approved and Stage 7 (Verification) has not been started.
- This review did not edit any source, test or other artifact and did not stage, commit, push or create a PR.
