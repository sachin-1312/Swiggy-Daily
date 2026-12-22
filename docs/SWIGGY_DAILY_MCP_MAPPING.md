# Swiggy Daily: MCP feature mapping

Research snapshot: 21 December 2026. The [public Food reference](https://mcp.swiggy.com/builders/docs/reference/food/) describes ordinary consumer ordering, not a subscription or restaurant operations API. The current repository contains only `@modelcontextprotocol/sdk` in `package.json`; it has no frontend, backend, database, or implementation to integrate today. All capabilities below are proposals, not implemented features. Account-specific availability was not checked.

## Food tools and the product

| Food tool | Potential use | Boundary |
| --- | --- | --- |
| `get_addresses` | Let the user select a delivery location; paginate. | Address is user data; never assume consent to reuse it. |
| `search_restaurants` | Find deliverable restaurants and filter results to `OPEN`. | Cross-reference with our own partner registry; being listed does not establish participation. |
| `get_restaurant_menu` | Browse paginated menus when choosing candidate subscription dishes. | Menus and prices are live, not a contract for future meals. |
| `search_menu` | Find a dish and its variant/add-on choices. | Respect offsets and the item's returned customization format. |
| `get_food_cart` | Review current cart, totals, payment information and valid add-ons. | Server-side cart is authoritative and may have changed elsewhere. |
| `update_food_cart` | Add a user-selected extra meal and customizations. | One restaurant per cart; a restaurant change replaces existing contents. Confirm first. |
| `fetch_food_coupons`, `apply_food_coupon` | Show offers and apply a user-selected eligible coupon. | Verify payment-specific eligibility and refreshed total. |
| `get_payment_options` | Present live supported payment choices. | Availability is account/cart dependent; do not assume an option. |
| `place_food_order` | Place a normal food order after explicit confirmation. | Can create financial effects; never equate this with subscription scheduling. |
| `check_payment_status`, `confirm_order` | Complete a supported UPI flow as documented. | Status may auto-confirm; do not confirm twice. |
| `get_food_orders`, `get_food_order_details` | Show authorized order history and details. | Only retrieve what is needed and respect retention restrictions. |
| `get_food_delivery_status`, `track_food_order` | Show ETA and delivery progress. | Poll no faster than 10 seconds; order progress is not campus collection. |
| `report_error` | Offer diagnostics when a user wants help. | Do not send a report or email automatically; check sensitive data. |
| `flush_food_cart` | Clear a cart only when the user explicitly requests it. | Destructive cart mutation. |
| `create_address`, `delete_address` | Optional address management if needed. | Account mutation; not necessary for initial meal planning. |

Detailed field inventories and direct links are in [the catalogue](SWIGGY_MCP_COMPLETE_CATALOGUE.md). Live menus may assist evaluation of standard meals, but cannot establish fixed price, stock, future availability, restaurant agreement or dietary guarantees.

## Capabilities to build or explicitly confirm

No matching public tool was identified for the items below. Absence from the public catalogue is not proof of Swiggy's private capabilities. Implement application-owned behavior or simulate it, and obtain a separate partnership/API agreement before representing it as fulfilled by Swiggy.

| Capability | Ownership and treatment |
| --- | --- |
| Weekly/monthly plans and subscriptions | Own backend, plans, lifecycle and customer consent. |
| Weekly templates and customizable lunch/dinner schedules | Own data model and UI. |
| Recurring food orders | No public scheduling tool identified; own planning only. Actual unattended orders require explicit Swiggy authorization and a documented mechanism. |
| Pause, skip, modify or resume future meals | Own schedule state and credit policy; does not automatically change an existing Swiggy order. |
| Restaurant-specific cutoff times and order locks | Own configuration, time-zone-aware jobs and auditable locking; agree operational rules with restaurant. |
| Advance demand estimates and dish-wise confirmed quantities | Own forecasts and aggregation; validate with participating restaurants. |
| Restaurant dashboards, access controls, prep and dispatch schedules | Own application and partner operations. |
| Meal credits, custom prices, subscription charges, refunds and reconciliation | Own ledger and payment-provider integration; do not use Swiggy checkout as a subscription billing API. |
| Campus/hostel/PG/office clusters and simulated bulk allocation | Own cluster and allocation model; label prototype results as simulated. |
| Consolidated campus delivery and bulk-drop delivery-partner assignment | Require separate Swiggy partnership/API confirmation; simulate until then. |
| Group meal collection and handoff tracking | Own workflow and collection records; confirm any real-world fulfillment terms. |
| Partner onboarding, restaurant menus agreed for plans, commercial terms | Own partner registry and contracts; confirm data rights and freshness with Swiggy. |

## Other servers

Instamart's `search_products`, `get_cart`, `update_cart`, `checkout`, status, order, and payment tools could support a future user-authorized grocery flow, with its own cart and address/availability constraints. They do not establish grocery subscriptions or bulk procurement. Dineout is for restaurant reservations; Scenes is for events and tickets. Neither has a genuine role in the current meal subscription product, so do not connect them merely because they exist. See [reference](https://mcp.swiggy.com/builders/docs/reference/).

## Questions for Swiggy

Confirm production approval and delegated multi-tenant authorization; unattended recurring orders and consent; bulk or consolidated fulfillment and delivery partner assignment; restaurant contracts, preparation data and price guarantees; current cart cap, cancellation mechanism, payment behavior and idempotency; permitted menu caching/retention, cross-border Vercel processing and data agreements; staging URLs and usable test accounts; preview redirect allowlisting; quotas, sandbox test fixtures and exact tool schemas for the approved account.
