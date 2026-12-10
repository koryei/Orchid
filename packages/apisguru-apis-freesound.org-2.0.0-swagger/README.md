# apisguru-apis-freesound.org-2.0.0-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Freesound API v2 (2.0.0),
generated from `specs/valid/apisguru-apis-freesound.org-2.0.0-swagger.json`.

## Coverage

| Method | Path | Operation |
| --- | --- | --- |
| GET | `/search/text` | `searchText` |
| GET | `/sounds/{soundId}` | `getSoundById` |

## Usage

```ts
import { OrchidClient, createMcpServer } from "@orchid/apisguru-apis-freesound.org-2.0.0-swagger";

const client = new OrchidClient({ headers: { Authorization: "Token <api-token>" } });
const page = await client.searchText({ query: "rain", sort: "rating_desc", pageSize: 25 });
const sound = await client.getSoundById({ soundId: 1234 });

const server = createMcpServer(client);
const tools = server.listTools();
```

## Layout

- `src/client.ts` - SDK client, `SDK_ENDPOINTS`, `ApiError`, `fillPath`.
- `src/mcp.ts` - `MCP_TOOLS`, `MCP_SERVER`, `createMcpTools`, `createMcpServer`.
- `src/index.ts` - public re-exports.
- `test/sdk.test.ts` - mock HTTP, retry, abort, injection, and MCP handler tests.
