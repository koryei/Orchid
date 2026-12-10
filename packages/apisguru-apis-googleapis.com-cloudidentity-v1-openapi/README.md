# apisguru-apis-googleapis.com-cloudidentity-v1-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the
[Google Cloud Identity API v1](https://cloud.google.com/identity/), generated
from `specs/valid/apisguru-apis-googleapis.com-cloudidentity-v1-openapi.json`.

## Layout

- `src/client.ts` — `CloudIdentityClient` (pure `fetch`/`URL`/`Headers`/`AbortController`),
  `SDK_ENDPOINTS` manifest covering all 35 `(METHOD, path)` operations, and
  `buildUrl` with path-traversal / CRLF / SSRF hardening.
- `src/mcp.ts` — `MCP_TOOLS`, one semantic tool per endpoint with strict Zod
  `inputSchema` and an executable `handler`, plus `MCP_TOOLS_BY_NAME` and
  `callMcpTool`.
- `src/types.ts` — hand-written resource interfaces for the API domain.
- `src/index.ts` — clean re-exports of the SDK, MCP surface and types.
- `test/sdk.test.ts` — stateful mock HTTP tests for transport, retries, error
  mapping, URL building and MCP handlers.

## Usage

```ts
import { CloudIdentityClient } from "./src/client";

const client = new CloudIdentityClient({ token: process.env.GOOGLE_ACCESS_TOKEN });
const groups = await client.listGroups({ parent: "customers/C0123abc", view: "BASIC" });
const memberships = await client.listMemberships("groups/abc123");
```

Every list endpoint accepts the documented paging parameters; pass the
`nextPageToken` of a response back as `pageToken` to fetch the next page.
