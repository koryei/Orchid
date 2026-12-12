# orchcontent

Zero-dependency TypeScript SDK and semantic MCP server for the **Twilio Content API v1 (1.55.0)**.

Generated from `specs/valid/apisguru-apis-twilio.com-twilio_content_v1-1.55.0-openapi.json` with 100% OpenAPI
endpoint parity across both surfaces.

## Layout

- `src/client.ts` - `ContentClient` built on Web Standards (`fetch`, `URL`, `Headers`, `AbortController`),
  retries with `Retry-After` support, timeouts, optional request timeouts, and `SDK_ENDPOINTS`.
- `src/mcp.ts` - `MCP_TOOLS` with strict Zod `inputSchema` and executable handlers wired to the client.
- `src/types.ts` - Response types derived from the OpenAPI document.
- `test/sdk.test.ts` - Mock HTTP transport tests covering every operation, retries, errors and MCP handlers.

## Endpoints

The OpenAPI document defines 6 operations, and all 6 are covered by the SDK and the MCP server.

| Method | Path | Operation |
| --- | --- | --- |
| GET | `/v1/Content` | `ListContent` |
| DELETE | `/v1/Content/{Sid}` | `DeleteContent` |
| GET | `/v1/Content/{Sid}` | `FetchContent` |
| GET | `/v1/Content/{Sid}/ApprovalRequests` | `FetchApprovalFetch` |
| GET | `/v1/ContentAndApprovals` | `ListContentAndApprovals` |
| GET | `/v1/LegacyContent` | `ListLegacyContent` |

## Usage

```ts
import { ContentClient } from "./src/client";

const client = new ContentClient({
  accountSid: process.env.TWILIO_ACCOUNT_SID,
  authToken: process.env.TWILIO_AUTH_TOKEN,
});

const page = await client.listContent({ PageSize: 10 });
```

## Scripts

- `bun test test` - run the test suite.
- `tsc --noEmit -p tsconfig.json` - strict typecheck.
