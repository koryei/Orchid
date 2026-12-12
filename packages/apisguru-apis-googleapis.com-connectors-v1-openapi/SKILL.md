---
name: apisguru-apis-googleapis-com-connectors-v1-openapi
description: Call the Connectors API API (version v1, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-connectors-v1-openapi. Use when a task mentions Connectors API or operations such as connectors.projects.locations.providers.connectors.versions.eventtypes.get, connectors.projects.locations.operations.delete, connectors.projects.locations.global.managedZones.patch.
---

# Connectors API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Connectors API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-connectors-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-connectors-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://connectors.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 35 shown)

- `connectors.projects.locations.providers.connectors.versions.eventtypes.get` — `GET /v1/{name}`: Gets details of a single event type.
- `connectors.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `connectors.projects.locations.global.managedZones.patch` — `PATCH /v1/{name}`: Updates the parameters of a single ManagedZone.
- `connectors.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `connectors.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `connectors.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `connectors.projects.locations.connections.connectionSchemaMetadata.getAction` — `GET /v1/{name}:getAction`: Get action.
- `connectors.projects.locations.connections.connectionSchemaMetadata.getEntityType` — `GET /v1/{name}:getEntityType`: Get entity type.
- `connectors.projects.locations.connections.connectionSchemaMetadata.listActions` — `GET /v1/{name}:listActions`: List actions.
- `connectors.projects.locations.connections.connectionSchemaMetadata.listEntityTypes` — `GET /v1/{name}:listEntityTypes`: List entity types.
- `connectors.projects.locations.connections.connectionSchemaMetadata.refresh` — `POST /v1/{name}:refresh`: Refresh runtime schema of a connection.
- `connectors.projects.locations.connections.repairEventing` — `POST /v1/{name}:repairEventing`: RepaiEventing tries to repair eventing related event subscriptions.
- `connectors.projects.locations.connections.eventSubscriptions.retry` — `POST /v1/{name}:retry`: RetryEventSubscription retries the registration of Subscription.
- `connectors.projects.locations.connections.list` — `GET /v1/{parent}/connections`: Lists Connections in a given project and location.
- `connectors.projects.locations.connections.create` — `POST /v1/{parent}/connections`: Creates a new Connection in a given project and location.
- `connectors.projects.locations.providers.connectors.list` — `GET /v1/{parent}/connectors`: Lists Connectors in a given project and location.
- `connectors.projects.locations.global.customConnectors.customConnectorVersions.list` — `GET /v1/{parent}/customConnectorVersions`: List CustomConnectorVersions in a given project
- `connectors.projects.locations.global.customConnectors.customConnectorVersions.create` — `POST /v1/{parent}/customConnectorVersions`: Creates a new CustomConnectorVersion in a given project and location.
- `connectors.projects.locations.global.customConnectors.list` — `GET /v1/{parent}/customConnectors`: List CustomConnectorVersions in a given project
- `connectors.projects.locations.global.customConnectors.create` — `POST /v1/{parent}/customConnectors`: Creates a new CustomConnector in a given project and location.
- `connectors.projects.locations.endpointAttachments.list` — `GET /v1/{parent}/endpointAttachments`: List EndpointAttachments in a given project
- `connectors.projects.locations.endpointAttachments.create` — `POST /v1/{parent}/endpointAttachments`: Creates a new EndpointAttachment in a given project and location.
- `connectors.projects.locations.connections.eventSubscriptions.list` — `GET /v1/{parent}/eventSubscriptions`: List EventSubscriptions in a given project,location and connection.
- `connectors.projects.locations.connections.eventSubscriptions.create` — `POST /v1/{parent}/eventSubscriptions`: Creates a new EventSubscription in a given project,location and connection.
- `connectors.projects.locations.providers.connectors.versions.eventtypes.list` — `GET /v1/{parent}/eventtypes`: Lists Event Types in a given Connector Version.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-connectors-v1-openapi/`.
