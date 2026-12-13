# apisguru-apis-azure.com-network-virtualnetworkgateway-2017-08-01-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Virtual Network
Gateway management API (api-version `2017-08-01`).

- `src/client.ts` - `OrchidClient` (pure `fetch`/`URL`/`Headers`/`AbortController`) plus `SDK_ENDPOINTS`.
- `src/mcp.ts` - `MCP_TOOLS` with strict Zod input schemas and executable handlers.
- `src/index.ts` - re-exports.
- `test/sdk.test.ts` - stateful mock HTTP tests for SDK methods and MCP tool handlers.

```ts
const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
const gateways = await client.virtualNetworkGatewaysList({ subscriptionId, resourceGroupName });
```

**Operations:** 23
