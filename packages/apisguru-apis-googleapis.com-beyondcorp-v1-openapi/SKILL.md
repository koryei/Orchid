---
name: apisguru-apis-googleapis-com-beyondcorp-v1-openapi
description: Call the BeyondCorp API API (version v1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-beyondcorp-v1-openapi. Use when a task mentions BeyondCorp API or operations such as beyondcorp.projects.locations.appConnectors.reportStatus, beyondcorp.projects.locations.appConnectors.resolveInstanceConfig, beyondcorp.projects.locations.operations.get.
---

# BeyondCorp API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BeyondCorp API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-beyondcorp-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-beyondcorp-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://beyondcorp.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `beyondcorp.projects.locations.appConnectors.reportStatus` — `POST /v1/{appConnector}:reportStatus`: Report status for a given connector.
- `beyondcorp.projects.locations.appConnectors.resolveInstanceConfig` — `GET /v1/{appConnector}:resolveInstanceConfig`: Gets instance configuration for a given AppConnector.
- `beyondcorp.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `beyondcorp.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `beyondcorp.projects.locations.appConnectors.patch` — `PATCH /v1/{name}`: Updates the parameters of a single AppConnector.
- `beyondcorp.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `beyondcorp.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `beyondcorp.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `beyondcorp.projects.locations.appConnections.list` — `GET /v1/{parent}/appConnections`: Lists AppConnections in a given project and location.
- `beyondcorp.projects.locations.appConnections.create` — `POST /v1/{parent}/appConnections`: Creates a new AppConnection in a given project and location.
- `beyondcorp.projects.locations.appConnections.resolve` — `GET /v1/{parent}/appConnections:resolve`: Resolves AppConnections details for a given AppConnector.
- `beyondcorp.projects.locations.appConnectors.list` — `GET /v1/{parent}/appConnectors`: Lists AppConnectors in a given project and location.
- `beyondcorp.projects.locations.appConnectors.create` — `POST /v1/{parent}/appConnectors`: Creates a new AppConnector in a given project and location.
- `beyondcorp.projects.locations.appGateways.list` — `GET /v1/{parent}/appGateways`: Lists AppGateways in a given project and location.
- `beyondcorp.projects.locations.appGateways.create` — `POST /v1/{parent}/appGateways`: Creates a new AppGateway in a given project and location.
- `beyondcorp.projects.locations.clientGateways.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `beyondcorp.projects.locations.clientGateways.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `beyondcorp.projects.locations.clientGateways.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-beyondcorp-v1-openapi/`.
