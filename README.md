# Swiggy Daily

Daily is an unofficial hackathon prototype for scheduled meals at fictional campus, PG and office pickup points. Next.js App Router, TypeScript and PostgreSQL run the customer, restaurant and admin portals. Subscriptions, payments, partner agreements and consolidated deliveries are simulations. Food discovery uses a read-only Swiggy MCP gateway with an explicit demo-data mode.

See [PRD.md](PRD.md) for the product specification, [implementation notes](IMPLEMENTATION_NOTES.md) for acceptance status and [MCP verification](docs/mcp-verification.md) for provider evidence. The original README brief supplied the implementation sequence and stack.

## Run locally

Use Node.js 24 and PostgreSQL 17. Set up a database dedicated to this prototype. The optional Compose service binds PostgreSQL to loopback. Set `LOCAL_POSTGRES_PASSWORD` before running `docker compose up -d postgres`, or supply your existing PostgreSQL instance.

```sh
npm ci
# Copy .env.example to .env.local and fill in the configuration.
npm run db:migrate
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000). Set `DATABASE_URL`, `APP_BASE_URL`, a random `SESSION_SECRET` of at least 32 characters, and `ADMIN_BOOTSTRAP_ID` / `ADMIN_BOOTSTRAP_PASSWORD` before seeding. Provision a unique admin password of at least 12 characters and at most 72 UTF-8 bytes. Keep these values in local environment configuration. With `APP_MODE=demo` and `OTP_MODE=demo`, the local development server accepts any 10-digit demo number and any six-digit OTP after requesting a code. No SMS is sent. New restaurant identities remain pending until approved. Outside loopback development, demo sign-in uses the seeded accounts and configured `DEMO_OTP_CODE`.

| Entry | Demo identity |
| --- | --- |
| `/login/customer` | `0000000001` for a fresh customer, `0000000004` for sample orders |
| `/login/restaurant` | `0000000002` for Marigold Kitchen, `0000000003` for pending approval |
| `/admin` | Admin ID and password configured during seed |

The seed is additive and preserves existing subscriptions. It can reprovision the configured admin password. To reset a demo, provision a fresh dedicated database, update the connection string and apply migrations and seed there.

## Demo walkthrough

1. Sign in as a customer. Select Hostel A, browse plans, copy Value Pack and change a meal. Explore the independent quote and Food discovery panel. Confirm a simulated checkout and open its receipt and meal calendar.
2. Open a second browser context as Marigold Kitchen. Compare scheduled quantities before and after the customer skips an upcoming Marigold meal. Restore the meal or preview a pause for a date range.
3. In the restaurant workspace, lock the fixture window whose deadline already passed, or have the admin run cutoff reconciliation. Start preparation and mark its meals packed.
4. Admin groups eligible locked meals into packages with a chosen limit, assigns a simulated rider and advances the drop. The sample-order customer sees the pickup code after arrival. Admin records collection once and can review the audit trail and illustrative delivery economics.
5. Show the Food panel's provenance. Demo data uses fictional provider IDs. The admin integration page records the tool, environment, time, latency and outcome of those app gateway requests.

Run cutoff reconciliation every minute in a hosted demo using `npm run jobs:reconcile` from a scheduler, or configure `JOBS_SECRET` and send authenticated POST requests to `/api/jobs/reconcile`. Manual reconciliation is available in the admin console. Customer writes independently enforce database time at the cutoff.

## Automated checks

```sh
npm run lint
npm run typecheck
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
```

Set `DAILY_TEST_DB_URL` to a **separate disposable PostgreSQL database**, migrated and seeded with the same commands, to enable PostgreSQL integration tests. Those tests write fixture records and operate on test windows. Playwright also writes demo records. Run it against a disposable application database with seeded demo OTP and administrator settings. It starts the app automatically if the configured URL is idle.

## Connected Food discovery

The runtime gateway uses the installed MCP TypeScript SDK, OAuth with PKCE and an encrypted per-customer token record. Connecting requires an authorized Swiggy environment and an exact allowlisted callback. Configure `MCP_MODE=connected`, `SWIGGY_FOOD_MCP_URL`, `SWIGGY_OAUTH_REDIRECT_URI`, and a base64 key that decodes to 32 random bytes in `SWIGGY_TOKEN_KEY`. Use HTTPS for hosted callbacks. Open the account page after choosing a pickup location to start consent. See the [verification report](docs/mcp-verification.md) for the authorization gap. On Vercel, use Node runtime, hosted PostgreSQL, server-only environment variables and a stable callback domain. Run migrations as a deployment step.

The thali image is original generated artwork for this prototype. It depicts an illustrative meal.

