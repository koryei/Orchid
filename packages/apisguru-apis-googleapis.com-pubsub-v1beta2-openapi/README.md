# apisguru-apis-googleapis.com-pubsub-v1beta2-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Google Cloud
Pub/Sub API v1beta2 (`https://pubsub.googleapis.com`).

## Layout

- `src/client.ts` — `PubSubClient` built on `fetch`/`URL`/`Headers`/`AbortController`
  with timeouts, retry/backoff on `429`/`502`/`503`/`504`, `Retry-After` support and
  an exported `SDK_ENDPOINTS` manifest covering all 16 operations of the spec.
- `src/mcp.ts` — `MCP_TOOLS`, one strict-Zod tool per operation with an executable
  handler wired to the SDK client, plus `listTools`, `findTool` and `callTool`.
- `src/index.ts` — re-exports of the client, types and MCP server.
- `test/sdk.test.ts` — mock HTTP tests for the SDK and the MCP tool layer.

## Usage

```ts
import { createClient, callTool } from "./src";

const client = createClient({ headers: { Authorization: "Bearer <token>" } });
const topic = await client.getTopic("projects/demo/topics/orders");
const published = await callTool(
  "publish",
  { topic: "projects/demo/topics/orders", messages: [{ data: "aGVsbG8=" }] },
  client
);
```
