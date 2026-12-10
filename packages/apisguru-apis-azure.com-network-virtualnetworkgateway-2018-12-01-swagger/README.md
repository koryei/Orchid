# apisguru-apis-azure.com-network-virtualnetworkgateway-2018-12-01-swagger

Zero-dependency TypeScript SDK and semantic MCP server generated from
`specs/valid/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-12-01-swagger.json`
(Azure Network Management API, `2018-12-01`).

## Layout

| Path | Purpose |
| --- | --- |
| `src/client.ts` | `OrchidClient` (pure `fetch`/`URL`/`Headers`/`AbortController`) and `SDK_ENDPOINTS` |
| `src/mcp.ts` | Semantic MCP server with `MCP_TOOLS`, strict Zod schemas and executable handlers |
| `src/index.ts` | Public re-exports |
| `test/sdk.test.ts` | Mock HTTP, retry/backoff, validation and MCP handler tests |

## Usage

```ts
import { OrchidClient } from "./src/client";

const client = new OrchidClient({ token: process.env.AZURE_TOKEN, subscriptionId: "subid" });
const gateways = await client.virtualNetworkGatewaysList("", "rg1");
```

Every one of the 31 operations in the OpenAPI document is available both as a typed SDK method and
as an MCP tool, giving 100% endpoint parity.

## Checks

```sh
bun test
tsc --noEmit
```
