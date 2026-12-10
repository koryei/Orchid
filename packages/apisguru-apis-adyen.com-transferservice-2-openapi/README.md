# apisguru-apis-adyen.com-transferservice-2-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Adyen Transfers API (v2),
generated from `specs/valid/apisguru-apis-adyen.com-transferservice-2-openapi.json` (OpenAPI 3.1).

## Endpoints (100% parity)

| Method | Path               | operationId           | SDK method       | MCP tool          |
| ------ | ------------------ | --------------------- | ---------------- | ----------------- |
| GET    | `/transactions`    | `get-transactions`    | `getTransactions`| `getTransactions` |
| GET    | `/transactions/{id}` | `get-transactions-id` | `getTransaction` | `getTransaction`  |
| POST   | `/transfers`       | `post-transfers`      | `transferFunds`  | `transferFunds`   |

## SDK

```ts
import { createClient } from "./src/client";

const client = createClient({ apiKey: process.env.ADYEN_API_KEY });
const page = await client.getTransactions({
  balanceAccountId: "BAB8B2C3D4E5F6G7H8D9J6GD4",
  createdSince: "2022-03-11T00:00:00Z",
  createdUntil: "2022-03-21T00:00:00Z",
  limit: 10,
});
```

Transport is pure Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) with
retry/backoff for 429/502/503/504, `Retry-After` support, request timeouts, CRLF header
injection guards, and path segment encoding that rejects traversal.

## MCP server

`src/mcp.ts` exports `MCP_TOOLS`: strict Zod `inputSchema` plus an executable `handler`
for every endpoint, wired to the SDK client.
