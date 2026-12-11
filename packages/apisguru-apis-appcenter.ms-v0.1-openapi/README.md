# @orchid/apisguru-apis-appcenter.ms-v0.1-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the
[App Center API](https://api.appcenter.ms), generated from
`specs/valid/apisguru-apis-appcenter.ms-v0.1-openapi.json`.

- **352 OpenAPI operations** covered with 100% parity in both the SDK and the MCP server.
- SDK gzipped bundle: **~6 KB** (limit: 15 KB).

## Layout

| File | Purpose |
| --- | --- |
| `src/endpoints.ts` | `SDK_ENDPOINTS` manifest (`method`, `path`, `operationId`) |
| `src/client.ts` | `OrchidClient` using only `fetch`, `URL`, `Headers`, `AbortController` |
| `src/mcp.ts` | `MCP_TOOLS`: one Zod-validated, executable MCP tool per operation |
| `src/index.ts` | Public re-exports |
| `test/` | Mock HTTP, retry, red-team and spec-parity tests |
| `endpoints.generated.txt` | Readable `METHOD path operationId` index of the manifest |

## Usage

```ts
import { OrchidClient, createMcpServer } from "@orchid/apisguru-apis-appcenter.ms-v0.1-openapi";

const client = new OrchidClient({ apiToken: process.env.APPCENTER_TOKEN });
const apps = await client.request("GET", "/v0.1/apps", {}, { query: { $orderBy: "name" } });

const server = createMcpServer(client);
const result = await server.callTool("apps_list", {});
```

Path parameters are supplied by name and are URL-encoded per segment; values
containing `/`, `\` or `..` are rejected. Requests are pinned to the configured
origin, and CRLF sequences in header values are refused.

## Checks

```sh
bun test                       # package tests
tsc --noEmit -p tsconfig.json   # strict typecheck
```
