# Product Requirements Document — Swiggy Daily

**Version:** 1.0 · **Status:** Hackathon implementation specification · **Date:** 21 December 2026  
**Companion:** `README.md` (Codex execution instructions, stack, setup and demo)  
**Product:** Unofficial Swiggy Food for Thought 2.0 concept for scheduled meal subscriptions.  
**Audience:** Engineering, product, design, restaurant operations, administrators and hackathon evaluators.

> Implement the P0 features first as a cohesive, working application, not a static mockup. P1 features are desirable within the hackathon timeline; P2 are post-pilot. All monetary amounts, demand thresholds, meal schedules and operational figures in this specification are illustrative demo assumptions, editable by authorized administrators, not approved prices or genuine Swiggy metrics. All checkout, partner contracts, volume commitments and bulk fulfilment are simulated unless a separately approved staging integration explicitly supports them. No real orders or charges in the default prototype.

## 1. Vision, problem and business opportunity

### 1.1 Product vision

Become an everyday-meal planning service rather than merely another food-ordering interface. Combine mess-like affordability and predictability with the choice, transparency and flexibility of a food marketplace. Customers can choose a curated plan or design their own weekly schedule, receive meals at a recurring location, and alter future meals before kitchen preparation begins. Partner restaurants see forecast demand and final confirmed quantity; scheduled consolidated deliveries connect one approved kitchen to one approved pickup node per batch.

### 1.2 Target problems

| Stakeholder | Current problem | Proposed solution | Hypothesis to validate |
|---|---|---|---|
| College/PG students | Repetitive mess menu; limited choice; uncertain daily costs; inconvenient individual orders | Affordable curated subscriptions, copy/customize schedule, pickup at hostel/canteen/PG, skip/pause | Willingness to prepay; sufficient renewal value; accepted collection routine |
| Working professionals | Repeated lunch decisions, limited breaks, variable office attendance | Office-specific meal windows and pickup nodes, weekday plans, flexible attendance schedule | Reliability, willingness to pay and contribution independently from students |
| Local restaurants | Uncertain volume, fragmented demand, preparation pressure | Contracted rotation, defined menus/prices, visible forecast and confirmed quantities, automatic order lock | Incremental sales/margin, feasible capacity and lower avoidable waste |
| Delivery partners | Repeated separate trips and variable pickup/handover | Consolidated, safely sized kitchen-to-node drops and fair route-based payout | Lower cost per successful meal without reducing earnings per active hour |
| Swiggy | Repeated purchase friction; affordability; acquisition and retention | Recurring meal occasions, dense delivery windows, restaurant demand intelligence | Incremental contribution, not just migration of existing discounted orders |

The core advantage is the intersection of subscriptions, contracted rotating menus, controlled flexibility and dense scheduled fulfilment. Existing subscription and community meal businesses mean the category itself is not unique. Differentiate through integration with authorized Swiggy Food capabilities, transparent pricing, customer and partner workflow, quality and delivery economics; do not claim guaranteed savings, loyalty, profitability or a novel category without evidence.

### 1.3 Product principles

1. **Location determines availability.** Plans, meal windows, restaurant eligibility, capacity, pickup instructions and price are scoped to an activated node/zone. A future schedule is not an on-demand cart.
2. **Curated by default, customizable when wanted.** Standard plans provide a simple weekly rotation; one-click copy allows editing without starting over. Full custom scheduling is supported as a draft/quote, with honest constraints and charges.
3. **Preserve the bulk route.** Only approved contracted menu items can remain in scheduled partner batches. Independent restaurant orders use normal food-delivery economics; don't merge them into the bulk route by default.
4. **Commitments become firm at the published preparation cutoff.** Show exact time and date (IST), freeze quantities transactionally, and preserve restaurant reliability. A pause is not a cancellation of already locked food.
5. **Customer consent and transparency.** Clearly state price, meal count, location, timing, changes/fees and validity. Show renewal consent, easy cancellation, fair service-failure handling and no silent auto-charge.
6. **Practical pilot.** Implement realistic campus and office nodes, but analyze economics separately. Pilot the campus case first; office is an expansion demonstration.
7. **Honest integration.** Use genuine Swiggy MCP discovery in authorized conditions; label fixture/staging data; simulate unsupported subscription, partner and delivery operations.

## 2. Scope and priorities

### P0 — working hackathon MVP

- Responsive public entry, location selection, separate customer/restaurant OTP entry choices, separate `/admin` ID/password entry and protected role routing.
- Customer: node-scoped plan discovery, plan details/weekly rotating schedule, standard and custom templates, copy-template/edit-from-scratch wizard, price breakdown and simulated checkout, subscription dashboard, calendar, skip, pause/resume/cancel, credits and pickup/order history.
- MCP: real server-side integration adapter, discovered schema and verified authorized read-only search/menu flow if access exists; fixture adapter and honest degraded states when unavailable. Custom search and ordinary order quote.
- Restaurant: approved partner login, own zone/nodes and menus, forecast vs committed orders, dish quantities, cutoff/lock and workflow to dispatch, capacity view, exceptions.
- Admin: authenticated overview, zones/nodes, partner approvals and contract parameters, schedules/plans/versions, subscriptions, delivery batches and collection, incident/refund actions, audit trail and example economics.
- Simulated subscription fulfilment, pickup and replacement/failure paths; persistent PostgreSQL data, role isolation and core tests; original responsive design across all pages.

### P1 — polish and deeper operational coverage

- Optional natural-language assistant for meal suggestions, if time; manual planner fully works without LLM.
- Additional standard plan tiers, calendar export/reminders, password reset and partner staff invites, support threads, structured service alerts, comparisons of order-density economics, admin export, scheduled job automation.
- Staging-only single-restaurant checkout/tracking when explicitly authorized and safe; not a requirement to create a genuine paid order.
- Backup capacity workflow, demand activation threshold, controlled multiple-node batch splits, limited credits rollover, demo-ready integration trace panel.

### P2 / explicitly out of scope for production

Actual marketplace contracts, legally guaranteed volume purchases, Swiggy dispatch internals, real delivery payroll, institution contracts, food preparation/handling automation, live payment settlement and unattended ordering, production delegated authentication approval, regulatory certification, native iOS/Android app, and enterprise employer payroll integration. Model/prototype them where relevant; do not misrepresent them as integrations. No age-restricted products, no targeted diet or weight-loss planning, no automatic purchasing based on AI outputs.

## 3. Personas, roles and authorization

| Role | Authentication | Primary capabilities | Cannot do |
|---|---|---|---|
| Visitor | None | View concept, check demo location, select role, view public plan previews | Read personal schedules, alter records, access operations |
| Customer (`CUSTOMER`) | Phone + OTP using app auth adapter | Choose node, subscribe, customize, skip/pause/cancel own meals, view own credit/receipt/pickup history, connect own Swiggy account if authorized | Access other customers, restaurant dashboard, contracts or admin actions |
| Restaurant (`RESTAURANT`) | Phone + OTP plus approved membership associated with one restaurant (or explicitly assigned locations) | Own forecast, accepted partner menu, capacity, cutoff and preparation status; own issues/statements | Self-approve, edit other restaurants or customer accounts, change published prices/cutoffs unilaterally, access admin |
| Admin (`ADMIN`) | Separate ID + password only; provisioned by operator | Approve restaurant/nodes and contracts, publish plan/price versions, monitor capacity and drops, review incidents, grant authorized credits/refunds, audit | Access plaintext secrets, impersonate a user for real Swiggy orders, alter locked quantities invisibly |

Requirements:
- Public `/login` displays exactly two primary role choices: **Customer** and **Restaurant**. No admin choice on this public page. `/admin` itself displays the admin login when unauthenticated; successful login lands on admin dashboard; unauthorized customer/partner session sees access denied or separate admin login, never admin data.
- Implement `/login/customer` and `/login/restaurant` views with `+91` phone presentation, OTP send, verify, resend cooldown, invalid/expired-code feedback. Use fictional test identities and a visibly labeled configured demo-code flow; separate OTP adapter for any later real provider. Don't collect real credentials in fixtures or bypass any externally controlled Swiggy consent flow.
- Restaurant sign-in finds approved membership; if missing/pending, show onboarding request / pending-review state. Do not grant role from a client-selected tab, phone value or URL. Admin approves requests and assigns restaurant/zone access.
- Admin uses provisioned identifier (e.g. internal ID or username) and password hash; no phone/OTP requirement. Rate-limit and generic failed login messages; independent admin session scope; logout, session renewal and expiration. Optional MFA for any later live deployment. No hardcoded administrator password, client secrets, public signup, auth bypass, or admin API usable with customer cookies.
- Swiggy OAuth is a **separate consent integration**, not a substitute for app role authentication. Connect/disconnect own user authorization in Settings when available. Do not share one personal Swiggy token across accounts; no OAuth/OTP secrets in logs, browser state or seeded data.
- Enforce RBAC/ownership at every server handler and query, including object IDs. Audit actor, operation, affected object, before/after summary and UTC timestamp for sensitive changes; exclude secrets and unnecessary personal details.

## 4. Design system and responsive architecture

### 4.1 Visual direction

A clean, original orange-led Indian food-commerce visual language: appetizing food photography, confident readable headings, warm white surfaces, clear prices/meal counts, thoughtfully spaced layouts, subtle borders and simple orange calls to action. Consistency across public site, student screens, restaurant and admin is mandatory. Do **not** make an indistinguishable replica of the proprietary Swiggy site; do not reuse its logo, exact navigation, illustrations, code, images, typeface files or distinctive screen compositions without permission. Use an original “Daily” wordmark and a discreet “Swiggy Daily · hackathon concept” disclosure. Avoid cluttered multicolour dashboard grids, loud gradients, generic purple AI design, glassmorphism and decorative lorem ipsum. Use original or properly licensed real meal photos; provide alt text and stable fallback.

Suggested shared design tokens (chosen for this prototype, not Swiggy's official brand spec):

| Token | Value / rule |
|---|---|
| Primary action | Warm orange `#E85D20`; darker hover `#BF4514`; verify contrast for white label, use dark-on-orange or darker button if needed |
| Surface / background | `#FFFFFF` / `#FAF8F5` |
| Main text / secondary | `#202124` / `#5E6269` |
| Border | `#E7E4E0` |
| Status | green for confirmed/fulfilled, amber for requires attention, red for failure/cancelled, neutral for upcoming; never rely on hue alone |
| Typography | One accessible modern sans family (e.g. system/Inter if licensed); desktop 30–36px hero, 24–28px page H1, 16px body; mobile 22–28px H1, 14–16px body; tabular numerals for price/count |
| Spacing | 4/8px baseline: 8, 12, 16, 24, 32, 48; consistent page gutters |
| Corners / elevation | 12px cards, 8–10px forms/buttons; light shadow only for elevated sheet or sticky summary |
| Icons | Simple line icons; clear label with unfamiliar actions |
| Motion | Modest transitions; honour reduced-motion preference |

Create global CSS variables, tokenized Tailwind config or equivalent, a shared UI component library. Required components: logo/header, role cards, location picker, breadcrumb, plan/food cards, price breakdown, status badge, date navigation, schedule grid/list, editable meal drawer, quantity and slot controls, tabs/segmented toggles, tables with filters/pagination, KPI card, dialog/bottom sheet, toast, skeleton, inline error, empty state, timeline, confirmation dialog, form field, pickup code, responsive nav, chart with useful textual fallback. Actual actions must have loading/disabled and success/error feedback; no non-functional links. No arbitrary decorative labels or repeated headings.

### 4.2 Breakpoints and layouts

| Width | Customer | Restaurant/admin |
|---|---|---|
| 360–479px | Mobile-first: single column, scannable cards, compact location header, bottom navigation, sticky checkout or save CTA, day-by-day schedule with expandable meal cards, bottom sheets | Collapsible navigation, condensed KPI rows and table-to-card or scrollable table; preserve important actions, no full-width page overflow |
| 480–767px | Larger single/two-column sections as space permits, touch-friendly controls | Tablet/mobile fallback, stacked filters |
| 768–1023px | Two-column catalogue, horizontal week navigator, optional side summary | Tablet layout, collapsible sidebar |
| 1024–1279px | Desktop top nav; centered content max width ~1280; multi-column catalogue, weekly grid + summary | Compact left sidebar + content, desktop tables and visible filters |
| 1280–1440+px | Designed laptop/desktop experience, full weekly calendar, comfortable columns with sticky order summary; never just stretch mobile | Dedicated sidebar ~230–260px, topbar with date/location/role, KPI row, desktop table/grid, detail drawer; responsive chart/table |

Test 360, 390, 768, 1024, 1280 and 1440px; at least one portrait mobile and one desktop e2e walkthrough. Use 44px approximate touch targets where feasible, visible focus, keyboard/ARIA labels, adequate contrast, accessible modals, no hover-only functionality, semantic headings and sensible screen-reader order. Make currency, meal counts, cutoff and status clear without color. Sticky bottom action must not cover content.

## 5. Information architecture and route map

Canonical routes may use Next.js route groups; URLs below must be preserved semantically. Every protected route must verify server session/role. Build screens, not placeholders, for P0 routes.

| URL | Access | Screen / behavior |
|---|---|---|
| `/` | Public | Hero, concise value proposition, location entry, compare available plans, primary CTA, concept disclaimer |
| `/login`, `/login/customer`, `/login/restaurant` | Public | Two-role chooser and role-specific phone/OTP flow |
| `/location` | Customer/public browse | City/zone/node picker, eligibility, delivery windows and activation/waitlist status |
| `/home` | Customer | Location-aware overview, upcoming meal, relevant plans, manage subscription and customize entry |
| `/plans`, `/plans/[planId]` | Customer | Catalogue, filters, plan price/meal count, schedule, partner details, cutoff, pickup and terms |
| `/customize` | Customer | Choose copy template vs scratch, edit week and quote, independent order distinction |
| `/customize/[draftId]` | Customer | Persistent editable draft, review exact schedule and price, save/resume |
| `/checkout/[draftId]` | Customer | Simulated purchase, fees, timing, policy, confirmation and receipt |
| `/subscription`, `/subscription/[id]` | Customer | Active/paused/ended plan, credit balances, next meal, schedule, change/skip/pause/resume/cancel |
| `/orders`, `/orders/[id]` | Customer | Scheduled and individual order history/detail, status timeline, pickup identifier, issues |
| `/account` | Customer | Profile, saved nodes, Swiggy connection, notifications, receipts, support and logout |
| `/restaurant` | Restaurant | Desktop partner overview, pending/approved state, daily KPI and exceptions |
| `/restaurant/orders` | Restaurant | Forecast/confirmed dish-level counts and window-specific lock/status action |
| `/restaurant/menus` | Restaurant | Contracted catalogue, availability/portion, propose changes, menu rotation |
| `/restaurant/capacity` | Restaurant | Node/slot capacity, approved preparation lead time and upcoming forecast |
| `/restaurant/dispatch` | Restaurant | Batch packing/checklist, label/manifest, pickup/dispatched status |
| `/restaurant/issues` | Restaurant | Exceptions, unavailable dish/kitchen, escalation and resolution status |
| `/admin` | Admin or guest | Separate admin ID/password form or protected overview |
| `/admin/zones` | Admin | City/zone/node and availability, pickup point, service windows, permissions and threshold |
| `/admin/restaurants` | Admin | Approve/assign partner, contract prices, menu, cutoff, capacity, status, backup |
| `/admin/plans` | Admin | Create/version/publish location-specific templates, prices, slot rotation, capacity |
| `/admin/subscriptions` | Admin | Search/filter plans, credit liabilities and exceptions; audit controlled adjustments |
| `/admin/deliveries` | Admin | Route batch allocation, manifest, simulated dispatch, arrivals/collection, issues |
| `/admin/support` | Admin | Customer/restaurant cases, service failure and simulated refunds/restoration |
| `/admin/analytics` | Admin | Density, fulfillment, cancellations, partner and illustrative contribution metrics, segment filters |
| `/admin/audit` | Admin | Redacted event log, actor, target and event time |
| `/admin/integrations` | Admin | MCP connection status, real/fixture/staging provenance and redacted test-call metadata |

Public homepage on desktop: left copy and location selector, right appetizing original photo featuring everyday thali/lunch boxes; scroll into concise plan comparison, how it works and trust/policy info. Mobile: stack and make location CTA easy to reach. Avoid generic marketing fluff, fake testimonials/user counts and unrelated marketplace features.

## 6. Location-wise subscription and activation (LOC)

**LOC-01:** A `Zone` is a service area with city and optional coordinates/boundary. A `DeliveryNode` is a permitted common collection point (hostel gate, canteen, PG lobby, office reception), with type, operating hours, address, timezone, meal slots, status and capacity. Fictional demo nodes must be labeled as such. Don't request precise GPS automatically; user chooses location, optional explicit permission if necessary.

**LOC-02:** A plan has node eligibility, price version, available slots and date range. Location selector shows node type, service status, slot, pickup instructions, available plans and coverage. Only active nodes with eligible plans are purchasable. Unserved node can register interest (no charge); activated node requires admin approval, partner coverage, pickup permission and viable density threshold configured by admin.

**LOC-03:** User can change browsing node without moving an active subscription. Show confirmation and explain plan availability/pricing. Existing future meals remain on original node unless a transfer is explicitly approved before cutoff. If destination unsupported, offer pause, credit/exit policy or support, never silently discard credits.

**LOC-04:** Distinguish campus/PG student from office: same data model, separate segment filters, contracts, time slots, prices, calendars/attendance and reporting. Support selecting repeat weekday schedule (e.g. office days only), holidays and manual skip. Normal planned absence is not treated as inherent failure; post-cutoff emergencies/no-shows handled separately.

**LOC-05:** Slot capacity tracked by node, kitchen, date, time and menu item if necessary, not just total campus subscribers. Prevent overbooking during concurrent subscriptions. On declining demand, flag admin for plan/cost review and honor active commitments or approved substitute/refund, not abrupt termination.

## 7. Catalogue, plan design and pricing (PLAN)

### 7.1 Curated standard plans

Each versioned plan is a fixed-price package of a defined number of scheduled meals, rotating contracted restaurant assignment, covered pickup node/slots and included fees. Show full visible price, validity, number of meals, equivalent per meal (when useful), inclusions, fee exclusions, cutoff and approved partner list. Standard plan uses one scheduled kitchen for a given node/meal window when practicable; avoid creating a multi-kitchen pickup route merely because users choose different dishes. Standardized meal menus should be practical everyday food (dal, rice, roti, sabzi, thalis and other suitable options), not solely occasion-focused dishes. Show ingredient/dietary facts supplied by partners, not unsupported health claims.

Illustrative seed plans (admin may edit; not market-validated prices):

| Plan | Segment | Duration / entitlement | Demo total | Included service |
|---|---|---|---:|---|
| Value Pack | Student/PG | 1 week, 5 weekday lunches | ₹499 | Approved menu rotation and scheduled common pickup |
| Daily Saver | Student/PG | 4 weeks, 40 meals (20 weekdays lunch + dinner) | ₹3,999 | Curated everyday menu, group drop |
| Ghar Ka Khana | Student/PG | 4 weeks, 20 weekday lunches | ₹2,499 | Home-style curated meals, limited approved swaps |
| Shahi / Premium | Student/office | 4 weeks, 40 weekday meals | ₹7,999 | More varied partner menus and included swaps by tier |
| Office Lunch | Office | 4 weeks, 20 weekday lunches | ₹3,999 | Office pickup window, choose attendance days before scheduling |
| Protein-rich options | Office/general adult customer prototype | 4 weeks, 40 weekday meals | ₹9,999 | Optional ingredient-based choices (paneer, tofu, lentils; other options where appropriate); no personalized diet targets or unverified nutritional claims |

Seed 4–5 relevant plans per node, not every tier everywhere. Allow weekly/monthly filters. Use one configurable example of Monday–Wednesday from approved Restaurant A, Thursday–Saturday from B, Sunday from C for a seven-day template; assign only entitled scheduled days for each plan (e.g. weekdays only excludes Saturday/Sunday). Lunch/dinner plans may have different approved rotations. Store concrete dates and window IDs once purchased. Restaurant/plan names in fixtures must be fictional unless authorized MCP source is explicitly displayed, and a live listing does not establish partnership.

### 7.2 Plan detail and catalogue UI

- Node-aware title and plan cards: photo, name, short description, total price and duration, meal quantity, included drop/pickup and primary “View plan”. Filter by duration, meal type, supported preferences, flexible vs standard; use searchable applicable menus only.
- Plan detail: hero food image, transparent included per-meal count, week tabs, meal cards with day/slot, kitchen, menu and exact cutoff preview; “Subscribe as is” and “Customize this plan”. Show cancellation, pause, validity/fees, supplier substitution policy, estimated pickup timing and terms before checkout.
- Prices immutable once purchased for remaining contracted entitlement; new version applies on future purchases/renewals, not retroactive repricing. A plan draft quote expires/revalidates when availability, capacity or price changes.

### 7.3 Money semantics and credit ledger (FIN)

All calculations server-side with integer paise (INR); never floating-point or trust a client-supplied subtotal. Publish total price inclusive of the specified demo fees; show food, delivery, service fee, discounts and tax if applicable, with zero/explicit simulated values. Use an append-only ledger for purchase entitlement, reservation, release, consumption, restoration, expiry, approved adjustment and refund. A subscription payment is not profit; no freely withdrawable demo wallet and no promise of real monetary return. Use displayed monetary allowance for replacement quotes distinctly from count of meal credits.

**Recommended default:** allocate the paid base plan amount across scheduled entitlements using plan-specific published allocation. If equal allocation, divide base amount by meal count in paise and distribute remainder deterministically so allocated values sum exactly. Each meal has one credit, base allowance and reservation. A skipped meal before cutoff releases its reserved credit; a new eligible slot can reserve it within validity (or extension per policy). Locked meal consumes entitlement at agreed committed preparation/settlement point or moves to committed then consumed; choose state transition consistently, no double debit. Pickup updates fulfilment status but never consumes a second credit. Refund for a service failure restores one credit or simulates payment refund according to policy, not both for the same value.

**Partner in-plan swap:** if option is included, extra cost = ₹0. If a permitted higher tier or add-on, show incremental amount. If partner option costs less, publish rule (credit allowance or price reduction in unpurchased draft); no opaque overcharge. Use effective quote for actual paid delta. For MVP after activation, store unused permitted value as internal non-cash plan credit usable against eligible later charges only with transparent expiry; no cash withdrawal or general-purpose wallet. Before purchase reprice draft and show total.

**Independent ordinary Swiggy alternative:** user selects a different non-contracted restaurant and sees food price + ordinary delivery/service/tax − eligible allocated allowance. `extraCharge = max(0, allInQuote - eligibleAllowance)`; unused eligible value `max(0, eligibleAllowance - allInQuote)` becomes displayed plan credit in simulated ledger if policy allows (otherwise show no transfer before commit). Example: allocated ₹300; alternative ₹350 + ₹20 delivery and no other demo fees → ₹70 extra; if alternative ₹250 + ₹20 → ₹30 eligible residual under default policy. This is an illustrative financial design in our system, **not an existing Swiggy payment feature**. Live Swiggy checkout cannot automatically accept local subscription credits; do not send fictitious payment adjustments or promise an actual offset without approved commercial integration. In staging or mock demo, simulate the offset in local records visibly. For an authorized independent real quote, show full provider price separately, not pretend the provider accepts the allowance. Use actual pricing and availability on confirmation, not estimated quotes as guaranteed.

**Guarantee model default:** forecast is nonbinding; after cutoff, valid locked orders are the production commitment and should be honored for compliant preparation even if customer no-shows (simulated settlement). If actual quantity drops from 100 to 75 before cutoff, guarantee only 75, not 100. Any minimum purchase guarantee beyond locked orders requires explicit admin-configured cap, partner agreement and financial approval; disabled in MVP. This resolves the previously open financial interpretation as a proposed decision; show “Forecast (not guaranteed)” separately from “Locked/confirmed”.

## 8. Customize tab and weekly planner (CUSTOM)

This is a primary navigation tab on customer mobile and desktop, not a hidden modal. Implement as a multi-step workspace with autosaved local draft on server after meaningful edits. Preserve the original template; copying creates independent draft with `sourceTemplateId` and version. Provide clear back, undo/reset per edit and save actions. Customer can create a custom weekly timeline and repeat it over the purchased duration, with exceptions by concrete date.

### 8.1 Entry and required interaction

1. **Choose starting point:** “Copy a plan” (shows node-specific eligible published templates, price, meal count, meals/calendar preview) or “Build from scratch” (choose duration, location, permitted meal slots/days). Optional default to current subscription for editing future eligible meals. Existing locked meals display read-only with cutoff.
2. **Set schedule:** week navigator, repeat days selector, breakfast/lunch/dinner where offered, available pickup window and customer-selected attendance days. Desktop weekly grid (day columns, slot rows) with sticky quote sidebar. Mobile week strip plus vertical cards; accessible touch controls and bottom sheet. Each meal card shows status, photo, dish, kitchen, pickup time, cutoff and charge difference. Prevent adding unavailable slots or exceeding entitlement/capacity.
3. **Edit meal:** tap a scheduled tile → sheet/drawer with two modes: “Included partner menu” (eligible kitchen/meal, variants/add-ons allowed by contract, included vs upgrade price) and “Other restaurant” (MCP-backed discovery/search or marked fixture, restaurant/menu, available options, normal delivery quote and estimated independent timing). Show `Replace`, `Skip this meal`, `Restore template`, `Cancel edit` where allowed. Do not conflate a replacement with ordering an extra meal. Allow selecting one of the published offer times; a custom independent timing is only a preference/reminder unless supported by provider, never guaranteed future order.
4. **Custom restaurant discovery:** search food/restaurant, filter supported offerings and availability; call authorized MCP using location/selected node context where supported. Retrieve menu lazily on restaurant selection, match variant/add-on schema from actual tools. Show server source, item price and relevant availability; show “Not a Daily partner” to distinguish normal orders. Non-contracted choice becomes independent on-demand intent; don't put into restaurant's Daily bulk manifest.
5. **Quote review:** show base price, number of included meals, every swap and charge, standard route vs independent orders, fees, available plan credit, projected total and quote timestamp/expiry. In draft, show future independent selections as estimates with required confirmation at meal time; no automatic checkouts. Revalidate server quote on save/checkout. If price/availability changes, present diff and ask customer to re-confirm. Make it clear if a base meal is replaced and reserved entitlement moved, versus an additional order with no entitlement offset.
6. **Save template / use plan:** persist personal schedule; copy does not modify published template; include week recurrence and date exceptions. If purchased, apply only editable future slots; atomically update reservation and old kitchen quantity with audit. If new, send draft to checkout. Payment/price changes simulated; all costs visible before confirmation.

### 8.2 Customization invariants and edge cases

- A meal may be changed before its published lock deadline only. Reject subsequent mutations with 409 conflict and refreshed current data even if stale UI thought it editable. A customer may still place an unrelated individual order after lock, but receives no automatic entitlement restoration for committed base meal.
- If independent alternative reserved, mark original `REPLACED` and remove it from unlocked batch demand only once validated/confirmed by customer. Keep alternative as `CUSTOM_INTENT` until ordering time; explicit confirmation required then. On failure, allow eligible original restoration only if still before cutoff and capacity exists, or restore eligible local credit according to failure policy, never fabricate completed order.
- Do not clear an occupied external cart when changing restaurants without separate explicit informed confirmation. Standard recurring plan is not a Swiggy cart and never mixes kitchens inside one external cart.
- Handle cheaper swaps, premium variants, unavailable ingredient, menu changes, unsubscribed/disabled partner, concurrent edit vs cutoff, overlapping subscriptions, duplicate checkout, unsupported node and customer leaving location. Display alternative/refund path, not empty confirmation.
- Limited menu combinations per partner/slot to retain batch efficiency. Full flexibility routes outside partner allocations through separate independently priced ordinary order intent. Restaurant capacity and approved menu restrict quantity.
- Optional natural-language assistant (P1): propose a week from eligible catalogue using food/cuisine, budget, availability and variety. User sees exact options and confirms. Deterministic backend calculates actual price and validates availability. No unsupported allergy assurances, dietary targets, medical or body-related goals, autonomous purchasing or sensitive data sent unnecessarily.

## 9. Subscription lifecycle, pause, skip, cancellation (SUB)

### 9.1 Purchase and subscription management

Customer reviews checkout showing node, meal count, exact date range/window, schedule, total and policy. Payment mode displays “Simulated payment · no charge.” Confirm request has idempotency key, validated active node/plan version, capacity, quote expiry, schedule and ownership. Create subscription, reserve concrete meal entitlements, ledger purchase and demo receipt in one transaction. If mock payment fails, no active subscription/credits or firm restaurant demand. Do not accept real UPI/card details. Show purchase success only after committed transaction. Show upcoming meal with date, cutoff and pickup details, next actions, balance, validity, past meals and renewal settings. Manual renewal default; any real auto-renewal later requires separate clear consent.

### 9.2 States and semantics

| Entity | State transitions (server authoritative) |
|---|---|
| Subscription | `DRAFT → ACTIVE ↔ PAUSED → EXPIRED/CANCELED`; optional `ENDING` if current committed service remains. Distinct `PENDING_PAYMENT`/`PAYMENT_FAILED`. Terminal states not silently reopened. |
| Scheduled meal | `SCHEDULED → LOCKED → PREPARING → PACKED → DISPATCHED → READY_FOR_PICKUP → COLLECTED`; before cutoff may become `SKIPPED`, `PAUSED`, `REPLACED`, `CANCELED`; failure/exception `FAILED`, `NO_SHOW`, `REFUND_PENDING`, `CREDIT_RESTORED` as events/status. |
| Custom order intent | `DRAFT → QUOTED → AWAITING_CONFIRMATION → CONFIRMED_SIMULATED` or authorized `STAGING_ORDERED` → tracking/complete; failure/canceled/expired distinct. |
| Delivery batch | `PLANNED → ASSIGNED → PICKED_UP → IN_TRANSIT → AT_NODE → CLOSED`; `DELAYED`, `FAILED`, `PARTIAL` supported. |

**Skip one meal:** show exact cutoff and released credit; if before cutoff, remove from that kitchen's unlocked count and release reservation for valid rescheduling. No need to cancel full subscription. Show undo before cutoff if capacity available; later restore as future eligible schedule only. After cutoff, show specific reason and support/authorized alternate collection option; no automatic refund for customer no-show, no stealth cancellation of external real order.

**Pause:** date-range picker (`startDate`, `resumeDate`/end-exclusive); show impacted future unlocked meals, any locked meals that still remain committed, credits released, revised validity and automatic resume date. Default demo allows at most 14 calendar days per four-week plan, configurable/admin-published; extend validity by approved pause days with explicit cap and disclose before purchase. Do not silently extend indefinitely; no unplanned charge. Resumption auto-enables only eligible upcoming schedule if capacity/partner available, otherwise flag and offer restoration/reschedule/support. Allow manual early resume with preview. Pause can be planned for holidays, exams, temporary office leave/WFH. Prevent overlap/double extension for multiple pause periods. Already locked orders unchanged.

**Cancel:** distinguish cancel an individual future meal, pause a date range, and end subscription. Show remaining entitlements, locked commitments, unused amount and clear simulated refund/credit policy before confirmation; do not block cancellation through dark patterns. Stop future renewal and uncommitted future reservations; honor locked meals, credit/refund eligible unused entitlement per terms. For demo use pro-rata eligible uncommitted allocated value refunded in simulation, no refund for customer-committed locked meals unless approved exception. No dual credit/refund. Track audit and receipt.

**Holiday and exceptional absence:** campus calendar may inform suggestions; customer schedule remains authoritative, no surprise auto-cancel solely because event calendar changes. Pre-cutoff changes reduce quantity. Post-lock emergency can use support, safe authorized alternate pickup or permitted service-failure remedy; no blanket refund promise. Missing pickup gets `NO_SHOW` with explicit policy; handle uncollected meals through authorized food-safe disposal/returns process (do not advise unsafe storage/donation). All such handling is simulated.

### 9.3 Cutoff and scheduling rules (CUT)

Partner lead time 1–3 hours before planned delivery, with actual cutoff approved by admin, considering preparation, packing, transit and buffer. Example 12:00 lunch; 2h preparation + 30m transit → 09:30 lock. Admin can approve longer lead time when menu requires it, disclosed before purchase; don't silently alter a locked meal. Restaurant proposes settings and publishes with approval; UI shows exact date/time when customer reviews slot. One authoritative UTC cutoff per concrete window/meal, rendered in `Asia/Kolkata`.

- Estimate dashboard before cutoff uses scheduled, reserved, not paused/canceled/replaced meals. Label forecast vs scheduled vs locked separately; forecast may be simulated and methodology visible.
- At deadline, server job locks all eligible meals for that window transactionally, creates immutable snapshot by kitchen/node/slot and menu quantities, excludes skipped/paused ones, commits reservations; manual button “Lock orders” can finalize at published deadline or after it when valid. Earlier manual lock cannot shorten previously promised customer window without an explicit customer-facing approved change; default disables until deadline. Restaurant cannot reopen a lock. Admin-only exceptional adjustment event with notification and audit, never silent overwrite.
- Use row locking/optimistic concurrency and database time check at mutation time so edit vs lock has a single deterministic winner; `now >= cutoff` is closed. If background worker is offline, every edit endpoint enforces deadline and lazily reconciles missed lock, and scheduler catch-up is idempotent. Never rely on UI timer only. Store original deadline with meal snapshot, not recalculate from later partner settings.
- Restaurant dashboard shows forecast, scheduled/pre-lock count, locked count, skipped count, dish/variant breakdown, capacity and next deadline. Example: 100 scheduled, 1 pre-cutoff skip → 99 locked; late skip rejected without changing 99. Production count is locked quantity, not guessed forecast. Wastage can still occur due to no-shows/failure; do not claim zero waste.

## 10. Restaurant partner portal (REST)

Desktop-first application shell: left navigation (Overview, Orders, Menus, Capacity, Dispatch, Issues), top date selector and kitchen/node filters, profile/logout; consistent orange primary actions and status system. Default to today's operating windows and prominent next action; avoid overwhelming with irrelevant charts. On small screens compact navigation and cards.

| Screen | Required content and interactions |
|---|---|
| Overview `/restaurant` | Status of partner approval; today’s scheduled/locked meals, next cutoff, capacity remaining, upcoming batches, alerts and action list. Filters by assigned node, day, slot. Counts derived from same database as customer schedules. |
| Orders `/restaurant/orders` | Window table (node, date, slot, cutoff, scheduled, locked, skipped, status); select window to see item/variant/quantity breakdown, count delta, lock history and limited necessary pickup/order identifiers. Lock button only per approved cutoff; automatic lock indicator. Preparation workflow: Start preparing, Mark packed, Ready for pickup, mark dispatched on assigned batch. Confirm changes; no bulk delete or unilateral changes to entitlement. |
| Menus `/restaurant/menus` | Approved contracted meals/selections, portions/description, dietary facts and verified ingredient/allergen info if supplied, price/validity, availability, active day/slot; propose addition/substitution or unavailable item; admin approval before publishing contractual changes. MCP menu data can seed candidates, does not set contract prices. |
| Capacity `/restaurant/capacity` | Available vs reserved/locked quantity across all assigned nodes/slots, operating hours, cutoff preview, capacity request, holiday and ingredient availability; block new capacity reservations beyond agreed limits. |
| Dispatch `/restaurant/dispatch` | Batch manifest, package count and unique labels, destination/window, pickup assigned status, missing-item report, pack/dispatch confirmation, batch trace ID. No customer's phone/address beyond what is necessary for authorized handover. |
| Issues `/restaurant/issues` | Report kitchen outage, unavailable dish, late preparation, discrepancy or quality concern; request approved substitute/backup, case state/timeline. Do not silently downgrade or substitute a customer's meal. |

Partner operations: admin-approved partner agreement defines node/slots, meal options, negotiated price validity, capacity, order lock, settlement basis, replacement/incident obligations. Only simulated commitments/settlement. A restaurant may decline unsuitable economics; track own incremental contribution assumptions, not guaranteed margin. If partner contract expires or kitchen exits, block new allocations, flag upcoming active subscription entitlements and notify admin for vetted backup/substitute or restoration/refund. No price increase to existing customers because supplier withdrew. If ingredient/dietary requirement changes, require consent or alternative/refund; clearly indicate that allergen declarations are partner-provided and not guaranteed by AI. Keep food traceability and compliant operational review as real launch obligations, not solved by a signed agreement.

## 11. Admin console (ADM) and delivery operations (DEL)

### 11.1 Admin UX and permissions

`/admin` is a separate entry for admin identifier/password. Once authenticated, professional dashboard uses the same tokens as customer/restaurant, original desktop-oriented layout, left navigation, clear summary and active date/zone/segment filters. Do not expose the admin login on the public two-role choice. Restrict every `/admin/*` page and API at server level, independent of hidden nav. Write operations require role authorization and audit, destructive/financial adjustments require confirmation, reason and idempotent transaction.

| Area | P0 requirements |
|---|---|
| Overview | Active subscriptions, today's locked meals, at-risk batches, active nodes, active partners, collection status and upcoming cutoff. Filters by campus/PG/office, date/zone; metrics computed from fixtures/DB, not fake real Swiggy numbers. |
| Zones & nodes | Create/edit/disable city, zone and node; location, type, public pickup instructions, permission/approval state, node capacity, min viable density, default meal slots, allowed restaurants, backup point and operating calendar. Activate only if required fields/approved capacity exist; show waitlist/inactive to customers. Disable new sales without silently dropping existing commitments. |
| Restaurants & agreements | Pending approval queue, approve/deny membership, assign restaurant/external ID, partner/backup, negotiated per-meal payout, menu, price validity, lead time and capacity per slot/node; disable with dependency warning. Separate forecast and confirmed commitment; optional platform-backed guarantee disabled by default. |
| Plans | CRUD draft, version and publish location-specific plans/templates (price, entitlement, validity, slot, rotation, menu selection, cutoff, fees, pause rules), preview customer card/calendar. Validate capacity, valid partners, service nodes and price math; do not mutate sold versions. |
| Subscriptions | Search by ID (minimal permitted PII), node, status, dates and plan. Detail ledger, upcoming/locked meals, pause/cancel events, support case, simulated credit adjustment/refund with reason. Audit all changes, prevent negative balance and duplicate compensation. |
| Delivery | Create/auto-group eligible locked meals by origin kitchen + destination node + meal window, review capacity, assign simulated rider/drop, mark progress, handle split, missing meals, delay or reassignment. No nonpartner custom order in batch. |
| Support | Case queue, severity, customer/partner/batch detail, decide reschedule/approved alternate/credit restoration or refund, notify affected parties, record reason/status. Batch-related incident escalation and partner hold/block new sales as appropriate; safe-handling policy handled with qualified operator review. |
| Analytics | Segment/date/node-filtered charts/tables for booked vs locked vs fulfilled, skips/pauses/no-shows, restaurant utilization, forecast accuracy, cost per collected meal and illustrative partner/platform contribution. Show assumptions and simulation labels, never treat gross subscription collections as margin. |
| Audit and integrations | Audit log by actor/entity/date; MCP environment, connected status, tool name, server/schema/latency/outcome metadata and redacted traces. No secrets, OTP, full auth token, sensitive payload or raw private account information. |

### 11.2 Consolidated delivery and pickup workflow

- Group **locked** contracted meals by `restaurantId + nodeId + date + slotId`. Each batch has one origin and destination by default. A node may have multiple safe-sized batches/riders if quantity exceeds capacity; do not assume a rider can carry 40 meals safely. Maximum package count/volume/weight and staging constraints are operator-configured, not guaranteed. No real route dispatch. Reserve rider during approved meal window in simulation; route payout and waiting/handling cost configurable, never assume 1.5x/2x automatically improves economics.
- Operations view: table of upcoming batches (origin, node, expected/locked meals, ready time, pickup and arrival deadline, rider, status), batch details/manifest, assign rider or reassign backup, handle delays/failure. Show `Assigned → Picked up → In transit → At pickup point → Closed`. A package reaching node is not customer handover; collected vs no-show vs issue count remains distinct. Batch can close partially with unresolved issues flagged.
- Restaurant prints or views labels with order ID, dish, verified diet marker where provided, batch ID and pickup code/short identifier. Customer sees limited-use pickup identifier for own meal, pickup point and collection window. Server confirms pickup once (idempotent; invalid/replayed identifier rejected), updates meal/batch counts transactionally; authorized admin/agent can simulate code scan/manual confirmation. Keep pickup token unguessable and expiring, don't expose other subscriber identities. No fake map/rider tracking represented as real.
- Delay or outage: admin flags batch `DELAYED` or `FAILED`; show customer message and estimated update only if known; backup rider/kitchen capacity check; affected customers receive approved replacement or credit/refund choice as appropriate. Do not automatically create a real Swiggy order, silently substitute ingredients, or charge extra for platform failure. Track pickup node access/permission and backup point. Manage missed collection using designated safe holding policy and authorized personnel; actual safety thresholds require qualified food safety review, not invented claims.

### 11.3 Unit economics instrumentation

Use editable cost assumptions per node/window or batch; label all numbers demo calculations. Platform contribution per successfully fulfilled meal = attributable platform revenue (commission/service or delivery fees, allocated platform subscription revenue) minus delivery payout, handling, payment/support/refunds, platform-funded discounts, other attributable variable costs (do not subtract restaurant settlement twice when revenue already net commission). Alternatively gross customer collection minus restaurant settlement and all variable costs; expose method consistently. Store gross meal value, partner payout and platform net separately. Track partner contribution (payout less stated ingredient/labor/packaging/waste assumptions), delivery route payout plus reserved time/waiting/handling, collected quantity and total cost per successful handover. If zero meals collected, show “N/A — no handovers”, not divide by zero. Example simulated route cost ₹120 / 20 successfully collected = ₹6 per meal, not audited Swiggy savings. Compare campus vs office separately; do not use a premium plan to hide losses of student segment.

## 12. Swiggy Food MCP requirements (MCP)

### 12.1 Architecture and actual integration boundary

```text
Responsive web UI (Next.js / React)
        ↓ authenticated application API
Node.js TypeScript domain services ── PostgreSQL (plans, ledger, schedule, roles, batches)
        ↓ server-only FoodMcpGateway / authorized connection
@modelcontextprotocol/sdk ── Streamable HTTP + OAuth 2.1 PKCE ── Swiggy Food MCP
```

Codex already has an MCP connector as stated by the project owner; **verify** actual available tools in Codex before coding. Installation in coding environment is not embedded in runtime. Implement real runtime adapter; never proxy using developer's personal session or copy private tokens. Swiggy Food endpoint documented at `https://mcp.swiggy.com/food`, staging shape at `https://mcp-staging.swiggy.com/food` when allowlisted. Use approved local development/staging arrangements from organizers/Builders Club. For app users, use supported OAuth authorization and appropriate multi-user approval (delegated authentication if required). Distinct OTP and OAuth; store access/refresh tokens securely per authorized principal, never browser-exposed. Reauth/disconnect with clear state. No static API key assumption. SDK and official OAuth flow are source of truth; discover actual `tools/list` schemas. Avoid claiming access before successful call.

### 12.2 Tool matrix

| Product action | Candidate documented Food tool | Implementation priority |
|---|---|---|
| Search restaurants near selected location | `search_restaurants` | P0 real read or explicit fixture fallback |
| View a menu, price, variants, pagination | `get_restaurant_menu` | P0 real read or fixture fallback |
| Search specific food for alternative | `search_menu` | P0 if exposed; otherwise use supported search/menu |
| Optional user's saved address | `get_addresses` | Only with own authorized account; optional; don't need real personal address for demo |
| Individual order cart preview | `get_food_cart`, `update_food_cart` | P1 staging only, explicit consent before replacing another restaurant cart; otherwise local mock |
| Order/payment status | `get_payment_options`, `place_food_order`, `check_payment_status`, `confirm_order` | Only where staging allows, explicit final confirmation and no real payment; default disabled |
| Individual order details/tracking | `get_food_order_details`, `track_food_order`, `get_food_delivery_status` | Optional authorized staging, or labeled simulation |
| Subscription plan, recurring schedule, locks and pooled delivery | No corresponding documented Food tools | Our domain services, no fictitious endpoints |

Names reflect publicly documented examples; use only tools actually discovered/authorized. Validate exact required argument names/types from server JSON Schema; do not assume examples in older chat are current or use an invented REST API. Keep one restaurant per external cart. Normal documented ordering tool is not a scheduled purchase tool. Do not call production write tools or autonomously order recurring meals from background workers. Actual provider cart prices may differ from local partner offers. Never present plan credit as real Swiggy payment tender.

### 12.3 Gateway contract and error handling

Implement TypeScript gateway with methods `getStatus()`, `discoverTools()`, `searchRestaurants(input)`, `getRestaurantMenu(input)`, `searchMenu(input)` and optional isolated staging `previewCart`, `placeConfirmedStagingOrder`, `trackStagingOrder`. Methods normalize typed response into local `ExternalRestaurant` / `ExternalMenuItem` / `Quote` reference fields with provider ID, timestamp, environment, source, availability and allowed price info. Preserve access scope. Fixtures implement same interface, separate IDs and explicit provenance. No fake logs or hidden silent fallback: show status, retry, fixture option and timestamp. Keep minimal cache with short validity for price/availability and policy-permitted storage; revalidate before quote confirmation. Treat external menus/descriptions as untrusted data (sanitize render, no prompt instructions). Filter restricted goods out of search/catalogue recommendations. No direct unauthenticated public proxy for arbitrary tool names or arbitrary coordinates/identity. Allowlist required read tools; stage write gated by config, role, explicit confirmation, environment and idempotency.

Handle MCP unavailable, OAuth pending/expired/revoked, 401/403, 429 with `Retry-After`, 5xx, timeouts, partial/paginated menu, invalid response schema, stale availability/quote and no results. Limit concurrency; retry idempotent reads boundedly, never blindly retry order placement or non-idempotent mutation. On uncertain order outcome, show pending/reconciliation, not success or retry purchase. Redacted evidence panel and `docs/mcp-verification.md`: actual call tool name and environment, date/time, test location fixture/approved, success/failure, minimal result IDs/counts and failure reason; never disclose access tokens/OTP/PII. If available, demonstrate discovery and menu in live-authorized read-only or staging; if no approved access, clearly show simulated workflow rather than claiming integration requirement fulfilled. Ask organizers what environment is permitted.

Official references: [Food catalogue](https://mcp.swiggy.com/builders/docs/reference/food/), [Developer quickstart](https://mcp.swiggy.com/builders/docs/start/developer/), [SDK integration](https://mcp.swiggy.com/builders/docs/start/developer/build-an-agent/), [Access/onboarding](https://mcp.swiggy.com/builders/docs/operate/access/), [Cart constraints](https://mcp.swiggy.com/builders/docs/reference/food/update_food_cart/), [Order confirmation](https://mcp.swiggy.com/builders/docs/reference/food/place_food_order/). Reviewed 21 Dec 2026; re-check before development. No current staging authorization has been verified in this document.

## 13. Data model (PostgreSQL)

Use UUID or comparable opaque IDs, FK constraints, created/updated timestamps, indexed foreign keys, unique constraints and migrations. Money integer paise (bigint/decimal integer, serialize safely), UTC time plus node timezone, enum or checked state values. No real PII in fixtures. Model minimum relationships below; table names illustrative, adapt consistent ORM convention.

| Entity | Core fields and relationships |
|---|---|
| `User`, `Session`, `OtpChallenge` | id, normalized phone or admin identifier scoped by role, password hash for admin, role, status; session hash/token metadata and expiry; OTP hash/TTL/attempts; no plaintext OTP/password stored |
| `RestaurantMembership` | userId, restaurantId, approvalStatus, assigned nodes/permissions; unique active membership as appropriate |
| `Zone`, `DeliveryNode`, `MealWindow` | city/name/type/status, node address/coordinates (approved), timezone, capacity and threshold; service date/time, pickup deadline, kitchen-specific lead/buffer, immutable published cutoff |
| `Restaurant`, `PartnerAgreement`, `PartnerCapacity` | local id, optional Swiggy external ID/provenance, approval status, nodes, validity, menu pricing/settlement, capacity/slot, prep duration, backup link, service terms, optional capped guarantee disabled |
| `MenuItem`, `MenuVariant`, `ContractMenu` | restaurant, local/external ids, photo/description, permitted options, partner-provided ingredients/dietary flags, base price paise, valid dates, contract eligibility and availability |
| `Plan`, `PlanVersion`, `PlanTemplateSlot` | name/segment, active nodes; immutable version price/meal count/duration/fees/pause/refund policy, start/range; week day, slot, assigned kitchen and menu options, allocation paise |
| `PlanDraft`, `DraftMeal` | owner, source version, selected node, dates, draft revision/quote expiry; per-date/slot menu, origin `STANDARD/PARTNER_SWAP/CUSTOM_INTENT`, allowance, quoted delta, independent quote ref |
| `Subscription`, `CreditLedger` | owner, node, planVersion, validity, status, renewal preference, receipt ref; immutable transaction id/idempotency, type, amount/meal-unit delta, linked entitlement/order, reason, balance derived/reconciled |
| `ScheduledMeal` | subscription, node, restaurant, menu/variant snapshot, service date/slot, `cutoffAt`, pickup window, base allowance, status, reservation, quote snapshot, lockId, revision, batchId; unique customer/subscription/date/slot unless explicit additional order |
| `PauseInterval`, `Cancellation`, `OrderLock`, `ForecastSnapshot` | dates/status/credit effects; lock scope restaurant/node/date/slot, cutoff and immutable quantity/dish snapshot; forecast source/count and timestamp distinct from lock |
| `IndividualOrderIntent` | owner, source meal optional, external restaurant/menu ids, quote/version/environment, price components, state, confirmation timestamp, external order reference if authorized (never fabricated as real) |
| `DeliveryBatch`, `BatchItem`, `RiderFixture`, `PickupEvent` | one origin/node/window, capacity, status, assumed route/handling payout, timestamps; unique meal-to-active-batch, per-item identifier hash, collection status/time/authorized actor; simulated rider only |
| `PaymentRecord`, `RefundRecord`, `SupportCase`, `AuditEvent` | simulated payment/refund states/amount; reason, linked entity, ownership, resolution, actor/redacted event details, operation ID |
| `McpConnection`, `McpCallAudit` | owner/authorized principal, environment, encrypted OAuth secret references, expiry; redacted call status/time/latency/tool/schema version and source flag |

Indexes: subscriptions by owner/status; scheduled meals by date/window/node/kitchen/status; lock scope unique; partner capacity by kitchen/date/window; credit ledger by subscription and unique idempotency key; draft owner/version; pickup token hashed unique; audit actor/target/time; external IDs unique within provider/environment context. Transactions: purchase+allocation, swap/skip/pause, lock snapshot, batch assignment and collection, compensation/refund; reconcile balance and quantity consistently. Never store payment-card data. Keep plan-version snapshots stable. Use optimistic revisions or row locks with explicit conflict response. App demo reset command recreates fictional fixtures without affecting non-demo data.

## 14. Application API contract (illustrative internal REST, not Swiggy APIs)

Use Next.js Node-runtime route handlers or Node TypeScript service. JSON validation, structured success/error, session/role check, ownership, transaction boundaries. Use e.g. `{ data, meta }` and `{ error: { code, message, field?, details? } }`. Return proper HTTP 400 invalid, 401 unauthenticated, 403 unauthorized, 404 absent, 409 conflict/cutoff/capacity, 429 rate-limit, 503 integration unavailable. Include server current time for cutoff views. All write endpoints use CSRF/session protections and idempotency where relevant. Never trust client price, role or entity ownership.

| Endpoint(s) | Role | Purpose |
|---|---|---|
| `POST /api/auth/otp/request`, `/verify` | Public | Role-intent validation and demo OTP flow; approved restaurant membership required |
| `POST /api/auth/admin/login`, `/api/auth/logout`, `GET /api/auth/session` | Appropriate principal | Separate admin hash verification; scoped session/logout |
| `GET /api/zones`, `/api/nodes`, `/api/plans?nodeId=...`, `/api/plans/:id` | Public preview / customer | Filter activated node and eligible plan version |
| `POST /api/drafts`, `GET/PATCH /api/drafts/:id`, `POST /api/drafts/:id/quote` | Customer | Create copy/scratch, edit schedule, authoritative quote and validation |
| `POST /api/subscriptions/checkout`, `GET /api/subscriptions/:id` | Customer | Simulated idempotent payment and subscription/ledger, own detail |
| `PATCH /api/meals/:id`, `POST /api/meals/:id/skip`, `/restore` | Customer | Before-cutoff edit/skip/restore and reallocation, revision check |
| `POST /api/subscriptions/:id/pause`, `/resume`, `/cancel`, `/renew` | Customer | Date range preview/confirm, policy, idempotency and credit update |
| `GET /api/orders`, `/api/orders/:id`, `POST /api/orders/:id/issue` | Customer | Own timeline/pickup token/case |
| `GET /api/integrations/swiggy/status`, `GET /api/integrations/swiggy/connect`, `/callback`, `POST /disconnect` | Customer authorized | OAuth consent lifecycle, redacted status |
| `POST /api/food/restaurants/search`, `/menu`, `/search-menu` | Customer/admin as scoped | Typed gateway, no generic arbitrary tool execution, explicit provider mode |
| `POST /api/custom-orders/quote`, `/confirm` | Customer | Independent intent, current quote, simulation by default; staging option restricted |
| `GET /api/restaurant/windows`, `/api/restaurant/windows/:id`, `POST .../lock`, `PATCH .../status` | Restaurant membership | Forecast/locked quantity, cutoff and prep workflow; scoped kitchen |
| `GET/PATCH /api/restaurant/menu`, `/capacity`, `POST /api/restaurant/issues` | Restaurant membership | Own menu availability/proposed terms, capacity request, exceptions |
| `GET/POST/PATCH /api/admin/zones`, `/nodes`, `/restaurants`, `/plans` | Admin | Lifecycle CRUD, approval, versioning, eligibility and safeguards |
| `GET /api/admin/subscriptions`, `POST /api/admin/subscriptions/:id/adjust` | Admin | Ledger lookup, audited authorized simulated adjustment |
| `GET/POST/PATCH /api/admin/batches`, `POST /api/admin/batches/:id/collect` | Admin | Group locked meals, assign/dispatch, idempotent collection with valid code |
| `GET/POST/PATCH /api/admin/issues`, `GET /api/admin/analytics`, `/audit`, `/integrations` | Admin | Escalation, simulated resolution, KPIs, traces |

Preview endpoints can use a `dryRun` flag or separate route; preview itself never mutates. Protect webhooks/background jobs via server credentials, never public unrestricted lock endpoints. If independent route is out of scope for approved staging tools, keep local preview/confirmation as a simulated record with clear status.

## 15. Non-functional requirements, operational controls and metrics

**Security/privacy:** secure HttpOnly/SameSite cookies, session rotation, admin/OTP rate limiting and retry delays, OTP expiry and attempt caps, vetted password hashing, parameterized DB queries, encrypted at-rest provider secrets, no client-exposed server env, sanitize external content, input allowlists, cross-tenant IDOR tests, CSRF where appropriate, audit privilege/financial actions. Environment validation prevents production config from enabling demo OTP or simulated write path as genuine. Collect only needed data, do not log authentication/addresses or display customer contacts to unassigned restaurant. No real sensitive personal details for judges.

**Reliability:** handle no eligible plan, inactive node, unavailable restaurant/menu, payment failure, quote changed, capacity race, overlapping pause, cutoff race, lock job outage, partner outage, rider unavailability/late batch, wrong/duplicate pickup, customer no-show, mid-cycle withdrawal and double-click/double-request. Server-authoritative status, typed errors, retry for safe reads, no duplicate order/credit/refund. Meaningful empty/loading/error feedback; show refresh and support options instead of spinner forever.

**Performance:** fast first usable view with optimized original/licensed responsive food images and route-level loading; paginate partner tables/menus, index date/node queries, debounce search, avoid needless MCP calls. Aim for initial seeded view usable in ~2s on a typical laptop/local dev (target, not claim), no major layout shift and no excessive bundle. Show async fetch states. Test keyboard and contrast, responsiveness including 360px. Timezone Asia/Kolkata UI, UTC DB. Format INR consistently (`₹4,000`, `₹70`), include exact dates and AM/PM or consistent 24h rendering.

**Metrics (actual prototype-derived or labeled estimates):** paid simulated subscription conversion, entitled/redeemed meals, renewal, cancellation before cutoff, no-show, forecast error, meals/drop, delivery cost per successfully collected meal, on-time pickup rate, partner capacity/utilization and contribution, simulated refund/credit exposure, incremental order hypothesis vs control cohort (future actual pilot), distinct campus/office analytics. Never invent survey results or guaranteed financial improvements. Make admin date/segment filters change the underlying data.

## 16. Demo fixtures and scenario

Seed fictional `Campus North — Hostel A`, `Campus North — Canteen`, `PG Central — Gate`, `Office Park — Lobby`, and waitlist node. Use distinct fictional approved partner kitchens A/B/C, a backup, and one pending restaurant. Provide home-style meal photos from authorized assets, 2–3 plan versions with 4–5 relevant catalogue options per enabled node, meal windows (example lunch 12:00, dinner 20:00), cutoffs (example lunch 09:30), current and upcoming dates generated relative to seed time, one pre-lock window and one locked window, 10–20 fictional subscribers per demonstration window or a clearly labeled 100-meal sample. No claim of actual campus data. Include customer, restaurant membership and provisioned admin demo setup; admin password via env/seed and demo code via env, no committed usable credential. Data seeded again only on explicit demo reset.

### Judge flow (3–5 minutes, use two browser contexts for cross-role)

1. Introduce mess alternative: mobile customer chooses node, browses Value Pack and Ghar Ka Khana, reviews rotating kitchens and pickup slot. Show same customer app on laptop with week grid.
2. Connect/show authorized MCP search and menu results, or explicitly label fixture fallback and show verified connection report. Copy plan; choose included swap plus different restaurant for custom independent delivery, view all-in quote/extra charge.
3. Confirm simulation checkout, show ledger and upcoming meals. Skip one future meal and pause a future range; show exact cutoff, released credits and changed scheduled quantity.
4. Restaurant login: daily snapshot, scheduled vs forecast vs locked; demonstrate lock using a seeded passed deadline or documented demo clock (server-side TEST/DEMO only, visible time control; never bypass normal prod cutoff), show dish quantity and disable late edit. Mark preparation/packed.
5. Admin `/admin` ID/password login: approve node/partner, show active plan version, group locked meals into safe-sized simulated batch, assign, mark arrival and collect one unique pickup code. Compare illustrative per-meal delivery cost and restaurant demand view. Show failure/recovery path and explicit staging/mock labels.
6. Conclude with business story: predictable committed demand + tightly scoped flexibility + lower-cost candidate delivery model. Acknowledge real partner pricing, safety, contracts and operational pilots remain to validate. Ordinary MCP order flow is separate and not autonomous.

## 17. Acceptance criteria and test plan

Use unit tests for deterministic pricing, schedule, ledger, cutoff, grouping; integration tests against test PostgreSQL for transactions, route permissions and concurrency; Playwright for role workflows at desktop and mobile. Verify all P0 rows before submission. Important regression cases:

| ID | Given / When | Expected |
|---|---|---|
| A01 | Visitor opens `/login` | Exactly Customer and Restaurant entry; no admin option. |
| A02 | Customer verifies configured demo OTP | Own customer session; restaurant/admin protected routes/API denied. Wrong/expired OTP fails with rate limit. |
| A03 | Restaurant signs in without approval | Pending/denied screen, no data; approved partner sees only assigned restaurant and nodes. |
| A04 | Guest opens `/admin` and enters valid provisioned ID/password | Admin console, no OTP; invalid credentials fail, rate limit; customer session alone cannot access. |
| A05 | Select unserved or disabled node | No purchasable plan; waitlist or change-location action; eligible active node shows correct unique catalogue. |
| A06 | Copy plan or start from scratch | Independent draft; original template unchanged; edit meal/time/restaurant and persist across reload. |
| A07 | Calculate replacement ₹350 + ₹20 vs ₹300 allocation | ₹70 extra in simulated quote; ₹250 + ₹20 gives ₹30 residual under selected demo policy; exact paise, no negative charges. |
| A08 | User switches outside contracted kitchen | Clearly independent quote, separate timing/fee, no partner batch allocation; no automatic order. |
| A09 | Simulated successful checkout double-click/retry | One subscription, correct entitlement, receipt and matching kitchen reservations; no duplicate ledger. |
| A10 | Payment failure/expired quote/capacity conflict | No active plan or uncompensated firm order; clear re-quote/retry/error. |
| A11 | 100 scheduled meals; one skips before cutoff | 99 remain scheduled/lockable; one credit released; restaurant view updated. |
| A12 | Edit at exact cutoff or race with lock | Server rejects after/equal cutoff; one consistent snapshot; no negative count or double credit. |
| A13 | Lock job fails then UI/edit arrives after cutoff | Mutation still rejected; idempotent reconciliation locks final eligible quantity. |
| A14 | Pause future date range containing already locked meal | Preview unaffected locked meal, release only upcoming eligible reservations; no double extension on overlapping pause. |
| A15 | Resume/cancel plan with unavailable node/capacity | Clear alternative/credit/support path; no silent overbooking, refund duplication, or forced renewal. |
| A16 | Restaurant tries other restaurant's object ID/over-capacity | 403/409; no data leak or mutation. |
| A17 | Admin publishes revised plan price | New subscriptions see new version; existing paid snapshot unchanged. |
| A18 | Group locked meals across two restaurants/two nodes | Separate batches according to grouping; never include custom independent orders; split on safe capacity. |
| A19 | Valid pickup identifier submitted twice/incorrect one | Exactly one collection event; no second debit or increment; invalid/replayed token handled. |
| A20 | Kitchen unavailable or batch delayed | Flag impacted customers, admin resolution, authorized substitute/credit/refund; no extra customer charge due to platform fault. |
| A21 | MCP connected and authorized | Discover tools and call available search/menu, render mapped result with timestamp/environment; actual evidence recorded. |
| A22 | MCP 401/429/timeout/no credentials | Clear connect/retry/fallback state; fixtures visibly marked; no false live success; no mutation. |
| A23 | Attempt production write or unattended order | Blocked by server policy; staging order only if authorized + explicit consent with exact address/cost. |
| A24 | Phone 390px and laptop 1440px customer flows | Readable, navigable, no page overflow, workable customize and checkout; desktop uses calendar/summary. |
| A25 | 1280/1440px restaurant and admin | Tables, filters, sidebar and actions visible, responsive fallback at small widths, keyboard/focus controls work. |
| A26 | Audit/log review | No plaintext passwords, OTPs, tokens or sensitive provider payload; no usable committed secrets; audit of lock, changes, adjustment. |
| A27 | Plan credit restoration/refund repeated | One compensation only; immutable ledger and reconciled balance. |
| A28 | Zero collected meals on admin analytics | N/A cost per collected meal, correct statuses, no divide by zero. |

Additional QA: variants unavailable, changing node during draft, resuming after expiry, two active plans overlapping slots, date boundaries UTC/IST, holiday after cutoff, admin disable/partner withdrawal, no-show case, location access permission, browser back/refresh, slow network and failed OAuth callback. Run `lint`, `typecheck`, tests and production build; document actual results, screenshots only where appropriate and known limitations.

## 18. Build sequence, decision log and delivery

| Phase | Output / order | Exit criterion |
|---|---|---|
| 1. Foundation | Repo inspection, Next/TS setup, DB migration/seed, UI system, role auth | All portals accessible only by correct principal; responsive shell |
| 2. Customer | Locations, catalogue, plan details, customize/editor/quote, checkout/ledger | Persistent purchase with correct pricing, standard vs independent distinction |
| 3. Operations | Cutoff engine, pause/skip, restaurant dashboard, admin CRUD and approval | Actual customer actions reflect partner quantity; server cutoff enforced |
| 4. Fulfilment | Batch manager, simulated dispatch and collection, failures/analytics | End-to-end restaurant → node → customer, auditable numbers |
| 5. MCP | Start read-only diagnostics early in parallel with core; adapter, authorized OAuth setup and evidence | Verified read call where access succeeds; fixture fallback honest; no real write |
| 6. Hardening | Responsive QA, security and regression tests, actual README/setup, demo script | Repeatable install, green verified tests/build or documented failures; ready for judges |

Proposed defaults picked because not fully decided earlier: credit-based entitlement with explicit monetary allocation, weekly or four-week packs, fixed rotation per window, planned partner swaps vs ordinary independent order intent, 14-day demo pause cap, pro-rata eligible unused simulated refund, no auto-renew by default, automatic published cutoff lock, no unconditional Swiggy minimum volume guarantee, original design tokens, demo prices/capacity and sample nodes. These are **configurable assumptions for the prototype**, not facts or commitments. Explain changes in implementation notes; do not silently override a later explicit owner decision.

**Handoff:** source repository, `README.md` updated with real setup/test commands, this `PRD.md`, `.env.example`, migration + seed, automated tests, demo account provisioning instructions, implementation decisions/known limitations, and `docs/mcp-verification.md` recording actual authorized tool connectivity or blocker. Prototype may be judged independently from the business case; do not misrepresent mocked logistics or any unavailable MCP integration. The desired impact is a credible, testable campus-first product capable of extending to office nodes, not an imitation of Swiggy's existing website or a claim that all proposed services already exist.
