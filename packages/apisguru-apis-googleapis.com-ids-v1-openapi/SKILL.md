---
name: apisguru-apis-googleapis-com-ids-v1-openapi
description: Call the Cloud IDS API API (version v1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-ids-v1-openapi. Use when a task mentions Cloud IDS API or operations such as ids.projects.locations.operations.get, ids.projects.locations.operations.delete, ids.projects.locations.endpoints.patch.
---

# Cloud IDS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud IDS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-ids-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-ids-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ids.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (11)

- `ids.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `ids.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `ids.projects.locations.endpoints.patch` — `PATCH /v1/{name}`: Updates the parameters of a single Endpoint.
- `ids.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `ids.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `ids.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `ids.projects.locations.endpoints.list` — `GET /v1/{parent}/endpoints`: Lists Endpoints in a given project and location.
- `ids.projects.locations.endpoints.create` — `POST /v1/{parent}/endpoints`: Creates a new Endpoint in a given project and location.
- `ids.projects.locations.endpoints.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `ids.projects.locations.endpoints.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `ids.projects.locations.endpoints.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-ids-v1-openapi/`.
