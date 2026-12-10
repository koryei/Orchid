# apisguru-apis-telnyx.com-2.0.0-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Telnyx API, generated from
`specs/valid/apisguru-apis-telnyx.com-2.0.0-openapi.json` (361 operations).

## Usage

```ts
import { OrchidClient } from "@orchid/apisguru-apis-telnyx.com-2.0.0-openapi";

const client = new OrchidClient({ apiKey: process.env.TELNYX_API_KEY });
const balance = await client.call("getUserBalance");

const address = await client.call("getAddress", { pathParams: { id: "42" } });
const numbers = await client.call("listAvailablePhoneNumbers", {
  query: { "filter[country_code]": "US", "filter[features]": ["voice", "sms"] },
});

const created = await client.call("createBillingGroup", { body: { name: "group" } });
```

`SDK_ENDPOINTS` enumerates every `(METHOD, path, operationId)` of the API and `MCP_TOOLS`
exposes the same operations as MCP tools with strict Zod input schemas and executable handlers.

## Scripts

- `bun test` — unit, mock-HTTP and OpenAPI parity tests
- `tsc --noEmit` — strict typecheck
