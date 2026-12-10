# @orchid/apisguru-apis-github.com-github.ae-1.1.4-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the GitHub AE REST API
(`apisguru` spec `github.com/github.ae` `1.1.4`, OpenAPI 3.0.3, 659 operations).

## Install

```sh
bun install
```

## SDK usage

```ts
import { createClient } from "./src/index";

const github = createClient({ token: process.env.GITHUB_TOKEN });
const { data } = await github.call("repos/get", { params: { owner: "octo-org", repo: "octo-repo" } });
```

Every operation is addressed by its OpenAPI `operationId`. `SDK_ENDPOINTS` lists all
`{ method, path, operationId }` triples that the client can dispatch.

Client options (`ClientConfig`):

| option | default | description |
| --- | --- | --- |
| `baseUrl` | `https://github.com` | API root; self-hosted roots look like `https://HOSTNAME/api/v3` |
| `token` | `""` | Sent as `authorization: Bearer <token>` when set |
| `headers` | `{}` | Extra default headers |
| `fetch` | global `fetch` | Transport override (used by the mock tests) |
| `timeoutMs` | `0` | Per-request timeout, `0` disables it |

`client.request(endpoint, options)` accepts `params` (path template values, URI-encoded),
`query`, `body` (JSON encoded), `headers`, `signal` and `timeoutMs`. Non-2xx responses
throw `ApiError` with `status`, `message` and the decoded `data`.

The SDK uses only Web Standards: `fetch`, `URL`, `Headers`, `Response`, `AbortController`
and `setTimeout`. There are no runtime dependencies.

## MCP server

`MCP_TOOLS` exposes one tool per operation with a strict Zod `inputSchema`
(`{ params?, query?, body?, headers? }`, unknown keys rejected) and an executable
`handler` wired to the SDK client.

```ts
import { callTool, listTools } from "./src/index";

const tools = listTools();
const result = await callTool("users_get_by_username", { params: { username: "octocat" } });
```

## Layout

- `src/endpoints.ts` - endpoint table generated from the OpenAPI description
- `src/client.ts` - SDK client, `SDK_ENDPOINTS`, `ApiError`, path/query helpers
- `src/mcp.ts` - `MCP_TOOLS`, `createMcpTools`, `callTool`, `listTools`
- `src/index.ts` - public re-exports
- `test/` - mock HTTP, manifest parity and MCP handler tests
- `scripts/write-api-md.ts` - prints a markdown table of every operation to stdout

## Scripts

```sh
bun test        # test suite
tsc --noEmit    # strict typecheck
```
