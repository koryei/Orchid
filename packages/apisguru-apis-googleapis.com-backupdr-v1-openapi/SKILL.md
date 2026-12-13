---
name: apisguru-apis-googleapis-com-backupdr-v1-openapi
description: Call the Backup and DR Service API API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-backupdr-v1-openapi. Use when a task mentions Backup and DR Service API or operations such as backupdr.projects.locations.operations.get, backupdr.projects.locations.operations.delete, backupdr.projects.locations.list.
---

# Backup and DR Service API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Backup and DR Service API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-backupdr-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-backupdr-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://backupdr.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (10)

- `backupdr.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `backupdr.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `backupdr.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `backupdr.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `backupdr.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `backupdr.projects.locations.managementServers.list` — `GET /v1/{parent}/managementServers`: Lists ManagementServers in a given project and location.
- `backupdr.projects.locations.managementServers.create` — `POST /v1/{parent}/managementServers`: Creates a new ManagementServer in a given project and location.
- `backupdr.projects.locations.managementServers.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `backupdr.projects.locations.managementServers.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `backupdr.projects.locations.managementServers.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-backupdr-v1-openapi/`.
