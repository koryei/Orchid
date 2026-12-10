# apisguru-apis-faretrotter.com-2.0-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the
[Faretrotter Travel API](https://faretrotter.com) 2.0 (Swagger 2.0 origin).

## Layout

- `src/client.ts` - `OrchidClient` built on Web Standards (`fetch`, `URL`, `Headers`,
  `AbortController`) plus the exported `SDK_ENDPOINTS` manifest covering 100% of the
  OpenAPI operations.
- `src/mcp.ts` - semantic MCP server exporting `MCP_TOOLS` (strict Zod `inputSchema`
  and an executable `handler` per endpoint).
- `src/index.ts` - clean re-exports.
- `test/sdk.test.ts` - stateful mock HTTP tests for the SDK methods, MCP handlers,
  retry/backoff, abort and header-injection guards.

## Endpoints

| Method | Path      | operationId |
| ------ | --------- | ----------- |
| GET    | `/places` | `GET_places` |
| GET    | `/routes` | `GET_routes` |

## Usage

```ts
import { OrchidClient } from "@orchid/apisguru-apis-faretrotter.com-2.0-swagger";

const client = new OrchidClient({ apiKey: process.env.FARETROTTER_API_KEY });
const routes = await client.getRoutes({
  origin_lat: 52.52,
  origin_lng: 13.405,
  destination_lat: 48.137,
  destination_lng: 11.575,
});
```

Authentication uses the `ApiKeyAuth` header; when the base URL contains the
`{apikey}` server template variable it is substituted instead.
