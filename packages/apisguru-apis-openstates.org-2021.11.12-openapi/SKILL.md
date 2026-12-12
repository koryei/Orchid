---
name: apisguru-apis-openstates-org-2021-11-12-openapi
description: Call the Open States API v3 (version 2021.11.12, 12 GET operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openstates.org-2021.11.12-openapi. Use when a task mentions Open States legislative data, or operations such as bills_search_bills_get, bill_detail_bills__jurisdiction___session___bill_id__get or people_geo_people_geo_get.
---

# Open States API v3

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need public US legislative data and want a typed,
dependency-free client or ready-made MCP tools instead of writing HTTP calls by
hand.

Trigger phrases that should bring you here:

- "Find the North Carolina bill about ..." / "search bills by subject" →
  `searchBills` (`bills_search`, `GET /bills`).
- "Show me bill ocd-bill/..." → `getBillById` (`bill_detail_by_id`,
  `GET /bills/ocd-bill/{openstates_bill_id}`).
- "What happened to HB 1105 in the 2019 session?" → `getBill` (`bill_detail`,
  `GET /bills/{jurisdiction}/{session}/{bill_id}`).
- "List committees in the upper chamber" → `listCommittees` (`committee_list`,
  `GET /committees`).
- "Details of committee ocd-organization/..." → `getCommittee`
  (`committee_detail`, `GET /committees/{committee_id}`).
- "Which hearings are scheduled this month?" → `listEvents` (`event_list`,
  `GET /events`).
- "Details of event ocd-event/..." → `getEvent` (`event_detail`,
  `GET /events/{event_id}`).
- "Which states does Open States cover?" → `listJurisdictions`
  (`jurisdiction_list`, `GET /jurisdictions`).
- "Tell me about North Carolina's legislature" → `getJurisdiction`
  (`jurisdiction_detail`, `GET /jurisdictions/{jurisdiction_id}`).
- "Who represents 35.78, -78.64?" → `getPeopleByGeo` (`people_geo`,
  `GET /people.geo`).
- "Find senator Angela Augusta" / "list people by district" → `searchPeople`
  (`people_search`, `GET /people`).
- "Is the Open States API healthy?" → `getMetrics` (`metrics`, `GET /metrics`).

Do not use it for writing or amending bills: the API is read-only and every
operation is a `GET`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openstates.org-2021.11.12-openapi/src/client.ts`.
   `new OpenStatesClient({ apiKey })` (or `createClient`) builds it, and
   `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openstates.org-2021.11.12-openapi/src/mcp.ts`.
   `MCP_TOOLS` has one tool per operation with a strict Zod input schema;
   `callTool(name, input)` runs one.
3. Base URL: `https://v3.openstates.org` by default; pass `baseUrl` to change it.
   The OpenAPI document itself declares no server URL.
4. Authentication: none required by the document. An optional key goes in the
   `x-api-key` header (`apiKey` option) or the `apikey` query parameter.

## Operations (12)

- `bills_search` (`bills_search_bills_get`) — `GET /bills`: Bills Search
- `bill_detail_by_id` (`bill_detail_by_id_bills_ocd_bill__openstates_bill_id__get`) — `GET /bills/ocd-bill/{openstates_bill_id}`: Bill Detail By Id
- `bill_detail` (`bill_detail_bills__jurisdiction___session___bill_id__get`) — `GET /bills/{jurisdiction}/{session}/{bill_id}`: Bill Detail
- `committee_list` (`committee_list_committees_get`) — `GET /committees`: Committee List
- `committee_detail` (`committee_detail_committees__committee_id__get`) — `GET /committees/{committee_id}`: Committee Detail
- `event_list` (`event_list_events_get`) — `GET /events`: Event List
- `event_detail` (`event_detail_events__event_id__get`) — `GET /events/{event_id}`: Event Detail
- `jurisdiction_list` (`jurisdiction_list_jurisdictions_get`) — `GET /jurisdictions`: Jurisdiction List
- `jurisdiction_detail` (`jurisdiction_detail_jurisdictions__jurisdiction_id__get`) — `GET /jurisdictions/{jurisdiction_id}`: Jurisdiction Detail
- `metrics` (`metrics_metrics_get`) — `GET /metrics`: Metrics (plain Prometheus text)
- `people_search` (`people_search_people_get`) — `GET /people`: People Search
- `people_geo` (`people_geo_people_geo_get`) — `GET /people.geo`: People Geo (needs `lat` and `lng`)

## Verify

Run `bun test` inside `packages/apisguru-apis-openstates.org-2021.11.12-openapi/`.
