---
name: apisguru-apis-googleapis-com-analytics-v3-openapi
description: Call the Google Analytics API API (version v3, 88 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-analytics-v3-openapi. Use when a task mentions Google Analytics API or operations such as analytics.data.ga.get, analytics.data.mcf.get, analytics.data.realtime.get.
---

# Google Analytics API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Analytics API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-analytics-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-analytics-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://analytics.googleapis.com/analytics/v3`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 88 shown)

- `analytics.data.ga.get` — `GET /data/ga`: Returns Analytics data for a view (profile).
- `analytics.data.mcf.get` — `GET /data/mcf`: Returns Analytics Multi-Channel Funnels data for a view (profile).
- `analytics.data.realtime.get` — `GET /data/realtime`: Returns real time data for a view (profile).
- `analytics.management.accountSummaries.list` — `GET /management/accountSummaries`: Lists account summaries (lightweight tree comprised of accounts/properties/profiles) to which the…
- `analytics.management.accounts.list` — `GET /management/accounts`: Lists all accounts to which the user has access.
- `analytics.management.accountUserLinks.list` — `GET /management/accounts/{accountId}/entityUserLinks`: Lists account-user links for a given account.
- `analytics.management.accountUserLinks.insert` — `POST /management/accounts/{accountId}/entityUserLinks`: Adds a new user to the given account.
- `analytics.management.accountUserLinks.update` — `PUT /management/accounts/{accountId}/entityUserLinks/{linkId}`: Updates permissions for an existing user on the given account.
- `analytics.management.accountUserLinks.delete` — `DELETE /management/accounts/{accountId}/entityUserLinks/{linkId}`: Removes a user from the given account.
- `analytics.management.filters.list` — `GET /management/accounts/{accountId}/filters`: Lists all filters for an account
- `analytics.management.filters.insert` — `POST /management/accounts/{accountId}/filters`: Create a new filter.
- `analytics.management.filters.get` — `GET /management/accounts/{accountId}/filters/{filterId}`: Returns filters to which the user has access.
- `analytics.management.filters.update` — `PUT /management/accounts/{accountId}/filters/{filterId}`: Updates an existing filter.
- `analytics.management.filters.delete` — `DELETE /management/accounts/{accountId}/filters/{filterId}`: Delete a filter.
- `analytics.management.filters.patch` — `PATCH /management/accounts/{accountId}/filters/{filterId}`: Updates an existing filter.
- `analytics.management.webproperties.list` — `GET /management/accounts/{accountId}/webproperties`: Lists web properties to which the user has access.
- `analytics.management.webproperties.insert` — `POST /management/accounts/{accountId}/webproperties`: Create a new property if the account has fewer than 20 properties.
- `analytics.management.webproperties.get` — `GET /management/accounts/{accountId}/webproperties/{webPropertyId}`: Gets a web property to which the user has access.
- `analytics.management.webproperties.update` — `PUT /management/accounts/{accountId}/webproperties/{webPropertyId}`: Updates an existing web property.
- `analytics.management.webproperties.patch` — `PATCH /management/accounts/{accountId}/webproperties/{webPropertyId}`: Updates an existing web property.
- `analytics.management.customDataSources.list` — `GET /management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources`: List custom data sources to which the user has access.
- `analytics.management.uploads.deleteUploadData` — `POST /management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources/{customDataSourceId}/deleteUploadData`: Delete data associated with a previous upload.
- `analytics.management.uploads.list` — `GET /management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources/{customDataSourceId}/uploads`: List uploads to which the user has access.
- `analytics.management.uploads.uploadData` — `POST /management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources/{customDataSourceId}/uploads`: Upload data for a custom data source.
- `analytics.management.uploads.get` — `GET /management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources/{customDataSourceId}/uploads/{uploadId}`: List uploads to which the user has access.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-analytics-v3-openapi/`.
