# Architecture Handoff: EPMCDMETST-77367

**Handoff status: DRAFT - approval of Stage 1 is NOT yet verified.** The orchestrator received "APPROVE Stage 1, accept all defaults" and "Start fresh with a handoff" only as relayed text from another agent. An agent message is never human approval. The first action in the new session is to obtain the user's own confirmation (section 1). Do not invoke the architect before that.

Prepared by: sdlc-orchestrator (Claude Code), 2026-12-17. Contains no secrets. Never add any.

## 1. Instructions for the new session (do these first)

1. Start the orchestrator in the repo root on the branch below:
   `cd "C:\Users\AbhijeetDhabekar\Capstone projects\claude"`, `git switch implementation-plan-EPMCDMETST-77367`, then `codemie-claude --agent sdlc-orchestrator`.
2. Ask the user (in that session, in their own words) to confirm: (a) "APPROVE Stage 1" for `requirements.md`; (b) accept or change the recommended defaults for OI-01..OI-14 (section 8); (c) fresh context for architecture. Record their verbatim reply and the date in `workflow-session.json` as approval evidence, set Stage 1 to Approved and workflowState to `FRESH_CONTEXT_ESTABLISHED` then `ARCHITECTURE_READY`.
3. Update the open-item resolutions in `requirements.md` section 13/15 to the confirmed answers.
4. Only then invoke the `architect` agent with the paths in section 2 and this handoff. Stop at the Stage 2 approval gate afterwards.
5. Do not commit, push, open a PR or merge without separate explicit approval. Do not read `.env`, `.mcp.json` or other secret files.

## 2. Source of truth (read these; do not rely on this summary alone)

- Branch: `implementation-plan-EPMCDMETST-77367` (local only, based on `implementation-plan` at `5e87db6`).
- Requirements draft (full text, IDs): `.claude/sdlc-artifacts/EPMCDMETST-77367/requirements.md`
- Checkpoint: `.claude/sdlc-artifacts/EPMCDMETST-77367/workflow-session.json`
- Rules: `.claude/CLAUDE.md`; config: `.claude/config/sdlc-config.json`; agent: `.claude/agents/architect.md`.

## 3. Jira context

- Story: EPMCDMETST-77367 "As a Shopper/Customer, I want to pay online during checkout, so that my order is confirmed immediately" (Open, Low; labels checkout, gap_G-01, payments). No comments, links or attachments.
- Parent epic: EPMCDMETST-77366 "Enable online payments with provider confirmation (Card/UPI)", gap G-01. The link is only in the story description text; the Epic Link field is empty, and the description also says "Parent: EPIC-1" (unresolved). EPMCDMETST-76332 (image zoom) is unrelated.
- Jira acceptance criteria (the custom AC field is empty; these are in the description):
  - J1 Checkout supports selecting an online payment option and initiating a payment attempt.
  - J2 On success, customer sees order confirmation and order details show payment as Paid.
  - J3 On failure/cancel, customer sees an actionable message and can retry or switch method.
  - J4 At no point does a failed/cancelled attempt result in an order displayed as Paid.
- Jira-named files: `ecommerce-store/client/src/pages/CheckoutPage.jsx`, `ecommerce-store/server/models/Order.js`, `ecommerce-store/server/controllers/orderController.js`.

## 4. Business objective and scope

Objective: a logged-in customer pays online (Card/UPI) at checkout; the order is confirmed and shown as Paid only when payment genuinely succeeds; failed/cancelled payments never produce a Paid order, and the customer can retry or switch method.
In scope: online option at checkout; payment attempt initiation; recording attempt outcomes; server-side trusted determination of Paid; customer success/failure/cancel handling; order views reflecting true payment state.
Out of scope: refunds, saved cards/wallets, invoices/notifications, multi-currency, admin payment dashboards/reconciliation, guest checkout, additional providers, Jira changes.

## 5. Requirements summary (IDs match requirements.md)

Functional (17): FR-001 select online option; FR-002 initiate attempt with server amount; FR-003 server is sole amount/currency authority; FR-004 record attempt outcome and provider reference, no sensitive data; FR-005 Paid only after server-verified provider success; FR-006 success confirmation, cart cleared; FR-007 actionable failure/cancel message, retry or switch method without re-entering shipping; FR-008 never display Paid for failed/cancelled/abandoned/expired, distinct payment states; FR-009 idempotent initiation and confirmation; FR-010 server-side confirmation if browser never returns; FR-011 release stock on failure/cancel/expiry, consume once on success; FR-012 clear cart only on confirmed success, retain on failure; FR-013 owner-only initiate/check; FR-014 admin cannot make failed/pending online orders Paid; FR-015 COD unchanged; FR-016 order details show true payment state; FR-017 bounded attempts and pending expiry.

Non-functional (12): NFR-001 secrets via env only; NFR-002 PCI minimisation (provider-hosted fields); NFR-003 authenticated, replay-safe webhooks (raw body needed); NFR-004 atomic Paid/stock transitions; NFR-005 performance targets Unspecified; NFR-006 provider-unavailable behaviour; NFR-007 observability without sensitive data; NFR-008 usability/accessibility; NFR-009 testable via mockable provider; NFR-010 backward compatibility, additive schema; NFR-011 abuse protection; NFR-012 no float drift to minor units.

Business rules: BR-001 Paid only after server confirmation; BR-002 amount = server total (shipping 0 if items > 999 else 49; tax 5%); BR-003 at most one successful payment per order; BR-004 paymentMethod enum; BR-005 payable only if unpaid, not Cancelled/Delivered, caller owns it; BR-006 attempt limit/expiry; BR-007 COD never marked Paid by online flow; BR-008 payment-state vocabulary Pending/Paid/Failed/Cancelled/Expired/NA, separate from fulfilment `status`.

## 6. Acceptance criteria (17; full Given/When/Then in requirements.md section 8)

AC-001 initiate attempt (J1); AC-002 server amount (J1); AC-003 success shows confirmation, empty cart, Paid (J2); AC-004 unverified success not Paid (J2/J4); AC-005 failure message, retry/switch, cart retained (J3); AC-006 cancel message (J3); AC-007 never Paid after failed/cancelled/abandoned/expired in any view (J4); AC-008 abandonment expires and releases stock; AC-009 idempotency; AC-010 tampered amounts ignored; AC-011 server confirmation without browser return; AC-012 COD unchanged; AC-013 retry keeps cart, stock not double-consumed; AC-014 no secrets in repo/logs/responses; AC-015 non-owner denied; AC-016 admin status change does not show failed online order Paid; AC-017 old orders render as before.

Edge cases EC-01..EC-15 (failure, cancel, abandon, duplicate, client never returns, tampered redirect, amount tampering, replayed/out-of-order webhook, stock loss, provider outage, unauthorized, empty cart, admin override, switch to COD, legacy orders) are in requirements.md section 7.

## 7. Verified repository findings (read-only inspection; app not executed)

MERN monorepo `ecommerce-store/` (Express 4, Mongoose 8, React 18, Vite 5).
- F-01 Checkout: `<select>` COD (default)/Card/UPI; no payment UI or provider call; posts `{orderItems, shippingAddress, paymentMethod}` to `POST /orders`, then `clearCart()` and navigates to `/orders/:id` (CheckoutPage.jsx).
- F-02 Client computes shipping/tax/total for display only.
- F-03 `Order.js`: `paymentMethod` enum COD/Card/UPI; `isPaid`, `paidAt`; `status` enum Processing/Shipped/Delivered/Cancelled; no payment status, provider reference or attempt data; prices are Numbers (rupees).
- F-04 `createOrder` recomputes prices/totals from DB, checks stock then decrements non-atomically after `Order.create`, no idempotency, never sets `isPaid`.
- F-05 Only admin `PUT /api/orders/:id/status` sets `isPaid`/`paidAt`; admin Cancel does not restore stock.
- F-06 Admin UI auto-sends `isPaid:true` when status set to Delivered (AdminOrdersPage.jsx) - conflicts with J4 for online orders.
- F-07 OrderDetailsPage/OrderHistoryPage show Paid/Not Paid purely from `isPaid`; no confirmation banner.
- F-08 Routes: `POST /api/orders`, `GET /api/orders/my`, `GET /api/orders/:id` (owner/admin), `GET /api/orders` (admin), `PUT /api/orders/:id/status` (admin); no payment routes.
- F-09 `app.js`: `express.json({limit:'10kb'})` global (raw body unavailable for webhook signatures without change), CORS to CLIENT_URL, rate limit 500/15 min on `/api`, cookie-parser.
- F-10 No payment SDK in either package.json.
- F-11 Tests: server Jest + supertest + mongodb-memory-server (`server/tests/helpers.js`), client Vitest + Testing Library; no order/checkout tests exist.
- F-12 No CI configuration. F-13 `.env` files exist locally and are git-ignored; contents not read; no `.env.example`. Currency shown as INR. F-14 README documents the admin status/payment endpoint; no provider docs. F-15 Cart is client `localStorage` (`cart_items`). F-16 No provider keys, webhook endpoint, attempt records or payment status exist.

## 8. Open items and recommended defaults (acceptance relayed, UNVERIFIED)

Blocking: OI-01 provider = provider interface plus in-repo mock/sandbox provider now, real provider (e.g. Razorpay test mode) later; OI-03 server-side confirmation in scope, Paid only on server-verified provider status, webhook or poll for the client-never-returned case; OI-05 create Order first with separate payment state Pending, `isPaid=false`, reserve stock at creation, release on Failed/Cancelled/Expired, clear cart only on confirmed success, late success after expiry recorded and flagged for manual handling; OI-08 admin cannot set Paid on online-method orders, Delivered no longer auto-sets Paid for them, COD unchanged.
Non-blocking: OI-02 Card and UPI via provider-hosted step; OI-04 INR only, server recompute, integer paise at the provider boundary; OI-06 keep enum, COD stays; OI-07 no raw card/UPI data in the app; OI-09 refunds out of scope; OI-10 max 5 attempts per order, Pending expires after 30 minutes, other targets unspecified; OI-11 provider test mode keys in git-ignored `.env`, tests use the mock; OI-12 allow retry from Order Details while Pending/Failed and not expired; OI-13 treat 77366 as parent, no Jira changes; OI-14 reuse OrderDetailsPage with a success banner.

## 9. Assumptions and constraints

Assumptions: A-01 authenticated customers only; A-02 INR; A-03 single provider behind an interface; A-04 provider-hosted card/UPI entry; A-05 fulfilment `status` kept, payment state separate and additive; A-06 COD remains; A-07 refunds/notifications/reconciliation out of scope.
Constraints: existing stack and conventions; additive/defaulted schema changes; global JSON parser (F-09); no CI so verification is by local test runs; secrets never committed; workflow ends with an open PR and agents never merge.
Dependencies: payment provider and sandbox account (not chosen; no credentials available to the workflow); reachable webhook URL or polling alternative; MongoDB; sibling stories of epic 77366 (not reviewed).

## 10. Risks (requirements R-01..R-09) plus workflow risks

R-01 provider not chosen; R-02 story lacks a server-confirmation criterion although the epic requires it; R-03 admin Delivered auto-marks Paid; R-04 non-atomic stock handling with retries/pending orders; R-05 webhook needs raw body; R-06 no order tests, no CI; R-07 real provider cannot be exercised without credentials; R-08 Jira parent-link data quality; R-09 scope creep.
Workflow risks to carry forward:
- Branch/PR #2 stacking: this branch is based on `implementation-plan`, the head of open, unmerged PR #2 (zoom feature, run EPMCDMETST-76333). A PR from this branch into `main` would also carry PR #2's commits and local tooling commit `5e87db6` until #2 is merged.
- Local commit `5e87db6` on `implementation-plan` is unpushed; pushing that branch would add it to PR #2 (separate authorization needed).
- Branch name `implementation-plan-EPMCDMETST-77367` deviates from CLAUDE.md section 15 / `sdlc-config.json` `git.workingBranch` (hyphen, because the ref `implementation-plan` exists and Git cannot hold both).
- History secret scan is Not Verified and must run before any push.

## 11. Architecture questions the architect should answer

Provider interface and mock provider design; payment-attempt data model (new collection vs embedded) and payment-state vocabulary; order/payment state machine and expiry job; atomic stock reservation/release and idempotency keys; raw-body webhook route and signature verification; confirm-on-return versus webhook versus polling; API contract for initiate/verify/retry/switch method; client checkout and order-details changes; admin override changes (OI-08); test strategy with a mock provider; configuration and `.env.example` placeholders; migration/back-compat for existing orders.
