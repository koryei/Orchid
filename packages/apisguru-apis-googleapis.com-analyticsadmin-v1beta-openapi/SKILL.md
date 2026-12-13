---
name: apisguru-apis-googleapis-com-analyticsadmin-v1beta-openapi
description: Call the Google Analytics Admin API API (version v1beta, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-analyticsadmin-v1beta-openapi. Use when a task mentions Google Analytics Admin API or operations such as analyticsadmin.accountSummaries.list, analyticsadmin.accounts.list, analyticsadmin.accounts.provisionAccountTicket.
---

# Google Analytics Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Analytics Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-analyticsadmin-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-analyticsadmin-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://analyticsadmin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 26 shown)

- `analyticsadmin.accountSummaries.list` — `GET /v1beta/accountSummaries`: Returns summaries of all accounts accessible by the caller.
- `analyticsadmin.accounts.list` — `GET /v1beta/accounts`: Returns all accounts accessible by the caller.
- `analyticsadmin.accounts.provisionAccountTicket` — `POST /v1beta/accounts:provisionAccountTicket`: Requests a ticket for creating an account.
- `analyticsadmin.properties.list` — `GET /v1beta/properties`: Returns child Properties under the specified parent Account.
- `analyticsadmin.properties.create` — `POST /v1beta/properties`: Creates an "GA4" property with the specified location and attributes.
- `analyticsadmin.accounts.searchChangeHistoryEvents` — `POST /v1beta/{account}:searchChangeHistoryEvents`: Searches through all changes to an account or its children given the specified set of filters.
- `analyticsadmin.properties.runAccessReport` — `POST /v1beta/{entity}:runAccessReport`: Returns a customized report of data access records.
- `analyticsadmin.properties.dataStreams.measurementProtocolSecrets.get` — `GET /v1beta/{name}`: Lookup for a single "GA4" MeasurementProtocolSecret.
- `analyticsadmin.properties.googleAdsLinks.delete` — `DELETE /v1beta/{name}`: Deletes a GoogleAdsLink on a property
- `analyticsadmin.properties.googleAdsLinks.patch` — `PATCH /v1beta/{name}`: Updates a GoogleAdsLink on a property
- `analyticsadmin.properties.customMetrics.archive` — `POST /v1beta/{name}:archive`: Archives a CustomMetric on a property.
- `analyticsadmin.properties.conversionEvents.list` — `GET /v1beta/{parent}/conversionEvents`: Returns a list of conversion events in the specified parent property.
- `analyticsadmin.properties.conversionEvents.create` — `POST /v1beta/{parent}/conversionEvents`: Creates a conversion event with the specified attributes.
- `analyticsadmin.properties.customDimensions.list` — `GET /v1beta/{parent}/customDimensions`: Lists CustomDimensions on a property.
- `analyticsadmin.properties.customDimensions.create` — `POST /v1beta/{parent}/customDimensions`: Creates a CustomDimension.
- `analyticsadmin.properties.customMetrics.list` — `GET /v1beta/{parent}/customMetrics`: Lists CustomMetrics on a property.
- `analyticsadmin.properties.customMetrics.create` — `POST /v1beta/{parent}/customMetrics`: Creates a CustomMetric.
- `analyticsadmin.properties.dataStreams.list` — `GET /v1beta/{parent}/dataStreams`: Lists DataStreams on a property.
- `analyticsadmin.properties.dataStreams.create` — `POST /v1beta/{parent}/dataStreams`: Creates a DataStream.
- `analyticsadmin.properties.firebaseLinks.list` — `GET /v1beta/{parent}/firebaseLinks`: Lists FirebaseLinks on a property.
- `analyticsadmin.properties.firebaseLinks.create` — `POST /v1beta/{parent}/firebaseLinks`: Creates a FirebaseLink.
- `analyticsadmin.properties.googleAdsLinks.list` — `GET /v1beta/{parent}/googleAdsLinks`: Lists GoogleAdsLinks on a property.
- `analyticsadmin.properties.googleAdsLinks.create` — `POST /v1beta/{parent}/googleAdsLinks`: Creates a GoogleAdsLink.
- `analyticsadmin.properties.dataStreams.measurementProtocolSecrets.list` — `GET /v1beta/{parent}/measurementProtocolSecrets`: Returns child MeasurementProtocolSecrets under the specified parent Property.
- `analyticsadmin.properties.dataStreams.measurementProtocolSecrets.create` — `POST /v1beta/{parent}/measurementProtocolSecrets`: Creates a measurement protocol secret.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-analyticsadmin-v1beta-openapi/`.
