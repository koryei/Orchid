Implementation notes for this SDK package:

- client.ts: OrchidClient (Web Standards only) + SDK_ENDPOINTS manifest.
- mcp.ts: MCP_TOOLS (strict Zod schemas, executable handlers) + createMcpServer.
- index.ts: public re-exports of client, types and MCP server.
- test/sdk.test.ts: mock HTTP, retry, abort, path-encoding and MCP handler tests.

All 24 operations of the OpenAPI document are implemented in both layers.
