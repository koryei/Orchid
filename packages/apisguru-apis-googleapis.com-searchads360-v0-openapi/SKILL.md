---
name: apisguru-apis-googleapis-com-searchads360-v0-openapi
description: Call the Search Ads 360 Reporting API API (version v0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-searchads360-v0-openapi. Use when a task mentions Search Ads 360 Reporting API or operations such as searchads360.customers.customColumns.list, searchads360.customers.searchAds360.search, searchads360.customers.listAccessibleCustomers.
---

# Search Ads 360 Reporting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Search Ads 360 Reporting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-searchads360-v0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-searchads360-v0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://searchads360.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `searchads360.customers.customColumns.list` — `GET /v0/customers/{customerId}/customColumns`: Returns all the custom columns associated with the customer in full detail.
- `searchads360.customers.searchAds360.search` — `POST /v0/customers/{customerId}/searchAds360:search`: Returns all rows that match the search query.
- `searchads360.customers.listAccessibleCustomers` — `GET /v0/customers:listAccessibleCustomers`: Returns resource names of customers directly accessible by the user authenticating the call.
- `searchads360.searchAds360Fields.search` — `POST /v0/searchAds360Fields:search`: Returns all fields that match the search query.
- `searchads360.searchAds360Fields.get` — `GET /v0/{resourceName}`: Returns just the requested field.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-searchads360-v0-openapi/`.
