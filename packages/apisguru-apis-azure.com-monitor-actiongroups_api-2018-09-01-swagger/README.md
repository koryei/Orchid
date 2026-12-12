# @orchid/apisguru-azure-monitor-actiongroups

Zero-dependency TypeScript SDK + semantic MCP server for the Azure Monitor
Action Groups REST API (`2018-09-01`), covering all 7 operations of the
OpenAPI document.

## Layout

- `src/client.ts` — `ActionGroupsClient` built on `fetch`/`URL`/`Headers`/`AbortController`,
  retry with `Retry-After` backoff, timeouts, SSRF/path-traversal/CRLF guards, and
  the `SDK_ENDPOINTS` manifest covering 100% of the 7 OpenAPI operations.
- `src/mcp.ts` — `MCP_TOOLS`: one semantic tool per endpoint with a strict Zod
  `inputSchema` and an executable handler wired to the SDK client.
- `src/index.ts` — clean re-exports.
- `test/sdk.test.ts` — mock HTTP, retry, chaos, red-team and MCP handler tests.

## Usage

```ts
import { createClient } from "@orchid/apisguru-azure-monitor-actiongroups";

const client = createClient({ headers: { authorization: "Bearer <token>" } });
const groups = await client.listBySubscriptionId({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
```

No runtime npm dependency is required by the SDK client.
