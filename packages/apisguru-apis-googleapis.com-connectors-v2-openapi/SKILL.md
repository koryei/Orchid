---
name: apisguru-apis-googleapis-com-connectors-v2-openapi
description: Call the Connectors API API (version v2, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-connectors-v2-openapi. Use when a task mentions Connectors API or operations such as connectors.projects.locations.connections.executeSqlQuery, connectors.projects.locations.connections.entityTypes.entities.deleteEntitiesWithConditions, connectors.projects.locations.connections.entityTypes.entities.updateEntitiesWithConditions.
---

# Connectors API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Connectors API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-connectors-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-connectors-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://connectors.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (15)

- `connectors.projects.locations.connections.executeSqlQuery` — `POST /v2/{connection}:executeSqlQuery`: Executes a SQL statement specified in the body of the request.
- `connectors.projects.locations.connections.entityTypes.entities.deleteEntitiesWithConditions` — `POST /v2/{entityType}/entities:deleteEntitiesWithConditions`: Deletes entities based on conditions specified in the request and not on entity id.
- `connectors.projects.locations.connections.entityTypes.entities.updateEntitiesWithConditions` — `POST /v2/{entityType}/entities:updateEntitiesWithConditions`: Updates entities based on conditions specified in the request and not on entity id.
- `connectors.projects.locations.connections.entityTypes.entities.get` — `GET /v2/{name}`: Gets a single entity row matching the entity type and entity id specified in the request.
- `connectors.projects.locations.connections.entityTypes.entities.delete` — `DELETE /v2/{name}`: Deletes an existing entity row matching the entity type and entity id specified in the request.
- `connectors.projects.locations.connections.entityTypes.entities.patch` — `PATCH /v2/{name}`: Updates an existing entity row matching the entity type and entity id specified in the request.
- `connectors.projects.locations.connections.checkReadiness` — `GET /v2/{name}:checkReadiness`: Reports readiness status of the connector.
- `connectors.projects.locations.connections.checkStatus` — `GET /v2/{name}:checkStatus`: Reports the status of the connection.
- `connectors.projects.locations.connections.exchangeAuthCode` — `POST /v2/{name}:exchangeAuthCode`: ExchangeAuthCode exchanges the OAuth authorization code (and other necessary data) for an access…
- `connectors.projects.locations.connections.actions.execute` — `POST /v2/{name}:execute`: Executes an action with the name specified in the request.
- `connectors.projects.locations.connections.refreshAccessToken` — `POST /v2/{name}:refreshAccessToken`: RefreshAccessToken exchanges the OAuth refresh token (and other necessary data) for a new access…
- `connectors.projects.locations.connections.actions.list` — `GET /v2/{parent}/actions`: Gets the schema of all the actions supported by the connector.
- `connectors.projects.locations.connections.entityTypes.entities.list` — `GET /v2/{parent}/entities`: Lists entity rows of a particular entity type contained in the request.
- `connectors.projects.locations.connections.entityTypes.entities.create` — `POST /v2/{parent}/entities`: Creates a new entity row of the specified entity type in the external system.
- `connectors.projects.locations.connections.entityTypes.list` — `GET /v2/{parent}/entityTypes`: Lists metadata related to all entity types present in the external system.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-connectors-v2-openapi/`.
