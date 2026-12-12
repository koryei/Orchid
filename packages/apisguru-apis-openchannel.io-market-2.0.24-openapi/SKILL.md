---
name: apisguru-apis-openchannel-io-market-2-0-24-openapi
description: Call the OpenChannel Market API API (version 2.0.24, 72 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openchannel.io-market-2.0.24-openapi. Use when a task mentions OpenChannel Market API or operations such as GET /apps, POST /apps, GET /apps/bySafeName/{safeName}.
---

# OpenChannel Market API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenChannel Market API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openchannel.io-market-2.0.24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openchannel.io-market-2.0.24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://market.openchannel.io/v2`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (25 of 72 shown)

- `GET /apps`: Returns a paginated list of APPROVED or SUSPENDED apps
- `POST /apps`: Adds a new app for this developer
- `GET /apps/bySafeName/{safeName}`: Returns a single APPROVED or SUSPENDED app
- `GET /apps/textSearch`: Searches through the text of fields to find APPROVED or SUSPENDED apps
- `GET /apps/versions`: Returns a paginated list of AppVersions
- `GET /apps/{appId}`: Returns a single APPROVED or SUSPENDED app
- `DELETE /apps/{appId}`: Removes app and all versions
- `POST /apps/{appId}/live`: Change the live app to another, previously approved version
- `POST /apps/{appId}/publish`: Publishes the current working version of the app to the marketplace
- `GET /apps/{appId}/versions/{version}`: Returns a single AppVersion
- `POST /apps/{appId}/versions/{version}`: Updates the app or creates a new version
- `DELETE /apps/{appId}/versions/{version}`: Removes AppVersion
- `PATCH /apps/{appId}/versions/{version}`: Updates the app fields or creates a new version
- `POST /apps/{appId}/versions/{version}/status`: Allows a developer or administrator to change the status of apps
- `POST /custom-gateway/payment/{ownershipId}`: Adds a payment for an app on behalf of a user
- `POST /custom-gateway/refund/{ownershipId}`: Fully or partially refund payment for an app on behalf of a user
- `GET /developerAccounts`: Returns a paginated list of developerAccounts
- `GET /developerAccounts/{developerAccountId}`: Returns a single developer account
- `POST /developerAccounts/{developerAccountId}`: Updates the developer account or adds the developer account if it doesn't exist
- `DELETE /developerAccounts/{developerAccountId}`: Removes the developer account
- `PATCH /developerAccounts/{developerAccountId}`: Updates the developer account fields
- `GET /developers`: Returns a paginated list of developers
- `GET /developers/{developerId}`: Returns a single developer
- `POST /developers/{developerId}`: Updates the developer record or adds the developer if it doesn't exist
- `DELETE /developers/{developerId}`: Removes a single developer

## Verify

Run `bun test` inside `packages/apisguru-apis-openchannel.io-market-2.0.24-openapi/`.
