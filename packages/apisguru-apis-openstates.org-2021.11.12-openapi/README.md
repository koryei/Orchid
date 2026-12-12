# Open States API v3

<!-- orchid-docs: polished -->

[Open States](https://openstates.org/) collects public legislative data from US
states and publishes it as an API. This package is a small, typed client for
version 2021.11.12 of that API, plus an MCP (Model Context Protocol) server that
exposes the same operations as tools an AI assistant can call.

| | |
|---|---|
| **Package** | `@orchid/apisguru-apis-openstates.org-2021.11.12-openapi` |
| **API version** | 2021.11.12 |
| **Operations** | 12, all `GET` |
| **Default base URL** | `https://v3.openstates.org` |
| **Authentication** | optional API key, sent as the `x-api-key` header |

The OpenAPI document declares no server URL, so the SDK falls back to
`https://v3.openstates.org`. Pass `baseUrl` to `OpenStatesClient` to use another
host. The API also accepts a key as the `apikey` query parameter; both forms are
optional in the document.

## What is in this package

- `src/client.ts` — the zero-dependency SDK. It uses only web standards
  (`fetch`, `URL`, `Headers`, `AbortController`). It exports `OpenStatesClient`,
  the `createClient` factory, `SDK_ENDPOINTS` (one entry per operation) and the
  TypeScript types for every request and response.
- `src/mcp.ts` — the MCP server. It exports `MCP_TOOLS`, `MCP_SERVER`,
  `createMcpTools` and `createMcpServer`. Each tool has a strict
  [Zod](https://zod.dev/) input schema and a handler that calls the SDK.
- `src/index.ts` — re-exports both.
- `test/sdk.test.ts` and `test/redteam.test.ts` — tests against a mock HTTP
  server, including hostile-input cases.

## Quick start

```ts
import { ApiError, OpenStatesClient, createMcpServer } from "@orchid/apisguru-apis-openstates.org-2021.11.12-openapi";

const client = new OpenStatesClient({ apiKey: process.env["OPENSTATES_API_KEY"] });

// GET /bills: search bills by jurisdiction, subject or full text.
const bills = await client.searchBills({
  jurisdiction: "North Carolina",
  q: "scorpion",
  include: ["sponsorships"],
  per_page: 5,
});

for (const bill of bills.results) {
  console.log(bill.identifier, bill.title);
}
console.log("matched " + bills.pagination.total_items + " bills");

// GET /people.geo: who represents a point on the map?
const people = await client.getPeopleByGeo({ lat: 35.7796, lng: -78.6382 });
console.log(people.results.map((person) => person.name).join(", "));

// The same operations are available as MCP tools.
const server = createMcpServer(client);
const toolResult = await server.callTool("committee_list", {
  jurisdiction: "North Carolina",
  chamber: "upper",
});
console.log(toolResult.content[0]?.text);

try {
  await client.getBill("North Carolina", "2019", "HB 1105");
} catch (error) {
  if (error instanceof ApiError) {
    console.error(error.status, error.body);
  }
}
```

## Operations (12)

Every operation is a `GET`. The SDK method and the MCP tool are two names for the
same call.

| Path | SDK method | MCP tool |
|---|---|---|
| `/bills` | `searchBills` | `bills_search` |
| `/bills/ocd-bill/{openstates_bill_id}` | `getBillById` | `bill_detail_by_id` |
| `/bills/{jurisdiction}/{session}/{bill_id}` | `getBill` | `bill_detail` |
| `/committees` | `listCommittees` | `committee_list` |
| `/committees/{committee_id}` | `getCommittee` | `committee_detail` |
| `/events` | `listEvents` | `event_list` |
| `/events/{event_id}` | `getEvent` | `event_detail` |
| `/jurisdictions` | `listJurisdictions` | `jurisdiction_list` |
| `/jurisdictions/{jurisdiction_id}` | `getJurisdiction` | `jurisdiction_detail` |
| `/metrics` | `getMetrics` | `metrics` |
| `/people` | `searchPeople` | `people_search` |
| `/people.geo` | `getPeopleByGeo` | `people_geo` |

`getMetrics` returns the raw Prometheus text payload as a `string`; every other
method returns parsed JSON. `getPeopleByGeo` requires `lat` and `lng`.

## Errors, retries and limits

- Non-2xx responses throw `ApiError`, which carries `status` and the parsed
  `body`. The API key is redacted from the message.
- 429, 502, 503 and 504 responses, and network failures, are retried. The
  defaults are 2 retries, a 50 ms base delay (doubled per attempt) and a 15 s
  timeout per attempt. `Retry-After` is honoured, capped at 2 s.
- Path parameters are checked before the request: empty values, `..`,
  backslashes, encoded separators and control characters are rejected.
- Response bodies over 5 MiB are rejected. All of these limits can be changed
  through `ClientOptions`.

## Check it yourself

From this folder, run `bun test` for the tests and `bun run typecheck` (or
`tsc --noEmit`) for the strict TypeScript check.

See also: [`SKILL.md`](SKILL.md) (a short guide for AI assistants) and the
[package catalog](../../CATALOG.md).
