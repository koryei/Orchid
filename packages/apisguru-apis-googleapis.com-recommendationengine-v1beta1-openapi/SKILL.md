---
name: apisguru-apis-googleapis-com-recommendationengine-v1beta1-a4fe0
description: Call the Recommendations AI (Beta) API (version v1beta1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-recommendationengine-v1beta1-openapi. Use when a task mentions Recommendations AI (Beta) or operations such as recommendationengine.projects.locations.catalogs.operations.get, recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.delete, recommendationengine.projects.locations.catalogs.catalogItems.patch.
---

# Recommendations AI (Beta)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Recommendations AI (Beta) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-recommendationengine-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-recommendationengine-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://recommendationengine.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `recommendationengine.projects.locations.catalogs.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.delete` — `DELETE /v1beta1/{name}`: Unregister an apiKey from using for predict method.
- `recommendationengine.projects.locations.catalogs.catalogItems.patch` — `PATCH /v1beta1/{name}`: Updates a catalog item.
- `recommendationengine.projects.locations.catalogs.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `recommendationengine.projects.locations.catalogs.eventStores.placements.predict` — `POST /v1beta1/{name}:predict`: Makes a recommendation prediction.
- `recommendationengine.projects.locations.catalogs.catalogItems.list` — `GET /v1beta1/{parent}/catalogItems`: Gets a list of catalog items.
- `recommendationengine.projects.locations.catalogs.catalogItems.create` — `POST /v1beta1/{parent}/catalogItems`: Creates a catalog item.
- `recommendationengine.projects.locations.catalogs.catalogItems.import` — `POST /v1beta1/{parent}/catalogItems:import`: Bulk import of multiple catalog items.
- `recommendationengine.projects.locations.catalogs.list` — `GET /v1beta1/{parent}/catalogs`: Lists all the catalog configurations associated with the project.
- `recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.list` — `GET /v1beta1/{parent}/predictionApiKeyRegistrations`: List the registered apiKeys for use with predict method.
- `recommendationengine.projects.locations.catalogs.eventStores.predictionApiKeyRegistrations.create` — `POST /v1beta1/{parent}/predictionApiKeyRegistrations`: Register an API key for use with predict method.
- `recommendationengine.projects.locations.catalogs.eventStores.userEvents.list` — `GET /v1beta1/{parent}/userEvents`: Gets a list of user events within a time range, with potential filtering.
- `recommendationengine.projects.locations.catalogs.eventStores.userEvents.collect` — `GET /v1beta1/{parent}/userEvents:collect`: Writes a single user event from the browser.
- `recommendationengine.projects.locations.catalogs.eventStores.userEvents.import` — `POST /v1beta1/{parent}/userEvents:import`: Bulk import of User events.
- `recommendationengine.projects.locations.catalogs.eventStores.userEvents.purge` — `POST /v1beta1/{parent}/userEvents:purge`: Deletes permanently all user events specified by the filter provided.
- `recommendationengine.projects.locations.catalogs.eventStores.userEvents.rejoin` — `POST /v1beta1/{parent}/userEvents:rejoin`: Triggers a user event rejoin operation with latest catalog data.
- `recommendationengine.projects.locations.catalogs.eventStores.userEvents.write` — `POST /v1beta1/{parent}/userEvents:write`: Writes a single user event.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-recommendationengine-v1beta1-openapi/`.
