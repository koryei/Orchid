---
name: apisguru-apis-googleapis-com-analyticshub-v1beta1-openapi
description: Call the Analytics Hub API API (version v1beta1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-analyticshub-v1beta1-openapi. Use when a task mentions Analytics Hub API or operations such as analyticshub.projects.locations.dataExchanges.listings.get, analyticshub.projects.locations.dataExchanges.listings.delete, analyticshub.projects.locations.dataExchanges.listings.patch.
---

# Analytics Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Analytics Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-analyticshub-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-analyticshub-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://analyticshub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `analyticshub.projects.locations.dataExchanges.listings.get` — `GET /v1beta1/{name}`: Gets the details of a listing.
- `analyticshub.projects.locations.dataExchanges.listings.delete` — `DELETE /v1beta1/{name}`: Deletes a listing.
- `analyticshub.projects.locations.dataExchanges.listings.patch` — `PATCH /v1beta1/{name}`: Updates an existing listing.
- `analyticshub.projects.locations.dataExchanges.listings.subscribe` — `POST /v1beta1/{name}:subscribe`: Subscribes to a listing.
- `analyticshub.organizations.locations.dataExchanges.list` — `GET /v1beta1/{organization}/dataExchanges`: Lists all data exchanges from projects in a given organization and location.
- `analyticshub.projects.locations.dataExchanges.list` — `GET /v1beta1/{parent}/dataExchanges`: Lists all data exchanges in a given project and location.
- `analyticshub.projects.locations.dataExchanges.create` — `POST /v1beta1/{parent}/dataExchanges`: Creates a new data exchange.
- `analyticshub.projects.locations.dataExchanges.listings.list` — `GET /v1beta1/{parent}/listings`: Lists all listings in a given project and location.
- `analyticshub.projects.locations.dataExchanges.listings.create` — `POST /v1beta1/{parent}/listings`: Creates a new listing.
- `analyticshub.projects.locations.dataExchanges.listings.getIamPolicy` — `POST /v1beta1/{resource}:getIamPolicy`: Gets the IAM policy.
- `analyticshub.projects.locations.dataExchanges.listings.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the IAM policy.
- `analyticshub.projects.locations.dataExchanges.listings.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns the permissions that a caller has.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-analyticshub-v1beta1-openapi/`.
