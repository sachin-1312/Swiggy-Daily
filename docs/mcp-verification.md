# Swiggy Food MCP verification

| Check | Result |
| --- | --- |
| Codex session tool inventory | No Swiggy tool namespace exposed. |
| Local `codex mcp list` | No Swiggy server entry returned. The CLI listed unrelated Codex connectors. |
| Public Food MCP transport diagnostic | On 21 December 2026, an unauthenticated JSON-RPC `initialize` POST to `https://mcp.swiggy.com/food` returned HTTP 401. |
| Authenticated `tools/list`, restaurant search and menu | Unverified. No eligible connector session or approved runtime authorization was available. |
| Runtime fixture search and menu | Local application routes use an explicit fixture environment and record redacted request metadata. |
| Commerce effects | The application gateway's allowlist contains read operations only. Subscription checkout and fulfillment are local PostgreSQL simulations. |

The runtime requests `tools/list` after SDK connection, validates arguments against the advertised input schema, and calls only the enabled Food read tool. Expected output fields are validated before mapping. The app audits result metadata, with a separate environment label for fixtures, staging and authorized reads. Runtime OAuth and connected payload mapping still need an end-to-end test against an approved account.

To complete that test, provision an approved test principal and exact callback through Swiggy, set the app's approved URL and encrypted OAuth configuration, then use the Food panel to authorize. Search using a permitted pickup location and open a result's menu. Capture the timestamp, tool, environment, outcome and result count from the admin trace. Preserve Swiggy access boundaries and keep account credentials out of the project.

Sources: [documentation index](https://mcp.swiggy.com/builders/llms.txt), [protocol](https://mcp.swiggy.com/builders/docs/reference/protocol/), [authentication](https://mcp.swiggy.com/builders/docs/start/authenticate/), [SDK setup](https://mcp.swiggy.com/builders/docs/build/connect-with-mcp-sdk/), [restaurant search](https://mcp.swiggy.com/builders/docs/reference/food/search_restaurants/), [restaurant menu](https://mcp.swiggy.com/builders/docs/reference/food/get_restaurant_menu/), [dish search](https://mcp.swiggy.com/builders/docs/reference/food/search_menu/), [access](https://mcp.swiggy.com/builders/docs/operate/access/), [rate limits](https://mcp.swiggy.com/builders/docs/operate/rate-limits/), [errors](https://mcp.swiggy.com/builders/docs/reference/errors/).

