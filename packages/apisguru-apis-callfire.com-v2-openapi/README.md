# apisguru-apis-callfire.com-v2-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the CallFire API v2.

- `src/client.ts` — `CallfireClient`, `SDK_ENDPOINTS` (122 operations, 100% OpenAPI parity), retry/backoff, basic auth, SSRF and CRLF guards.
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod input schemas and executable handlers wired to the SDK.
- `src/index.ts` — re-exports.
- `test/sdk.test.ts` — mock HTTP, parity, retry, auth, and MCP handler tests.
