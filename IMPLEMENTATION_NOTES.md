# Implementation and acceptance notes

The prototype uses a single Next.js Node application and PostgreSQL. It uses parameterized SQL migrations and the `pg` driver. Common schedule and capacity writes are serialized with a database advisory transaction lock. Each sensitive operation applies server-side identity and object ownership checks. Ledger writes append events and the database rejects updates and deletes to ledger rows.

The implementation keeps the two app OTP roles and administrator password role on separate cookies and sessions. The fixture runner provisions local demo values in ignored environment configuration. Passwords are hashed, challenge verifiers and session identifiers are digested, and OAuth registration and tokens use encrypted per-user storage. Demo authentication is activated explicitly and has no SMS provider.

## Prototype choices and limits

- Curated plans use five weekday lunch slots per week with optional dinner. Drafts begin on the next eligible Monday. Scratch drafts may choose their own dates and eligible dishes. The seed contains four price and duration options per active point and the weekday rotation uses fictional kitchens.
- Equal integer-paise allowances preserve the exact plan price. Upgrades enter the checkout quote. Existing subscribers can exchange equal-price dishes from the same kitchen, skip, restore or move a released reservation to an eligible weekday. Credits and refunds are simulated.
- A future pause releases editable meals, preserves committed meals, and extends the validity date by the approved duration, with a cumulative 14-day cap. Early resume validates each available reservation before committing. The reconciliation job updates pause and expiry state. It does not quietly allocate replacement reservations after a planned absence.
- Independent quotes use two sample dishes and an illustrative delivery fee. The customer can replace a scheduled meal before cutoff. The replacement removes one reservation from kitchen demand and keeps the intent outside consolidated delivery. Residual simulated value appears on the ledger. Applying residual value to later upgrade purchases is a remaining gap.
- The admin can configure areas, pickup points, contracts, capacity and plan prices and can investigate ledger, support and batch activity. Advanced agreement fields, backup allocation workflows, menu variant/add-on editing and detailed financial and forecast views remain partial. The current operations overview reports scheduled demand as the live forecast, rather than claiming a forecasting model.
- A shared reconciliation command and authenticated job endpoint are implemented. Hosted periodic execution depends on configuring a scheduler. All authorization and delivery commitments are prototype-only.
- The app renders restaurant/menu discovery and records provenance. Connected prices, full variant mapping and authenticated upstream behavior need provider verification. See [MCP verification](docs/mcp-verification.md).

## Acceptance review

Local verification on 21 December 2026 passed lint, TypeScript, the production build, 12 Vitest tests including a separate PostgreSQL database, and 3 Playwright browser tests. The Playwright run exercised the application rather than a static page. The tests did not make external commerce calls.

| Criteria | Evidence and remaining scope |
| --- | --- |
| A01–A04 | Browser checks cover the two-role chooser, all three successful sign-ins, invalid admin password, bad/expired OTP and pending restaurant denial. OTP attempt caps and resend cooldown are enforced. Exhaustive browser rate-limit testing is pending. |
| A05–A06 | PostgreSQL tests verify empty catalogue at an inactive node, copied draft ownership, persistence and source-template isolation. Browser exercises plan copy, editor and checkout. The scratch planner and waitlist have working controls but were not exhaustively exercised by browsers. |
| A07–A10 | Unit tests verify the exact two INR examples. PostgreSQL tests cover replacement exclusion and replay, quote drift, mock payment failure, capacity conflicts and duplicate checkout. |
| A11–A13 | Browser and PostgreSQL tests verify the synchronized skip, including a 100-reservation fixture, one released credit and 99 committed meals. Exact cutoff is covered at the rule level and the database suite sends a late edit concurrently with duplicate lock reconciliation. |
| A14–A15 | PostgreSQL tests cover locked meal preservation in preview, overlap rejection, unavailable-node resume preserving credits and successful early resume. Cancellation and expiry edge cases have partial coverage. |
| A16–A17 | PostgreSQL tests cover cross-kitchen rejection, capacity and paid snapshot preservation when publishing a new price. |
| A18–A20 | PostgreSQL tests cover grouping by kitchen/node scope, package limits, single collection under replay, failed-batch support and credit resolution. Automated backup reassignment and verified alternative delivery are outside the current prototype. |
| A21 | Blocked on authorized Swiggy access. The observed unauthenticated handshake returned HTTP 401. |
| A22–A23 | Browser tests exercise labelled fixture search/menu and rejection of a write tool. The gateway has explicit branches for provider authorization errors, throttling and timeouts. Upstream 429 and timeout behavior has not been exercised against Swiggy. |
| A24–A25 | Browser flows exercise mobile and laptop customer screens and desktop/mobile restaurant and admin navigation. Landing layouts were also inspected visually. A full keyboard accessibility and slow-network audit remains pending. |
| A26–A28 | Logs and the schema were inspected for redaction and credential storage. PostgreSQL tests verify failed-meal compensation replay and audit-backed core actions. Unit tests verify zero-collection math. The full PRD audit and every support edge case are not yet verified. |

