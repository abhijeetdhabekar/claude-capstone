# Requirements: EPMCDMETST-77367

**Status: APPROVED by the user on 2026-12-17 (Stage 1, Requirements Analysis), with all recommended defaults for OI-01..OI-14 accepted. See section 15.**
**Run ID:** EPMCDMETST-77367
**Prepared by:** requirements-analyst (Claude Code). Approved by the user in the orchestrator session; approval authorizes finalizing this artifact only (no commit/push).

Legend. **[Confirmed]** = stated in Jira. **[Verified]** = observed in the repository. **[Inferred]** = derived by the analyst, needs approval. **[Assumption]** = default adopted pending an answer to an Open Item (section 13).

---

## 1. Jira Reference and Source

| Item | Value |
|---|---|
| Issue | EPMCDMETST-77367 |
| Title | As a Shopper/Customer, I want to pay online during checkout, so that my order is confirmed immediately |
| Type / Status / Priority | Story / Open / Low |
| Labels | checkout, gap_G-01, payments |
| Source | Atlassian MCP `jira_get_issue` (retrieved this session, all fields, comments and remote links requested) |
| Comments / remote links / attachments | None found (comments `[]`, remote_links `[]`) |
| Linked issues | None found |
| Parent epic | EPMCDMETST-77366 "Enable online payments with provider confirmation (Card/UPI)" (Epic, Open, Low). The link exists only as text in the story description ("Parent Epic: EPMCDMETST-77366"); the Jira `Epic Link` field is empty. |
| Gap reference | G-01 (no real online payment processing) |
| Acceptance Criteria custom field | Empty (`customfield_12700` = null). Criteria are in the description text. |
| Not reviewed | Confluence/other documents (none referenced). Sibling stories of the epic were not retrieved (not requested). |

Note: EPMCDMETST-76332 (Product Image Zoom epic) is unrelated and was not used.

**Confirmed Jira acceptance criteria (verbatim, numbered by the analyst as J1-J4):**
- J1. Checkout supports selecting an online payment option and initiating a payment attempt
- J2. On success, customer is shown order confirmation and order details show payment as Paid
- J3. On failure/cancel, customer sees an actionable message and can retry or switch method
- J4. At no point does a failed/cancelled attempt result in an order displayed as Paid

Story text: "Implements the customer-facing ability to initiate an online payment from checkout for Card/UPI (G-01). Includes capturing payment attempt outcome (success/failure/cancelled) and proceeding accordingly."
Epic text: "Current checkout captures paymentMethod and the Order model supports isPaid/paidAt, but there is no real payment processing; orders are marked paid only via admin status updates. This epic delivers an end-to-end customer online payment journey including success/failure handling and automatic payment confirmation."
Jira-named files: `ecommerce-store/client/src/pages/CheckoutPage.jsx`, `ecommerce-store/server/models/Order.js`, `ecommerce-store/server/controllers/orderController.js`.

## 2. Business Objective and Scope

**Objective [Confirmed]:** A logged-in customer can pay online (Card/UPI) during checkout, and the order is confirmed and shown as Paid only when payment genuinely succeeds. Failed or cancelled payments never produce a Paid order, and the customer can retry or switch method.

**In scope (proposed, pending Open Items):**
- Online payment option(s) at checkout and initiation of a payment attempt.
- Recording the outcome of each payment attempt (success / failure / cancelled).
- Server-side trusted determination of "Paid".
- Customer-facing success, failure and cancel handling; retry and switch method.
- Order details / history reflecting true payment state.
- Failure-mode handling listed in section 7.

**Out of scope (proposed [Assumption]):** refunds and partial refunds; saved cards/wallets/subscriptions; payment of existing unpaid orders from order history (unless raised in OI-12); invoices/receipts and email/SMS notifications; multi-currency; admin payment dashboard or reconciliation reports; guest checkout; payment providers beyond the one chosen; changes to Jira.

## 3. Verified Repository Findings

Repository: MERN monorepo at `ecommerce-store/` (Express 4 + Mongoose 8 server, React 18 + Vite 5 client). Branch `implementation-plan-EPMCDMETST-77367`; only untracked item is this artifact directory.

| # | Finding | Evidence |
|---|---|---|
| F-01 | Checkout has a `<select>` with COD (default), Card, UPI. No payment UI, no provider call; "Place Order" posts `{orderItems, shippingAddress, paymentMethod}` to `POST /orders`, then calls `clearCart()` and navigates to `/orders/:id`. Cart is cleared immediately after order creation. | `client/src/pages/CheckoutPage.jsx` lines 23, 33-47, 99-106 |
| F-02 | Client computes shipping (free above 999 else 49), tax 5% and total for display only. | `CheckoutPage.jsx` 27-29 |
| F-03 | `Order.paymentMethod` enum `['COD','Card','UPI']`, default `COD`. `isPaid` Boolean default false; `paidAt` Date. `status` enum `['Processing','Shipped','Delivered','Cancelled']` default `Processing`. No payment-status, provider reference, attempt or pending-payment state. Prices are `Number` (rupees, 2 decimals). | `server/models/Order.js` 36-54 |
| F-04 | `createOrder` re-reads products from DB, recomputes prices (server ignores client price/total), validates stock (check, then non-atomic decrement after `Order.create`), computes shipping/tax/total server-side, and sets `paymentMethod: paymentMethod \|\| 'COD'`. It never sets `isPaid`. No idempotency key; repeated POSTs create duplicate orders and decrement stock each time. | `server/controllers/orderController.js` 8-66 |
| F-05 | The only path that sets `isPaid`/`paidAt` is admin `PUT /api/orders/:id/status` (`updateOrderStatus`). Setting `status = Delivered` sets `isDelivered`; body `isPaid` toggles `isPaid`/`paidAt`. Cancelling an order does not restore stock. | `orderController.js` 107-128; `server/routes/orderRoutes.js` 16 |
| F-06 | Admin UI sends `isPaid: true` automatically when status is changed to `Delivered`, regardless of payment method or actual payment. Admin list shows Paid as check/cross. | `client/src/pages/admin/AdminOrdersPage.jsx` 30-37, 64 |
| F-07 | Order details shows the payment method and a badge "Paid on <date>" / "Not Paid" driven solely by `isPaid`; shows `order.status` badge. No confirmation banner, no payment-failure view. Order history also shows Paid check/cross. | `client/src/pages/OrderDetailsPage.jsx` 45-51, 76; `OrderHistoryPage.jsx` 57 |
| F-08 | Routes: `POST /api/orders` and `GET /api/orders/my`, `GET /api/orders/:id` (owner or admin), `GET /api/orders` (admin), `PUT /api/orders/:id/status` (admin). Auth via `protect`/`admin` middleware. No payment routes. | `server/routes/orderRoutes.js` |
| F-09 | App middleware: `express.json({limit:'10kb'})` (parses body, so raw body for webhook signature verification is not available without change), CORS to `CLIENT_URL`, `express-rate-limit` 500 req / 15 min on `/api`, cookie-parser. Order routes mounted at `/api/orders`. | `server/app.js` 17-48 |
| F-10 | No payment SDK or provider dependency in server or client `package.json`. Server deps: express, mongoose, jsonwebtoken, bcryptjs, dotenv, etc. | `server/package.json`, `client/package.json` |
| F-11 | Existing test frameworks: server Jest + supertest + mongodb-memory-server (`npm test` = `jest --runInBand`), helpers `createUser/createProduct/authHeader` in `server/tests/helpers.js`; client Vitest + Testing Library (`npm test`). Existing tests cover wishlist, product delete, smoke, product details, header etc. **No order/checkout tests found.** | `server/tests/*`, `client/src/**/*.test.jsx` |
| F-12 | CI configuration: Not Found (no `.github` directory, no CI files tracked). |  |
| F-13 | `.env` files exist locally under client, server and repo root but are git-ignored (none tracked); **their contents were not read.** `.env.example`: Not Found in the app (none tracked). Currency is shown as INR (rupee symbol), default country "India". | `git ls-files`; `CheckoutPage.jsx` 14, 114 |
| F-14 | `README.md` documents `PUT /api/orders/:id/status` as "Update order status/payment" and "Admin Order Management ... update status/payment". Payment-provider documentation: Not Found. | `ecommerce-store/README.md` 17, 172 |
| F-15 | Cart is held in client `localStorage` (`cart_items`) via `CartContext`; `clearCart()` empties it. | `client/src/context/CartContext.jsx` |
| F-16 | Provider keys, webhook endpoint, payment attempt records, payment status: all Not Found. |  |

## 4. Functional Requirements

| ID | Requirement | Source |
|---|---|---|
| FR-001 | Checkout shall let an authenticated customer select an online payment option (Card and/or UPI, per OI-02) distinct from COD. | [Confirmed] J1 |
| FR-002 | Choosing an online option and submitting shall initiate a payment attempt for the order via the chosen provider, using an amount computed by the server. | [Confirmed] J1; amount rule [Inferred] |
| FR-003 | The server shall be the sole authority for the payable amount and currency, derived from DB product prices, stock-validated items, shipping and tax (reusing the existing `createOrder` calculation). Client-supplied amounts, prices or totals shall be ignored. | [Inferred] (extends F-04); supports J4 |
| FR-004 | The system shall record the outcome of each payment attempt as success, failure or cancelled (plus pending/abandoned/expired where applicable), with a provider reference, timestamps and the order it belongs to. No card number, CVV, UPI PIN or other sensitive payment data shall be stored. | [Confirmed] story text "capturing payment attempt outcome"; fields [Inferred] |
| FR-005 | An order shall be marked Paid (`isPaid = true`, `paidAt` set) only after the server has verified a successful outcome with the payment provider (server-to-server verification and/or signed callback, per OI-03). A browser redirect, query string or client request alone shall never mark an order Paid. | [Confirmed] J4; mechanism [Inferred] |
| FR-006 | On confirmed success the customer shall see an order confirmation and the order details page shall show payment as Paid; the cart shall be cleared. | [Confirmed] J2 |
| FR-007 | On failure or cancellation the customer shall see an actionable message (what happened, what to do) and shall be able to retry the online payment or switch to another method (including COD), without re-entering shipping details. | [Confirmed] J3 |
| FR-008 | A failed, cancelled, abandoned or expired attempt shall never cause an order to be displayed as Paid anywhere (order details, order history, admin list). The UI shall distinguish at least Paid, Payment pending, Payment failed/cancelled and Not paid (COD). | [Confirmed] J4; display states [Inferred] |
| FR-009 | Payment initiation and confirmation shall be idempotent: duplicate submissions (double click, retry, refresh, repeated callback/webhook) shall not create duplicate orders, duplicate successful payments, or repeat the Paid transition or stock decrement. | [Inferred] |
| FR-010 | If payment succeeds at the provider but the customer's browser never returns, the order shall still reach Paid through a server-side path independent of the browser (webhook and/or server polling), subject to OI-03. | [Inferred]; ties to epic text "automatic payment confirmation" |
| FR-011 | Stock shall not stay consumed by an order whose payment failed, was cancelled, or expired; stock shall be released on those terminal outcomes and consumed exactly once on success (policy per OI-05). | [Inferred]; builds on F-04, F-05 |
| FR-012 | The cart shall be cleared only once the order is in a state that no longer needs it (confirmed success; for pending orders see OI-05). The cart shall be retained on failure/cancel so retry or method switch is possible. | [Inferred]; changes F-01 behaviour |
| FR-013 | Only the order's owner (authenticated) shall be able to initiate or check payment for that order; admins retain existing read access. | [Inferred] (consistent with F-08) |
| FR-014 | The existing admin ability to set `isPaid` (and the UI auto-setting Paid on Delivered) shall not allow an online-paid-method order whose payment failed/is pending to be silently shown as Paid; the permitted admin behaviour shall be decided (OI-08). | [Inferred]; conflicts with J4 per F-05/F-06 |
| FR-015 | Cash on Delivery flow shall continue to work as today (order created immediately, `isPaid = false`). | [Inferred] (backward compatibility) |
| FR-016 | Order details shall show the payment method and true payment state (including a failed/cancelled message with a path to retry while the order is still payable). | [Confirmed] J2/J3; detail [Inferred] |
| FR-017 | Payment attempts per order shall be bounded and pending orders shall expire after a defined period (values per OI-10). | [Inferred] |

## 5. Non-Functional Requirements

Targets not provided in Jira are flagged "Unspecified"; no numbers have been invented.

| ID | Requirement | Target / Evidence |
|---|---|---|
| NFR-001 | Provider API keys, webhook secrets and any credentials are read only from environment variables (git-ignored `.env` or OS env). Only placeholders appear in tracked files (a `.env.example` is to be added). Secrets never appear in code, logs, artifacts, API responses or client bundles (a publishable/public key may be exposed to the client only if the provider requires it). | Verified by code review and secret scan before push (CLAUDE.md s16) |
| NFR-002 | PCI scope minimisation: the app server and client shall not receive, store, log or transmit raw card numbers, CVV or UPI PINs; card/UPI data entry occurs only in provider-hosted UI/fields. | Evidence: design review + code review |
| NFR-003 | Integrity: provider callbacks/webhooks shall be authenticated (signature verification with constant-time compare) and replay-safe; verification must work given `express.json` body parsing (F-09). | Evidence: automated tests with valid/invalid signatures |
| NFR-004 | Consistency: the Paid transition and stock change shall be atomic/conditional so concurrent confirmations cannot double-apply. | Evidence: concurrency test (cf. existing `wishlist.concurrency.test.js` pattern) |
| NFR-005 | Performance: payment initiation and confirmation latency, provider timeout and customer-facing wait time. | **Unspecified** (see OI-10) |
| NFR-006 | Availability/resilience: behaviour when the provider is unreachable (clear error, order not marked Paid, safe to retry). Availability SLA. | Behaviour [Inferred]; SLA **Unspecified** |
| NFR-007 | Observability: payment events (initiated, outcome, verification result, confirmation mismatch) logged with order id and provider reference, without sensitive data or secrets. | Log format/retention **Unspecified** |
| NFR-008 | Usability and accessibility: messages are plain-language and actionable; controls disabled while a request is in flight; keyboard-operable. | Accessibility standard **Unspecified** |
| NFR-009 | Testability: all payment logic testable without real provider network access (provider interface mockable); automated tests added in the existing Jest/supertest and Vitest suites. | Coverage threshold **Unspecified**; no order tests exist today (F-11) |
| NFR-010 | Backward compatibility: existing orders (without payment-attempt data), COD orders, admin order screens and `GET` order endpoints continue to work; schema changes are additive/defaulted. | Evidence: regression tests |
| NFR-011 | Abuse protection: payment endpoints are covered by the existing API rate limit (500/15 min); stricter per-endpoint limits. | Stricter limits **Unspecified** (OI-10) |
| NFR-012 | Amount precision: no floating-point drift when converting rupees to provider minor units; rounding rule defined. | Rule per OI-04 |

## 6. Business and Validation Rules

- BR-001. "Paid" is true only after trusted server-side confirmation from the provider (Confirmed principle from J4; mechanism per OI-03).
- BR-002. Payable amount = server-computed total (items from DB + shipping + tax); shipping is 0 if items total > 999 else 49; tax = 5% of items total, rounded to 2 decimals (existing logic, F-04). Currency per OI-04. [Verified rule, reused]
- BR-003. An order may have at most one successful payment; further success confirmations for the same order are ignored/flagged, never double-applied.
- BR-004. `paymentMethod` must be one of the allowed values (current enum COD, Card, UPI; per OI-06). Online methods are Card and UPI.
- BR-005. Payment can be initiated only for an order that is unpaid, not Cancelled, and not Delivered, and that belongs to the caller.
- BR-006. Payment attempts are not retried beyond the limit in OI-10; a pending order expires after the period in OI-10.
- BR-007. Orders with a COD method are never marked Paid by the online-payment flow.
- BR-008. Proposed payment-state vocabulary (separate from fulfilment `status`): Pending, Paid, Failed, Cancelled, Expired, (Not applicable for COD). [Assumption, OI-05]

## 7. Error Scenarios and Edge Cases

| ID | Scenario | Required behaviour |
|---|---|---|
| EC-01 | Payment fails (declined, insufficient funds, UPI rejected) | Attempt recorded Failed; order not Paid; actionable message; retry/switch available |
| EC-02 | Customer cancels / closes the provider window | Attempt recorded Cancelled (or Abandoned if undetectable); not Paid; retry/switch available |
| EC-03 | Abandoned / timeout (no outcome) | Order remains Pending then Expired after OI-10 period; never Paid; stock released |
| EC-04 | Duplicate submission (double click, refresh, back button) | One order and one active attempt (FR-009) |
| EC-05 | Payment succeeded at provider but browser never returned | Server-side confirmation (FR-010) marks Paid; customer later sees Paid in order history |
| EC-06 | Client claims success but provider says otherwise (tampered redirect/response) | Not Paid; mismatch logged |
| EC-07 | Amount tampering (client sends altered price/total/currency) | Ignored; server amount used; provider-confirmed amount must equal server amount, else not Paid and flagged |
| EC-08 | Replayed or out-of-order webhook/callback; success arrives after failure or after expiry | Idempotent; rules for late success on an expired/cancelled order per OI-05/OI-09 |
| EC-09 | Insufficient stock at initiation or by confirmation time | Stock error before payment is taken; policy for success-after-stock-loss per OI-05 |
| EC-10 | Provider unavailable / network error / invalid keys | Clear error, order not Paid, safe to retry, no secrets in message |
| EC-11 | Unauthenticated or non-owner calls payment endpoints | 401/403, as with existing order routes |
| EC-12 | Empty cart or cart changed between steps | Existing guard redirects to /cart; server revalidates items |
| EC-13 | Admin sets isPaid / Delivered on an unpaid or failed online order | Decided by OI-08 |
| EC-14 | Customer switches from online method to COD after failed attempt | Order method updated, no stale online attempt can later mark it Paid |
| EC-15 | Existing orders created before this change | Display unchanged (Paid/Not Paid from `isPaid`) |

## 8. Acceptance Criteria (Given / When / Then)

Items marked [Jira] map directly to J1-J4; items marked [Derived] are analyst proposals for approval.

- **AC-001 [Jira J1]** Given an authenticated customer with items in the cart on the checkout page, When the customer selects an online payment option (Card/UPI) and submits, Then a payment attempt is initiated for that order and the customer is taken to the provider's payment step.
- **AC-002 [Jira J1 / Derived amount]** Given an initiated payment attempt, When the amount is determined, Then it equals the server-computed order total in the agreed currency, regardless of any client-supplied value.
- **AC-003 [Jira J2]** Given a payment attempt that the provider reports as successful and the server has verified, When the customer returns to the store, Then the customer sees an order confirmation, the cart is empty, and the order details page shows the payment as Paid with the paid date.
- **AC-004 [Jira J2/J4 + Derived]** Given the browser indicates success but server-side verification has not confirmed success (or fails/mismatches), When the customer views the order, Then the order is not shown as Paid.
- **AC-005 [Jira J3]** Given a payment attempt that fails, When the outcome is received, Then the customer sees an actionable message and can retry the payment or choose another method without re-entering shipping details, and the cart is retained.
- **AC-006 [Jira J3]** Given the customer cancels the payment, When control returns to the store, Then the customer sees a cancellation message with options to retry or switch method (including COD).
- **AC-007 [Jira J4]** Given any failed, cancelled, abandoned or expired attempt, When the customer or an admin views the order in details, history, or the admin list, Then the order is never displayed as Paid.
- **AC-008 [Derived]** Given a payment is abandoned or times out, When the pending period (OI-10) elapses, Then the order is not Paid, is shown as expired/unpaid, and its stock is released.
- **AC-009 [Derived]** Given the customer double-clicks "Pay", refreshes, or the provider callback is delivered twice, When these requests are processed, Then exactly one order exists, at most one successful payment is recorded, and stock is decremented at most once.
- **AC-010 [Derived]** Given a request whose body contains altered prices, totals or currency, When the order/payment is created, Then the altered values are ignored and a confirmation whose amount differs from the server amount does not mark the order Paid.
- **AC-011 [Derived, conditional on OI-03]** Given the provider confirms success but the customer's browser never returns, When the server-side confirmation is received, Then the order becomes Paid and the customer sees it as Paid on next visit.
- **AC-012 [Derived]** Given the customer selects Cash on Delivery, When the order is placed, Then behaviour is unchanged (order created, not Paid, cart cleared).
- **AC-013 [Derived]** Given a failed or cancelled attempt, When the customer retries, Then the cart is still available, and stock is neither double-consumed nor left permanently consumed.
- **AC-014 [Derived]** Given the repository and logs, When inspected, Then no provider key, webhook secret or raw payment credential appears in tracked files, API responses, or logs, and only placeholders are in `.env.example`.
- **AC-015 [Derived]** Given a user who does not own the order, When they call payment initiation/verification for it, Then access is denied.
- **AC-016 [Derived, conditional on OI-08]** Given an online-method order whose payment failed or is pending, When an admin changes status (including Delivered), Then the order is not displayed as Paid unless the permitted admin override (as decided in OI-08) is explicitly used.
- **AC-017 [Derived]** Given orders created before this change, When viewed, Then they render as before.

## 9. Dependencies and Constraints

**Dependencies:** a payment provider and sandbox/test account (OI-01, not yet chosen); provider credentials supplied via environment (not available to the workflow); publicly reachable webhook URL or polling alternative (OI-03); MongoDB (existing); sibling stories of epic EPMCDMETST-77366 (not reviewed).

**Constraints:** use the existing stack (Express/Mongoose/React/Vite) and conventions; additive schema changes (NFR-010); `express.json` body parser currently applied globally (F-09); no CI exists (F-12) so verification relies on local test runs; secrets never committed; workflow ends with an open PR (agents never merge).

## 10. Assumptions (not confirmed; pending approval)

- A-01. Customers are authenticated; guest checkout is not required (existing routes use `protect`).
- A-02. Currency is INR (UI uses the rupee symbol).
- A-03. A single provider integration, hidden behind a provider interface so a mock/sandbox implementation can be used in tests.
- A-04. Card and UPI data entry occurs in provider-hosted UI.
- A-05. The existing `status` field (fulfilment) is kept; payment state is modelled separately and additively.
- A-06. COD remains an available method.
- A-07. Refunds, notifications and reconciliation reports are out of scope.

## 11. Risks

| ID | Risk | Mitigation |
|---|---|---|
| R-01 | Provider not chosen; architecture cannot be finalised | Resolve OI-01 or approve provider-agnostic design with mock provider |
| R-02 | Story AC lack a server-side confirmation criterion although epic requires "provider confirmation" | Resolve OI-03 |
| R-03 | Existing admin Delivered action auto-marks Paid (F-06), violating J4 | Resolve OI-08 |
| R-04 | Non-atomic stock check/decrement (F-04) plus retries and pending orders can oversell or leak stock | Atomic conditional updates; release rules (OI-05) |
| R-05 | Webhook signature verification needs raw body; global JSON parser (F-09) | Architect to scope raw-body route |
| R-06 | No order tests and no CI today (F-11, F-12) | Add tests; document that no CI gate exists |
| R-07 | Real provider cannot be exercised in this environment without credentials | Use mock/sandbox provider; report not-run checks honestly |
| R-08 | Jira data quality: description also says "Parent: EPIC-1" (unresolved reference) and Epic Link field is empty | Treat EPMCDMETST-77366 as parent per "Parent Epic" line; confirm in OI-13 |
| R-09 | Scope creep into refunds/reconciliation | Out-of-scope list in section 2 |

## 12. Requirements Traceability Matrix

| Jira criterion | Requirements | Acceptance criteria | Edge cases |
|---|---|---|---|
| J1 Select online option and initiate attempt | FR-001, FR-002, FR-003, FR-013, FR-015, FR-017, NFR-001, NFR-002, NFR-012, BR-002, BR-004, BR-005 | AC-001, AC-002, AC-010, AC-012, AC-014, AC-015 | EC-07, EC-10, EC-11, EC-12 |
| J2 Success: confirmation and Paid | FR-004, FR-005, FR-006, FR-009, FR-010, FR-012, FR-016, NFR-003, NFR-004, BR-001, BR-003 | AC-003, AC-004, AC-009, AC-011, AC-017 | EC-05, EC-06, EC-08, EC-15 |
| J3 Failure/cancel: message, retry or switch | FR-007, FR-011, FR-012, FR-016, FR-017 | AC-005, AC-006, AC-008, AC-013 | EC-01, EC-02, EC-03, EC-09, EC-14 |
| J4 Never Paid on failed/cancelled | FR-005, FR-008, FR-014, NFR-003, BR-001, BR-007 | AC-004, AC-007, AC-008, AC-016 | EC-01, EC-02, EC-03, EC-06, EC-07, EC-13 |
| Derived (non-Jira) | NFR-005 to NFR-011 | AC-009 to AC-017 | as listed |

## 13. Open Items / Clarification Questions

"Blocking" = must be answered before Stage 2 (Architecture) can be finalised. Each carries the analyst's recommended default.

**Resolution (2026-12-17):** the user chose "Accept all defaults" for OI-01..OI-14, so every "Recommended default" below is now the **confirmed resolution** (OI-01, OI-03, OI-05, OI-08 resolved). Caveat: OI-08 is marked "Needs product-owner confirmation"; the user accepted it, and no separate product-owner confirmation is recorded.

| ID | Question | Recommended default | Blocking? |
|---|---|---|---|
| OI-01 | Which payment provider/gateway? None is named in Jira. Candidates: Razorpay (INR, Card+UPI native), Stripe (cards; UPI availability depends on account/region), PayU/Cashfree, or an in-repo mock/sandbox provider. | Define a provider interface; implement a mock/sandbox provider now so the full flow and all ACs are demonstrable and testable without credentials; real provider (e.g. Razorpay test mode, given INR and UPI) is a drop-in follow-up once an account and keys exist. | **Blocking** (architecture shape and dependencies) |
| OI-02 | Card/UPI scope. The story says "an online payment option"; the epic says Card/UPI. Is UPI in scope here, and which UPI flows (collect/VPA, intent, QR)? | Both Card and UPI selectable; both handled through the provider-hosted payment step; no app-built UPI/VPA/QR flows; any one provider flow is acceptable for UPI. | Non-blocking |
| OI-03 | Provider confirmation. The epic title says "provider confirmation" and "automatic payment confirmation", but the story ACs mention no server-side callback. Is trusted server-to-server confirmation (signed callback/webhook and/or provider status fetch) in scope for this story or another? What is the source of truth for "Paid"? | In scope. Source of truth = server-verified provider status only. Minimum for this story: verify result server-side on return (signature/status fetch). Webhook (or poll) for the "client never returned" case included, because AC-004/J4 and EC-05 cannot be met safely otherwise; if a sibling story owns webhooks, state it and this story covers only on-return verification. | **Blocking** |
| OI-04 | Currency and amount handling: currency, minor units, rounding, who computes the amount. | INR only; server recomputes from DB (existing logic) and converts to paise as integer at the provider boundary only; reject mismatches. | Non-blocking |
| OI-05 | Order state model for pending payment: is the Order created before payment (as Pending) or only after confirmed success? Stock: reserve at creation or decrement on success? What happens if success arrives after expiry/stock loss? | Create Order first with a separate payment state (Pending) and `isPaid=false`; keep `status` as fulfilment state; reserve stock at creation (existing behaviour) and release on Failed/Cancelled/Expired; clear cart on confirmed success only; late success after expiry is recorded and flagged for manual handling, not auto-reinstated. | **Blocking** |
| OI-06 | Existing `paymentMethod` enum (COD, Card, UPI) and COD coexistence; should a new value be added? | Keep enum unchanged; Card/UPI = online; COD unchanged and remains selectable (also as the "switch method" fallback). | Non-blocking |
| OI-07 | PCI scope. | No raw card/UPI credentials touch the app; provider-hosted fields/redirect; store only provider reference ids, status, method type. | Non-blocking |
| OI-08 | Admin override. Admin API can set `isPaid` and the admin UI auto-sets Paid on Delivered, which can make a failed-payment online order Paid (conflicts with J4). | For online-method orders, admin cannot set Paid; Delivered no longer auto-sets Paid for online orders; COD behaviour unchanged (admin may mark Paid on delivery). Needs product-owner confirmation. | **Blocking** (affects API contract and J4 compliance) |
| OI-09 | Refunds/cancellations of paid orders (admin Cancel does not restore stock or refund). | Out of scope; documented as known limitation. | Non-blocking |
| OI-10 | Retry limit, pending-order expiry, provider timeout, rate limits, latency targets. None specified. | Max 5 payment attempts per order; Pending expires after 30 minutes; targets otherwise left unspecified and recorded as such. | Non-blocking |
| OI-11 | Test/sandbox environment: provider test credentials, webhook reachability from the dev environment, test data. | Provider test mode with keys via git-ignored `.env`; automated tests use the mock provider; real-provider checks reported as not run if no credentials. | Non-blocking |
| OI-12 | Should an unpaid/pending online order be payable later from Order History/Order Details ("Pay now"), or only from checkout? | Allow retry from Order Details while the order is Pending/Failed and not expired (needed for FR-007 after a page reload). | Non-blocking |
| OI-13 | Jira data hygiene: description also reads "Parent: EPIC-1"; Epic Link field empty. Confirm EPMCDMETST-77366 is the parent, and whether sibling stories already cover webhooks, refunds or admin changes. | Treat EPMCDMETST-77366 as parent; do not modify Jira. | Non-blocking |
| OI-14 | "Order confirmed immediately": is a dedicated confirmation page/banner required, or is the existing order details page with a success banner enough? | Reuse `OrderDetailsPage` with a success banner. | Non-blocking |

## 14. Validation Performed

- Re-retrieved EPMCDMETST-77367 and EPMCDMETST-77366 via Atlassian MCP; content matches the orchestrator's inputs (see report for the one observation about "Parent: EPIC-1").
- Read-only inspection of the files cited in section 3. No `.env`, `.mcp.json` or other secret files were read. No Jira content was created or modified. No code was changed.
- Not verified: provider behaviour (no provider chosen), CI (none present), behaviour of the running app (not executed), `errorMiddleware.js`/`authMiddleware.js` internals, sibling stories of the epic.

## 15. Approval Status

| Item | Value |
|---|---|
| Document status | APPROVED (Stage 1) |
| Human approval | **Received 2026-12-17** |
| Approval evidence | User's direct answers in the orchestrator session (AskUserQuestion): "APPROVE Stage 1"; open items "Accept all defaults"; context "Keep this session" |
| Blocking open items | OI-01, OI-03, OI-05, OI-08 - all resolved to the recommended defaults (section 13) |
| Next stage | Architecture Design (Stage 2) - context selection recorded; architect may be invoked. Stage 2 approval is separate. |
