# apisguru-apis-lotadata.com-2.0.0-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the LotaData API
(OpenAPI 3.0.0, `2.0.0`), generated from
`specs/valid/apisguru-apis-lotadata.com-2.0.0-swagger.json`.

## Endpoints (100% parity)

| Method | Path          | SDK method     | MCP tool        |
| ------ | ------------- | -------------- | --------------- |
| GET    | `/events`     | `searchEvents` | `search_events` |
| GET    | `/events/{id}`| `getEvent`     | `get_event`     |
| GET    | `/places`     | `searchPlaces` | `search_places` |
| GET    | `/places/{id}`| `getPlace`     | `get_place`     |

## Usage

```ts
import { OrchidClient } from "./src/client";

const client = new OrchidClient({ apiKey: "..." });
const places = await client.searchPlaces({ category: ["restaurant"], limit: 5 });
```

```ts
import { createMcpServer } from "./src/mcp";
import { OrchidClient } from "./src/client";

const server = createMcpServer(new OrchidClient({ apiKey: "..." }));
const result = await server.callTool("search_events", { q: "jazz", center: "40.7,-74.0" });
```

Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`, `AbortController`.
`zod` is used exclusively for the MCP tool input schemas.

## Scripts

- `bun test` — mock HTTP, retry, abort and MCP handler tests.
- `tsc --noEmit` — strict typecheck against `tsconfig.base.json`.
