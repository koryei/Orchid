# apisguru-apis-github.com-ghes-2.21-1.1.4-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the GitHub Enterprise
Server 2.21 REST API (558 operations across 354 paths).

- `src/client.ts` — `OrchidClient` (pure `fetch`/`URL`/`Headers`/`AbortController`),
  `SDK_ENDPOINTS` covering 100% of the OpenAPI operations, retries with
  `Retry-After`, timeouts, and SSRF/CRLF hardening.
- `src/mcp.ts` — `MCP_TOOLS` / `MCP_SERVER`: one strict-Zod tool with an
  executable handler per operation.
- `src/endpoints.generated.ts` — compact endpoint table regenerated from the
  specification by `test/codegen.test.ts`.
