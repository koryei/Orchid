# apisguru-apis-aucklandmuseum.com-2.0.0-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Auckland Museum API
(v2.0.0), generated from `specs/valid/apisguru-apis-aucklandmuseum.com-2.0.0-swagger.json`.
The OpenAPI document describes 6 operations.

## Coverage

6 operations:

| Method | Path | Operation |
| --- | --- | --- |
| GET | `/id/media/{path}` | `get media` |
| GET | `/id/{identifier}` | `get subject` |
| GET | `/search/{index}/{operation}` | `get search` |
| POST | `/search/{index}/{operation}` | `post search` |
| GET | `/sparql` | `get sparql` |
| POST | `/sparql` | `post sparql` |

## Usage

```ts
import { OrchidClient, createMcpServer } from "@orchid/apisguru-apis-aucklandmuseum.com-2.0.0-swagger";

const client = new OrchidClient();
const subject = await client.getSubject({ identifier: "subject/1234", accept: "application/json" });

const server = createMcpServer(client);
const tools = server.listTools();
```

## Layout

- `src/client.ts` - SDK client, `SDK_ENDPOINTS`, `ApiError`, `fillPath`.
- `src/mcp.ts` - `MCP_TOOLS`, `MCP_SERVER`, `createMcpTools`, `createMcpServer`.
- `src/index.ts` - public re-exports.
- `test/sdk.test.ts` - mock HTTP, retry, abort, injection, and MCP handler tests.
