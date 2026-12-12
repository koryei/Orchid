---
name: apisguru-apis-googleapis-com-workstations-v1-openapi
description: Call the Cloud Workstations API API (version v1, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-workstations-v1-openapi. Use when a task mentions Cloud Workstations API or operations such as workstations.projects.locations.workstationClusters.workstationConfigs.workstations.get, workstations.projects.locations.workstationClusters.workstationConfigs.workstations.delete, workstations.projects.locations.workstationClusters.workstationConfigs.workstations.patch.
---

# Cloud Workstations API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Workstations API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-workstations-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-workstations-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://workstations.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (20)

- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.get` — `GET /v1/{name}`: Returns the requested workstation.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.delete` — `DELETE /v1/{name}`: Deletes the specified workstation.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.patch` — `PATCH /v1/{name}`: Updates an existing workstation.
- `workstations.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `workstations.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `workstations.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.start` — `POST /v1/{name}:start`: Starts running a workstation so that users can connect to it.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.stop` — `POST /v1/{name}:stop`: Stops running a workstation, reducing costs.
- `workstations.projects.locations.workstationClusters.list` — `GET /v1/{parent}/workstationClusters`: Returns all workstation clusters in the specified location.
- `workstations.projects.locations.workstationClusters.create` — `POST /v1/{parent}/workstationClusters`: Creates a new workstation cluster.
- `workstations.projects.locations.workstationClusters.workstationConfigs.list` — `GET /v1/{parent}/workstationConfigs`: Returns all workstation configurations in the specified cluster.
- `workstations.projects.locations.workstationClusters.workstationConfigs.create` — `POST /v1/{parent}/workstationConfigs`: Creates a new workstation configuration.
- `workstations.projects.locations.workstationClusters.workstationConfigs.listUsable` — `GET /v1/{parent}/workstationConfigs:listUsable`: Returns all workstation configurations in the specified cluster on which the caller has the…
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.list` — `GET /v1/{parent}/workstations`: Returns all Workstations using the specified workstation configuration.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.create` — `POST /v1/{parent}/workstations`: Creates a new workstation.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.listUsable` — `GET /v1/{parent}/workstations:listUsable`: Returns all workstations using the specified workstation configuration on which the caller has the…
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.testIamPermissi…` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.
- `workstations.projects.locations.workstationClusters.workstationConfigs.workstations.generateAccessT…` — `POST /v1/{workstation}:generateAccessToken`: Returns a short-lived credential that can be used to send authenticated and authorized traffic to…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-workstations-v1-openapi/`.
