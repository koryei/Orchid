---
name: apisguru-apis-googleapis-com-gameservices-v1-openapi
description: Call the Game Services API API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gameservices-v1-openapi. Use when a task mentions Game Services API or operations such as gameservices.projects.locations.operations.get, gameservices.projects.locations.operations.delete, gameservices.projects.locations.list.
---

# Game Services API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Game Services API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gameservices-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gameservices-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gameservices.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `gameservices.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `gameservices.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `gameservices.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `gameservices.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `gameservices.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `gameservices.projects.locations.gameServerDeployments.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `gameservices.projects.locations.gameServerDeployments.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `gameservices.projects.locations.gameServerDeployments.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gameservices-v1-openapi/`.
