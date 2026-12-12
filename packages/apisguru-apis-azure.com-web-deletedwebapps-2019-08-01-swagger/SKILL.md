---
name: apisguru-apis-azure-com-web-deletedwebapps-2019-08-01-swagger
description: Call the DeletedWebApps API Client API (version 2019-08-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-deletedwebapps-2019-08-01-swagger. Use when a task mentions DeletedWebApps API Client or operations such as DeletedWebAppsList, DeletedWebAppsListByLocation, DeletedWebAppsGetDeletedWebAppByLocation.
---

# DeletedWebApps API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DeletedWebApps API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-deletedwebapps-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-deletedwebapps-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `DeletedWebAppsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deletedSites`: Get all deleted apps for a subscription.
- `DeletedWebAppsListByLocation` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites`: Get all deleted apps for a subscription at location
- `DeletedWebAppsGetDeletedWebAppByLocation` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites/{deletedSiteId}`: Get deleted app for a subscription at location.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-deletedwebapps-2019-08-01-swagger/`.
