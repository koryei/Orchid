---
name: apisguru-apis-googleapis-com-looker-v1-openapi
description: Call the Looker (Google Cloud core) API API (version v1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-looker-v1-openapi. Use when a task mentions Looker (Google Cloud core) API or operations such as looker.projects.locations.operations.get, looker.projects.locations.operations.delete, looker.projects.locations.instances.patch.
---

# Looker (Google Cloud core) API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Looker (Google Cloud core) API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-looker-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-looker-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://looker.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `looker.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `looker.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `looker.projects.locations.instances.patch` — `PATCH /v1/{name}`: Update Instance.
- `looker.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `looker.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `looker.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `looker.projects.locations.instances.export` — `POST /v1/{name}:export`: Export instance.
- `looker.projects.locations.instances.import` — `POST /v1/{name}:import`: Import instance.
- `looker.projects.locations.instances.restart` — `POST /v1/{name}:restart`: Restart instance.
- `looker.projects.locations.instances.list` — `GET /v1/{parent}/instances`: Lists Instances in a given project and location.
- `looker.projects.locations.instances.create` — `POST /v1/{parent}/instances`: Creates a new Instance in a given project and location.
- `looker.projects.locations.instances.backups.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `looker.projects.locations.instances.backups.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `looker.projects.locations.instances.backups.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-looker-v1-openapi/`.
