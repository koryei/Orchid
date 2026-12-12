# @orchid/apisguru-apis-azure.com-consumption-2019-05-01-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Consumption
Management API, generated from
`specs/valid/apisguru-apis-azure.com-consumption-2019-05-01-swagger.json`.
The package covers all 24 operations in that document.

- `src/client.ts` — `OrchidClient` over Web Standards (`fetch`, `URL`, `Headers`,
  `AbortController`) plus the `SDK_ENDPOINTS` manifest covering 100% of the
  OpenAPI operations.
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod input schemas and executable
  handlers wired to the SDK client, plus `createMcpServer`.
- `src/index.ts` — public re-exports.
- `test/sdk.test.ts` — mock HTTP, retry, abort, path-encoding and MCP handler
  tests.

## Usage

```ts
import { OrchidClient } from "@orchid/apisguru-apis-azure.com-consumption-2019-05-01-swagger";

const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
const usage = await client.usageDetailsList({
  scope: "subscriptions/00000000-0000-0000-0000-000000000000",
  metric: "actualcost",
});
```
