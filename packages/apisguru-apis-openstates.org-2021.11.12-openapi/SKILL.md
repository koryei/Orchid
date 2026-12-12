---
name: apisguru-apis-openstates-org-2021-11-12-openapi
description: Call the Open States API v3 API (version 2021.11.12, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openstates.org-2021.11.12-openapi. Use when a task mentions Open States API v3 or operations such as billssearchbillsget, billdetailbyidbillsocdbillopenstatesbillidget, billdetailbillsjurisdictionsessionbillidget.
---

# Open States API v3

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Open States API v3 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openstates.org-2021.11.12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openstates.org-2021.11.12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `billssearchbillsget` — `GET /bills`: Bills Search
- `billdetailbyidbillsocdbillopenstatesbillidget` — `GET /bills/ocd-bill/{openstates_bill_id}`: Bill Detail By Id
- `billdetailbillsjurisdictionsessionbillidget` — `GET /bills/{jurisdiction}/{session}/{bill_id}`: Bill Detail
- `committeelistcommitteesget` — `GET /committees`: Committee List
- `committeedetailcommitteescommitteeidget` — `GET /committees/{committee_id}`: Committee Detail
- `eventlisteventsget` — `GET /events`: Event List
- `eventdetaileventseventidget` — `GET /events/{event_id}`: Event Detail
- `jurisdictionlistjurisdictionsget` — `GET /jurisdictions`: Jurisdiction List
- `jurisdictiondetailjurisdictionsjurisdictionidget` — `GET /jurisdictions/{jurisdiction_id}`: Jurisdiction Detail
- `metricsmetricsget` — `GET /metrics`: Metrics
- `peoplesearchpeopleget` — `GET /people`: People Search
- `peoplegeopeoplegeoget` — `GET /people.geo`: People Geo

## Verify

Run `bun test` inside `packages/apisguru-apis-openstates.org-2021.11.12-openapi/`.
