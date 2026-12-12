# @orchid/apisguru-apis-azure.com-network-bastionhost-2019-07-01-swagger

Zero-dependency TypeScript SDK and semantic MCP server generated from
`specs/valid/apisguru-apis-azure.com-network-bastionhost-2019-07-01-swagger.json`
(Azure Network Bastion Hosts, API version `2019-07-01`).

Operations: 5.

## Layout

- `src/client.ts` - SDK built on Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`),
  exporting `SDK_ENDPOINTS` and the typed `OrchidClient`.
- `src/mcp.ts` - semantic MCP server exporting `MCP_TOOLS` (strict Zod `inputSchema` + executable
  handlers) plus `createMcpTools`, `createMcpServer`, `MCP_SERVER`.
- `src/index.ts` - clean re-exports of the client, types and MCP server.
- `test/sdk.test.ts` - mock HTTP, retry, abort, injection and MCP handler tests.

## API surface (100% OpenAPI endpoint parity)

| Method | Path |
| --- | --- |
| GET | `/subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts` |
| GET | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts` |
| DELETE | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}` |
| GET | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}` |
| PUT | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}` |

## Usage

```ts
import { createClient, createMcpServer } from "@orchid/apisguru-apis-azure.com-network-bastionhost-2019-07-01-swagger";

const client = createClient({ accessToken: process.env.AZURE_TOKEN });
const hosts = await client.listBastionHosts("subscription-id");

const mcp = createMcpServer(client);
const result = await mcp.callTool("bastion_hosts_get", {
  subscriptionId: "subscription-id",
  resourceGroupName: "rg1",
  bastionHostName: "bh1",
});
```

The client retries `408/429/500/502/503/504` with `Retry-After` aware exponential backoff,
honours `AbortSignal`, rejects CRLF header injection, blocks cross-origin URLs, and follows
`x-ms-pageable` `nextLink` continuation links.
