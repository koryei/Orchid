# Zuora Billing REST API SDK & MCP server

Generated from `specs/valid/apisguru-apis-zuora.com-2021-08-20-openapi.json` (428 operations).

- `src/client.ts` — zero-dependency SDK (`fetch`/`URL`/`Headers`/`AbortController`), exports `SDK_ENDPOINTS`.
- `src/mcp.ts` — semantic MCP server, exports `MCP_TOOLS` with strict Zod schemas and handlers.
- `src/endpoints.ts` — compact `METHOD path operationId` table backing both manifests.
- `test/` — mock HTTP, retry, abort, injection, and MCP handler tests.

Manifest coverage: every `(METHOD, path)` pair in the OpenAPI document is present in both
`SDK_ENDPOINTS` and `MCP_TOOLS`.
