---
name: apisguru-apis-googleapis-com-doubleclicksearch-v2-openapi
description: Call the Search Ads 360 API API (version v2, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi. Use when a task mentions Search Ads 360 API or operations such as doubleclicksearch.conversion.get, doubleclicksearch.reports.getIdMappingFile, doubleclicksearch.savedColumns.list.
---

# Search Ads 360 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Search Ads 360 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://doubleclicksearch.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (11)

- `doubleclicksearch.conversion.get` — `GET /doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/engine/{engineAccountId}/conversion`: Retrieves a list of conversions from a DoubleClick Search engine account.
- `doubleclicksearch.reports.getIdMappingFile` — `GET /doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/idmapping`: Downloads a csv file(encoded in UTF-8) that contains ID mappings between legacy SA360 and new SA360.
- `doubleclicksearch.savedColumns.list` — `GET /doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/savedcolumns`: Retrieve the list of saved columns for a specified advertiser.
- `doubleclicksearch.conversion.update` — `PUT /doubleclicksearch/v2/conversion`: Updates a batch of conversions in DoubleClick Search.
- `doubleclicksearch.conversion.insert` — `POST /doubleclicksearch/v2/conversion`: Inserts a batch of new conversions into DoubleClick Search.
- `doubleclicksearch.conversion.updateAvailability` — `POST /doubleclicksearch/v2/conversion/updateAvailability`: Updates the availabilities of a batch of floodlight activities in DoubleClick Search.
- `doubleclicksearch.conversion.getByCustomerId` — `GET /doubleclicksearch/v2/customer/{customerId}/conversion`: Retrieves a list of conversions from a DoubleClick Search engine account.
- `doubleclicksearch.reports.request` — `POST /doubleclicksearch/v2/reports`: Inserts a report request into the reporting system.
- `doubleclicksearch.reports.generate` — `POST /doubleclicksearch/v2/reports/generate`: Generates and returns a report immediately.
- `doubleclicksearch.reports.get` — `GET /doubleclicksearch/v2/reports/{reportId}`: Polls for the status of a report request.
- `doubleclicksearch.reports.getFile` — `GET /doubleclicksearch/v2/reports/{reportId}/files/{reportFragment}`: Downloads a report file encoded in UTF-8.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi/`.
