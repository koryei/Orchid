Implementation notes for this SDK package:

- client.ts: OrchidClient (Web Standards only) + SDK_ENDPOINTS manifest,
  withAbort helper and the single-flight OAuthTokenProvider (+ clientWithToken).
- mcp.ts: MCP_TOOLS (strict Zod schemas, executable handlers) + createMcpServer.
- index.ts: public re-exports of client, types and MCP server.
- test/sdk.test.ts: mock HTTP, retry, abort, path-encoding and MCP handler tests.
- test/chaos.test.ts: stateful Bun.serve chaos mock (429 Retry-After, 502/503/504,
  hangs/timeouts, aborts, malformed JSON, empty 204, query encoding).
- test/oauth.test.ts: concurrent single-flight refresh races, rotation, failures.
- bench/bench.ts: >=10,000 real SDK/MCP dispatches printing {"opsPerSec","iterations"}.

All 24 operations of the OpenAPI document are implemented in both layers.
