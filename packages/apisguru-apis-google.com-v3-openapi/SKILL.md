---
name: apisguru-apis-google-com-v3-openapi
description: Call the Travel Partner API API (version v3, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-google.com-v3-openapi. Use when a task mentions Travel Partner API or operations such as travelpartner.accounts.hotels.setLiveOnGoogle, travelpartner.accounts.reconciliationReports.get, travelpartner.accounts.accountLinks.delete.
---

# Travel Partner API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Travel Partner API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-google.com-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-google.com-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://travelpartner.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (23)

- `travelpartner.accounts.hotels.setLiveOnGoogle` — `POST /v3/{account}/hotels:setLiveOnGoogle`: Collection-level custom method to update the Live on Google status for multiple properties.
- `travelpartner.accounts.reconciliationReports.get` — `GET /v3/{name}`: Returns a reconciliation report.
- `travelpartner.accounts.accountLinks.delete` — `DELETE /v3/{name}`: Deletes an account link.
- `travelpartner.accounts.brands.patch` — `PATCH /v3/{name}`: Updates a brand.
- `travelpartner.accounts.freeBookingLinksReportViews.query` — `GET /v3/{name}/freeBookingLinksReportViews:query`: DEPRECATED: Use PropertyPerformanceReportService.QueryPropertyPerformanceReport, which also has…
- `travelpartner.accounts.participationReportViews.query` — `GET /v3/{name}/participationReportViews:query`: Provides the ability to query (get, filter, and segment) a participation report for a particular…
- `travelpartner.accounts.propertyPerformanceReportViews.query` — `GET /v3/{name}/propertyPerformanceReportViews:query`: Provides the ability to query (get, filter, and segment) a property performance links report for a…
- `travelpartner.accounts.accountLinks.list` — `GET /v3/{parent}/accountLinks`: Returns the account links for a Hotel Center account.
- `travelpartner.accounts.accountLinks.create` — `POST /v3/{parent}/accountLinks`: Creates a new account link between a Hotel Center account and a Google Ads account.
- `travelpartner.accounts.brands.list` — `GET /v3/{parent}/brands`: Returns the brands for a partner account.
- `travelpartner.accounts.brands.create` — `POST /v3/{parent}/brands`: Creates a new brand.
- `travelpartner.accounts.hotelViews.list` — `GET /v3/{parent}/hotelViews`: Returns the list of hotel views.
- `travelpartner.accounts.hotelViews.summarize` — `GET /v3/{parent}/hotelViews:summarize`: Returns summarized information about hotels.
- `travelpartner.accounts.icons.list` — `GET /v3/{parent}/icons`: Returns the Icons for a partner account.
- `travelpartner.accounts.icons.create` — `POST /v3/{parent}/icons`: Uploads a new icon and starts its review process.
- `travelpartner.accounts.listings.verify` — `POST /v3/{parent}/listings:verify`: returns verified listings with data issues and serving eligibilities
- `travelpartner.accounts.priceAccuracyViews.list` — `GET /v3/{parent}/priceAccuracyViews`: Lists the available price accuracy views.
- `travelpartner.accounts.priceAccuracyViews.summarize` — `GET /v3/{parent}/priceAccuracyViews:summarize`: Returns the price accuracy summary.
- `travelpartner.accounts.priceCoverageViews.list` — `GET /v3/{parent}/priceCoverageViews`: Returns the entire price coverage history.
- `travelpartner.accounts.priceCoverageViews.getLatest` — `GET /v3/{parent}/priceCoverageViews:latest`: Returns the latest price coverage view in full detail.
- `travelpartner.accounts.reconciliationReports.list` — `GET /v3/{parent}/reconciliationReports`: Returns a list of the names of created reconciliation reports.
- `travelpartner.accounts.reconciliationReports.create` — `POST /v3/{parent}/reconciliationReports`: Creates a reconciliation report and uploads it to Google.
- `travelpartner.accounts.reconciliationReports.validate` — `POST /v3/{parent}/reconciliationReports:validate`: Validates a reconciliation report.

## Verify

Run `bun test` inside `packages/apisguru-apis-google.com-v3-openapi/`.
