# apisguru-apis-rudder.example.local-17-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Rudder API v17, generated from
`specs/valid/apisguru-apis-rudder.example.local-17-openapi.json` (150 operations).

## Layout

- `src/client.ts` — `RudderClient` built on Web Standards (`fetch`, `URL`, `Headers`, `AbortController`)
  plus the `SDK_ENDPOINTS` manifest covering 100% of the OpenAPI operations.
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod input schemas and executable handlers wired to the SDK.
- `src/index.ts` — re-exports of the client and MCP server.
- `test/sdk.test.ts` — mock HTTP, retry, safety and MCP handler tests (`bun test`).

## Usage

```ts
import { RudderClient } from "@orchid/apisguru-apis-rudder.example.local-17-openapi";

const client = new RudderClient({ apiToken: process.env.RUDDER_TOKEN });

const rules = await client.call("GET", "/rules");
const detail = await client.callOperation("ruleDetails", { path: { ruleId: "id" } });
```

## Size

The minified, gzipped `src/client.ts` bundle is about 3.3 KB, well below the 15 KB budget.
