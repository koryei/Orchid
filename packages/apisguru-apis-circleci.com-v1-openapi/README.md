# @orchid/apisguru-apis-circleci.com-v1-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the **CircleCI REST API v1**
(22 operations, 100% endpoint parity with the OpenAPI document).

## SDK (`src/client.ts`)

```ts
import { CircleCIClient, SDK_ENDPOINTS } from "@orchid/apisguru-apis-circleci.com-v1-openapi";

const client = new CircleCIClient({ token: process.env.CIRCLECI_TOKEN });
const me = await client.getMe();
const builds = await client.getProjectBuilds("gh", "circleci-docs", { limit: 10, filter: "failed" });
```

- Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController` (zero runtime dependencies).
- Auth is sent as the `circle-token` query parameter, per the OpenAPI `apikey` security scheme.
- Built-in retries for `429`/`502`/`503`/`504` honouring `Retry-After`, per-attempt timeouts,
  path-parameter sanitisation (traversal, CRLF and SSRF guards) and `ApiError` for non-2xx responses.

## MCP server (`src/mcp.ts`)

```ts
import { MCP_SERVER } from "@orchid/apisguru-apis-circleci.com-v1-openapi";

const result = await MCP_SERVER.callTool("get_build", { username: "gh", project: "docs", build_num: 42 });
```

`MCP_TOOLS` exposes one semantic tool per OpenAPI operation with a strict Zod `inputSchema`
and an executable handler wired to the SDK client.
