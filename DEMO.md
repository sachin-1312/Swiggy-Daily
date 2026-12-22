# Lakeside Campus demo

The five screens share PostgreSQL meal records. Checkout, packing, dispatch and collection are simulations. The Food MCP panel is a separate discovery feature.

## Start a fresh run

Create a fresh local PostgreSQL database and set its connection string as `DATABASE_URL`, using `.env.example` as the template for `.env.local`. Set `APP_MODE=demo`, `OTP_MODE=demo`, `MCP_MODE=fixture`, `APP_BASE_URL` to the development origin, and configure a random `SESSION_SECRET`, a six-digit `DEMO_OTP_CODE`, and a fictional `ADMIN_BOOTSTRAP_ID` and `ADMIN_BOOTSTRAP_PASSWORD`. Use the same terminal environment for Next.js and browser testing. The seed adds the demo once per database and never deletes existing records.

```sh
npm ci
npm run db:migrate
npm run db:seed
npm run db:journey
npm run dev
```

Use [the local app](http://localhost:3000), or [the fresh isolated handoff](http://localhost:3004/plans/fork-demo-week?node=fork-demo-gate) while the handoff server is running. The customer is `0000090000` and the approved Marigold Kitchen partner is `0000089999`. Sign in to each role in a separate browser window or context. Use the configured fictional OTP, or any six digits on the loopback development server in the existing open demo mode. Admin signs in at `/admin` with the locally provisioned ID and password.

## Reproduce the screenshots

| Stage | Screen and action | Screenshot |
| --- | --- | --- |
| Plan selection | Open `/plans/fork-demo-week?node=fork-demo-gate`. Preview the weekly calendar, choose **Continue** to review checkout, or use **Customize** to change a particular meal before checkout. | `01-plan-selection.png` |
| Weekly calendar | Sign in as the seeded customer and click **Open weekly calendar** on `/home` or under **Subscription → Manage plan**. Select a future lunch to edit or skip it. The initial schedule includes a skipped day. | `02-weekly-calendar.png` |
| Restaurant dashboard | Sign in as the partner. On `/restaurant`, select the seeded lunch window. Choose **Lock orders** if it is still pending. The window shows 100 scheduled, 8 skipped and 92 locked. It uses the previous IST service date to make the 09:30 cutoff reproducible, with noon as the scheduled pickup time. Milestones show their real recording times. | `03-restaurant-dashboard.png` |
| Packing and dispatch | Choose **Start preparing**. Record 48 dal thalis, 28 chana bowls and 16 paneer boxes. Capture the packed manifest and bag labels before choosing **Dispatch meal run**. Four capacity-limited drops belong to this meal run. | `04-packed-meal-bags.png` |
| Campus pickup | In admin **Campus handoff**, choose **Record arrival at campus**. Open the customer's Orders and pickup page for the seeded service lunch. The customer sees the temporary collection code. Verify it in the admin handoff screen. | `05-campus-pickup.png` |

For completion, the admin can use **Demo only · finish fictional collections** to record all but one remaining collection, then the final collection. Restaurant **Campus pickup** shows 91/92 and then 92/92. The completion event creates one persistent notification. After individual pickup, use the customer's **Need help?** and **Review your meal** forms. The restaurant can answer from **Customer queries** and **Meal reviews**. Customer replies and review responses appear on the meal details page.

The browser journey requires a fresh set of seeded records. With the app running, set `DAILY_JOURNEY_CAPTURE=1` and run `npm run test:e2e -- tests/browser/journey.spec.ts`. PNG files in `screenshots/` are actual 1440×810 browser captures at 2× density. The pickup code shown in the captured demo was redeemed as part of the test. App views refresh roughly every five seconds while visible. For unattended cutoff locking, schedule the existing `npm run jobs:reconcile` command once a minute, as described in README.

## MCP and test environment

This run uses fixture discovery. The public Food MCP transport returned HTTP 401 without authorization, and no authenticated Swiggy connector was available, so a live restaurant search/menu response remains unverified. See [MCP verification](docs/mcp-verification.md). The browser regression checks fixture results and that the gateway rejects unsupported order tools. Meal operations use the local backend.

Run `npm run lint`, `npm run typecheck` and `npm run build` for code checks. Point `DAILY_TEST_DB_URL` to a separate migrated and seeded disposable database before running `npm test` to include PostgreSQL workflows. Collection codes use the existing IST expiry. Reviews accept a single submission and a single restaurant reply per meal.

Verification completed in Chromium with four existing portal tests and one full Lakeside journey test. The latter checks editable skipping/restoring, pause/resume, the 92-meal snapshot, packed-quantity mismatch, permissions, polling, arrival, pickup replay, 91/92 partial collection, the single completion notice, and both feedback exchanges. Vitest passed 12 tests with the PostgreSQL suite enabled. The five PNGs were visually checked at landscape and slide scale.
