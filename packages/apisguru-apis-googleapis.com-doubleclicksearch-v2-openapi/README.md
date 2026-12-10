# @factory/apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Search Ads 360
(DoubleClick Search) API v2, generated from
`specs/valid/apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi.json`.

## Layout

- `src/client.ts` - `DoubleClickSearchClient` built on Web Standards (`fetch`,
  `URL`, `Headers`, `AbortController`), plus the `SDK_ENDPOINTS` manifest
  covering all 11 OpenAPI operations.
- `src/mcp.ts` - `MCP_TOOLS`, one strict-Zod-schema tool with an executable
  handler per endpoint, plus `callMcpTool` for name-based dispatch.
- `src/index.ts` - clean re-exports of the client, its types and the MCP tools.
- `test/sdk.test.ts` - stateful mock HTTP tests for SDK methods and MCP handlers.

## Usage

```ts
import { DoubleClickSearchClient, callMcpTool } from "@factory/apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi";

const client = new DoubleClickSearchClient({ accessToken: process.env.ACCESS_TOKEN });

const report = await client.generateReport({
  reportType: "keyword",
  columns: [{ columnName: "keywordText" }],
  rowCount: 100,
});

const same = await callMcpTool("reports_get", { reportId: report.id }, client);
```

## Hardening

- Path segments are validated and percent-encoded; traversal (`..`), separators
  and empty values are rejected before any request is issued.
- Header values are checked for CR/LF injection.
- `429`/`5xx` responses are retried with exponential backoff, honouring
  `Retry-After` up to 5 seconds.
- Every request supports `AbortController` timeouts and token refresh through
  `getAccessToken`.
