# apisguru-apis-sportsdata.io-nfl-v3-stats-1.0-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the SportsDataIO
**NFL v3 Stats** API, generated from
`specs/valid/apisguru-apis-sportsdata.io-nfl-v3-stats-1.0-openapi.json`.

The OpenAPI document describes 76 operations, and all 76 are covered in both the
SDK and the MCP server.

- `src/client.ts` - `NflStatsClient` built on `fetch`/`URL`/`Headers`/`AbortController`
  with retry/backoff, timeouts and abort support. Exports `SDK_ENDPOINTS` covering
  every `(METHOD, path)` in the OpenAPI document.
- `src/mcp.ts` - `MCP_TOOLS`: one semantic MCP tool per OpenAPI operation with a
  strict Zod `inputSchema` and an executable handler wired to the SDK client.
- `src/index.ts` - re-exports of the client, types and MCP server.
- `test/sdk.test.ts` - mock HTTP tests for transport behaviour, endpoint parity and
  MCP tool handlers.

## Usage

```ts
import { createClient } from "./src/index";

const client = createClient({ apiKey: process.env.SUBSCRIPTION_KEY });

const teams = await client.teams();
const week = await client.scoresByWeek("2023REG", "5");
```

Every operation takes the `{format}` path parameter (`JSON` by default; `XML` is
also accepted by the upstream API) and returns the parsed response body.
