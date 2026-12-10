# apisguru-apis-googleapis.com-serviceusage-v1-openapi

Zero-dependency TypeScript SDK plus a semantic MCP server for the
Google Service Usage API v1 (`https://serviceusage.googleapis.com`).

Every one of the nine `(METHOD, path)` operations in
`specs/valid/apisguru-apis-googleapis.com-serviceusage-v1-openapi.json` is exposed in both
`SDK_ENDPOINTS` (`src/client.ts`) and `MCP_TOOLS` (`src/mcp.ts`).

- `GET    /v1/operations` — list long-running operations
- `DELETE /v1/{name}` — delete an operation
- `GET    /v1/{name}` — get a service's configuration and state
- `POST   /v1/{name}:cancel` — cancel an operation
- `POST   /v1/{name}:disable` — disable a service
- `POST   /v1/{name}:enable` — enable a service
- `GET    /v1/{parent}/services` — list services for a project
- `POST   /v1/{parent}/services:batchEnable` — atomically enable services
- `GET    /v1/{parent}/services:batchGet` — fetch services by name

The client uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`),
retries `429/502/503/504` with `Retry-After` backoff, and blocks CRLF injection,
path traversal and cross-origin (SSRF) URL construction.
