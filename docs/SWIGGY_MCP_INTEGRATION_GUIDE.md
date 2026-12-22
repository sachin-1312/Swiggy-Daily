# Swiggy MCP integration preparation

Research snapshot: 21 December 2026. This is an architecture and development guide, not deployed code. No OAuth credentials, authenticated session, `tools/list` response, test order, payment or account mutation were used. Public tool references and actual account permissions must be checked again before development. See the [catalogue](SWIGGY_MCP_COMPLETE_CATALOGUE.md) for its explicit coverage gaps and [mapping](SWIGGY_DAILY_MCP_MAPPING.md) for product boundaries.

## Current project and proposed stack

The project currently has only `package.json`, `package-lock.json`, `node_modules`, and the documentation created here. It already declares `@modelcontextprotocol/sdk` `^1.32.3`; no React or server app exists. Propose Next.js/React with TypeScript on Vercel, server-only route handlers for Swiggy OAuth and MCP, PostgreSQL for app data, and a managed encrypted secrets/KMS facility. Choose an established PostgreSQL driver/ORM, session library, validation library and payment provider when implementing; these packages are not currently installed. The official TypeScript MCP SDK is the transport client; no Swiggy-specific SDK or static API key is assumed.

Browser -> same-origin Next.js server routes -> per-user Swiggy MCP client -> Food endpoint. Server routes also access PostgreSQL for app-owned users, subscription plans, schedules, credits, partner agreements, cutoff rules, allocation simulations and audit events. Authoritative Swiggy cart/order state remains at Swiggy. Durable jobs for cutoff locking require an appropriate scheduler/queue and database transactions; do not rely on an in-memory timer or a Vercel function remaining alive. Future Instamart needs a separate endpoint and per-server client. Obtain permission before sending Swiggy-originated data to any analytics or AI service.

## Access and redirects

Swiggy's [developer quickstart](https://mcp.swiggy.com/builders/docs/start/developer/) says local development is self-serve; [access guidance](https://mcp.swiggy.com/builders/docs/operate/access/) explicitly distinguishes a local stub from authenticated staging once redirect details are allowlisted. Treat local development as possible with a stub, not proof of live authenticated access. Confirm staging endpoint, test account, approvals, applicable restrictions and intended multi-tenant [delegated authorization](https://mcp.swiggy.com/builders/docs/start/enterprise/delegated-auth/) with Swiggy. Production requires review and redirect allowlisting; application information includes organization, domains, selected servers, expected traffic, use case and a demo.

Choose and register exact callback URIs, for example `http://localhost:3000/api/swiggy/oauth/callback` for local development if allowed, and `https://<your-approved-production-domain>/api/swiggy/oauth/callback` for production. These are examples of application routes, not Swiggy-provided URLs. The real production domain is unknown. HTTPS and exact matching are required for production; local HTTP is documented as an exception. Register separate stable staging and preview domains if approved; avoid assuming every ephemeral Vercel preview URL is accepted. Ensure the public origin is configured per environment rather than trusting arbitrary incoming Host headers.

## Protocol and authentication

According to [protocol](https://mcp.swiggy.com/builders/docs/reference/protocol/) the endpoints are `https://mcp.swiggy.com/food`, `/im`, `/dineout`, and `/scenes`. Each is a separate MCP server using Streamable HTTP and JSON-RPC 2.0. Swiggy documents stateless JSON mode, no `Mcp-Session-Id` and no server notifications. The SDK handles initialization and protocol negotiation. Reuse a client session where the deployment model safely permits it, but Vercel instances can disappear; persist only appropriate OAuth state, reconnect when needed, and avoid a new handshake for every tool call. Verify realistic session handling and rate limits with Swiggy for serverless deployment.

[Authentication](https://mcp.swiggy.com/builders/docs/start/authenticate/) specifies OAuth 2.1 authorization code with PKCE S256, discovery and dynamic client registration (DCR). The documented base is `https://mcp.swiggy.com`; authorization endpoint `/auth/authorize`, token endpoint `/auth/token`, registration endpoint `/auth/register`, and OAuth discovery endpoints are described there. Use SDK discovery rather than guessing token or registration payloads. OTP collection belongs to Swiggy's browser UI; internal OTP endpoints are not a third-party API. There is no reason to place a token in browser JavaScript.

Implementation sequence:

1. Authenticate the user to Swiggy Daily and initiate account linking from a CSRF-protected server route. Use an SDK-compatible `OAuthClientProvider` and configure the exact callback URI and registered client metadata. Per user, persist a cryptographically random, short-lived, single-use OAuth `state` linked to the app session; persist the SDK-generated PKCE verifier securely. Verify `state`, session binding and expiration at callback and prevent replay.
2. SDK discovery/DCR and PKCE produce the authorization redirect. Redirect the browser to Swiggy, where the user consents. Handle denial and callback errors without disclosing secrets.
3. On callback, validate state before calling `transport.finishAuth(code)` with the original transaction/provider state, as described in the SDK guide. The authorization code and verifier remain server-side. Rebuild a new transport with the same persisted provider after completion; the started transport cannot be reused. Design this across separate serverless requests with durable transaction storage, and test against the exact installed SDK and Swiggy staging. Do not assume the illustrative flow below is a complete OAuth provider.
4. Store issued tokens and DCR credentials if applicable encrypted at rest, associated with the app user, with keys held in a managed KMS/secret manager. Restrict access, redact logs, support unlink/revocation and deletion, serialize concurrent refreshes, and handle refresh-token rotation atomically if issued. Never expose tokens, verifiers, codes or client secrets to the frontend, logs, repository or analytics. The docs describe access tokens; confirm refresh-token issuance, lifetime, rotation and revocation behavior with Swiggy. If refresh is unavailable or fails, prompt the user to reconnect.
5. Call `tools/list` after authentication; use each returned `inputSchema` and feature-gate missing tools. Account access can yield a subset or beta additions, so do not treat the public count as a guarantee. Validate user-facing input and use strict server-side tool allowlists and authorization checks; schema compliance alone does not authorize financial actions.

## Illustrative SDK call

The following is a server-only sketch based on Swiggy's [SDK guide](https://mcp.swiggy.com/builders/docs/build/connect-with-mcp-sdk/), not a runnable OAuth implementation. The imported provider must be implemented using the installed SDK interface, securely scoped to the authenticated user, and supplied with persistent state and tokens as above. Avoid creating a client for every request; reconnect when serverless lifecycle requires it. Confirm method signatures and pagination with the installed SDK and active server.

```ts
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { providerForUser } from './swiggy-oauth-provider'; // application code, not provided

export async function connectFood(userId: string) {
  const provider = await providerForUser(userId);
  const transport = new StreamableHTTPClientTransport(
    new URL('https://mcp.swiggy.com/food'),
    { authProvider: provider },
  );
  const client = new Client({ name: 'swiggy-daily', version: '0.1.0' });
  await client.connect(transport); // first authorization needs the callback flow
  const listed = await client.listTools(); // follow pagination if present
  return { client, tools: listed.tools };
}

// After checking the listed schema, access, and the user's request:
// const result = await client.callTool({ name: 'get_addresses', arguments: {} });
```

The sketch deliberately omits token-bearing implementation and is not authorization-ready. On initial authorization, handle `UnauthorizedError`, redirect to the provider's captured URL, then finish authorization in the callback as described above. If using a manually supplied bearer header instead of the provider, Swiggy notes that the token is captured when the transport is created; refresh and create a fresh transport on 401. Close clients when appropriate. Consult the current [SDK guide](https://mcp.swiggy.com/builders/docs/build/connect-with-mcp-sdk/) before coding.

## Results, errors and safe ordering

Prefer `structuredContent` for programmatic data, check `isError` and the documented success/error envelope, and validate payloads before use. Swiggy notes that some Dineout/Scenes results can lack structured content; in that case check for a plain-text error before handling an expected JSON envelope in content. Do not blindly parse the human-readable summary as JSON. Some payloads include fields alongside `data`; use the specific output reference. See [read tool results](https://mcp.swiggy.com/builders/docs/build/read-tool-results/).

For a user-initiated Food order, select an address, search restaurants and require current `OPEN` availability, browse paginated menu, look up item customizations, update cart only after the user chooses, then re-read the cart. Use the returned variant format and cart `valid_addons`. Warn and wait for consent before replacing an existing restaurant's cart. Fetch eligible coupons and current payment options, show current address, items, price and payment method, and obtain explicit confirmation before placing an order. The [food recipe](https://mcp.swiggy.com/builders/docs/build/recipes/order-food/) states a ₹1,000 cart cap; verify its present scope with Swiggy. Some coupon guidance mentions COD, while newer documents describe UPI and Swiggy Money; validate eligibility per actual payment method and account rather than generalizing older guidance.

UPI can return `PENDING_PAYMENT`; follow the documented [UPI flow](https://mcp.swiggy.com/builders/docs/build/recipes/pay-with-upi/), inspect payment terminal status and only confirm if needed and not already auto-confirmed. No recurring order is implied. The public catalogue does not identify a Food cancellation tool; direct users to Swiggy and confirm policy with Swiggy rather than inventing cancellation support.

For 401, refresh if supported or initiate reauthorization; do not loop. For 429, honor `Retry-After` and use capped exponential backoff with jitter for safe reads. Swiggy publishes no fixed gateway quota and says delivery tracking should be polled no more frequently than every 10 seconds. Validation and domain failures should be surfaced and corrected rather than blindly retried. For timeouts or 5xx, retry only operations proven safe; an ambiguous order, cart mutation, booking or payment requires reconciliation using cart, payment status and order history before any further action. A local idempotency key prevents duplicate submissions to our backend but does not establish upstream idempotency. See [rate limits](https://mcp.swiggy.com/builders/docs/operate/rate-limits/), [errors](https://mcp.swiggy.com/builders/docs/reference/errors/), and [production guidance](https://mcp.swiggy.com/builders/docs/build/ship-to-production/). The accessible error page is older and explicitly calls its symbolic codes planned; do not treat those as confirmed live codes.

## Privacy and deployment

Treat addresses, order contents, delivery details and opaque identifiers as sensitive. Apply least privilege, minimal retention, encrypted transport and storage, redacted logs, deletion/unlink workflows and access controls. Swiggy's [data guidance](https://mcp.swiggy.com/builders/docs/operate/data-and-compliance/) restricts Swiggy-originated data to the user's immediate task and describes additional consent for analytics/training and a DPA and transfer mechanisms for processing outside India. Confirm applicable contracts, region requirements and Vercel function/database/observability locations before production; Vercel hosting alone does not demonstrate compliance. Public docs also make claims about data residency and Swiggy's regulatory posture; obtain authoritative contractual advice for this product.

Set Vercel environment variables server-side for application origin, database connection and KMS references, separately for development, preview and production. Never use `NEXT_PUBLIC_` for secrets. Provision PostgreSQL in an agreed region, implement migrations and backups, configure a stable HTTPS callback domain, secure sessions and CSRF protection, then test with stubbed responses and, when authorized, a staging account. Demonstrate non-mutating discovery first. Do not perform a real order or payment as a smoke test without explicit user approval and authorized staging procedures. Only apply for production after security, consent, error recovery and operational reviews are complete.
