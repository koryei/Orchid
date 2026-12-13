---
name: apisguru-apis-googleapis-com-analyticshub-v1-openapi
description: Call the Analytics Hub API API (version v1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-analyticshub-v1-openapi. Use when a task mentions Analytics Hub API or operations such as analyticshub.projects.locations.subscriptions.get, analyticshub.projects.locations.subscriptions.delete, analyticshub.projects.locations.dataExchanges.listings.patch.
---

# Analytics Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Analytics Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-analyticshub-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-analyticshub-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://analyticshub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `analyticshub.projects.locations.subscriptions.get` — `GET /v1/{name}`: Gets the details of a Subscription.
- `analyticshub.projects.locations.subscriptions.delete` — `DELETE /v1/{name}`: Deletes a subscription.
- `analyticshub.projects.locations.dataExchanges.listings.patch` — `PATCH /v1/{name}`: Updates an existing listing.
- `analyticshub.projects.locations.subscriptions.refresh` — `POST /v1/{name}:refresh`: Refreshes a Subscription to a Data Exchange.
- `analyticshub.projects.locations.subscriptions.revoke` — `POST /v1/{name}:revoke`: Revokes a given subscription.
- `analyticshub.projects.locations.dataExchanges.listings.subscribe` — `POST /v1/{name}:subscribe`: Subscribes to a listing.
- `analyticshub.organizations.locations.dataExchanges.list` — `GET /v1/{organization}/dataExchanges`: Lists all data exchanges from projects in a given organization and location.
- `analyticshub.projects.locations.dataExchanges.list` — `GET /v1/{parent}/dataExchanges`: Lists all data exchanges in a given project and location.
- `analyticshub.projects.locations.dataExchanges.create` — `POST /v1/{parent}/dataExchanges`: Creates a new data exchange.
- `analyticshub.projects.locations.dataExchanges.listings.list` — `GET /v1/{parent}/listings`: Lists all listings in a given project and location.
- `analyticshub.projects.locations.dataExchanges.listings.create` — `POST /v1/{parent}/listings`: Creates a new listing.
- `analyticshub.projects.locations.subscriptions.list` — `GET /v1/{parent}/subscriptions`: Lists all subscriptions in a given project and location.
- `analyticshub.projects.locations.subscriptions.getIamPolicy` — `POST /v1/{resource}:getIamPolicy`: Gets the IAM policy.
- `analyticshub.projects.locations.dataExchanges.listings.listSubscriptions` — `GET /v1/{resource}:listSubscriptions`: Lists all subscriptions on a given Data Exchange or Listing.
- `analyticshub.projects.locations.subscriptions.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the IAM policy.
- `analyticshub.projects.locations.dataExchanges.listings.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns the permissions that a caller has.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-analyticshub-v1-openapi/`.
