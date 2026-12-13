---
name: apisguru-apis-googleapis-com-gameservices-v1beta-openapi
description: Call the Game Services API API (version v1beta, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gameservices-v1beta-openapi. Use when a task mentions Game Services API or operations such as gameservices.projects.locations.operations.get, gameservices.projects.locations.operations.delete, gameservices.projects.locations.list.
---

# Game Services API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Game Services API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gameservices-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gameservices-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gameservices.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `gameservices.projects.locations.operations.get` — `GET /v1beta/{name}`: Gets the latest state of a long-running operation.
- `gameservices.projects.locations.operations.delete` — `DELETE /v1beta/{name}`: Deletes a long-running operation.
- `gameservices.projects.locations.list` — `GET /v1beta/{name}/locations`: Lists information about the supported locations for this service.
- `gameservices.projects.locations.operations.list` — `GET /v1beta/{name}/operations`: Lists operations that match the specified filter in the request.
- `gameservices.projects.locations.operations.cancel` — `POST /v1beta/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `gameservices.projects.locations.gameServerDeployments.getIamPolicy` — `GET /v1beta/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `gameservices.projects.locations.gameServerDeployments.setIamPolicy` — `POST /v1beta/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `gameservices.projects.locations.gameServerDeployments.testIamPermissions` — `POST /v1beta/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gameservices-v1beta-openapi/`.
