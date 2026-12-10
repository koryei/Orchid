# apisguru-apis-azure.com-redis-2018-03-01-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Redis Cache
management API (`RedisManagementClient`, api-version `2018-03-01`).

## SDK (`src/client.ts`)

`SDK_ENDPOINTS` lists all 26 `(METHOD, path)` operations from the OpenAPI document.
`OrchidClient` exposes one typed method per operation and uses only Web Standards
(`fetch`, `URL`, `Headers`, `AbortController`).

```ts
const client = createClient({ accessToken: token, subscriptionId });
const caches = await client.listRedis();
const rule = await client.getFirewallRule({ resourceGroupName, cacheName, ruleName });
```

Path parameter shapes:

- `CacheParams`: `{ resourceGroupName, name }`
- `FirewallRuleParams`: `{ resourceGroupName, cacheName, ruleName }`
- `LinkedServerParams`: `{ resourceGroupName, name, linkedServerName }`

## MCP server (`src/mcp.ts`)

`MCP_TOOLS` exposes one semantic tool per operation with a strict Zod `inputSchema`
and an executable `handler` wired to the SDK client. `createMcpServer(client)`
returns a server with `listTools()` and `callTool(name, input)`.

## Tests

`bun test` runs the mock HTTP suite in `test/sdk.test.ts`, covering every SDK method
group, retry/backoff behaviour, abort handling, CRLF and path-traversal hardening,
and every MCP tool family.
