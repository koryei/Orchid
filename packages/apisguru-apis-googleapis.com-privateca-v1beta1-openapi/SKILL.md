---
name: apisguru-apis-googleapis-com-privateca-v1beta1-openapi
description: Call the Certificate Authority API API (version v1beta1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-privateca-v1beta1-openapi. Use when a task mentions Certificate Authority API or operations such as privateca.projects.locations.operations.get, privateca.projects.locations.operations.delete, privateca.projects.locations.list.
---

# Certificate Authority API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Certificate Authority API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-privateca-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-privateca-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://privateca.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `privateca.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `privateca.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `privateca.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `privateca.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `privateca.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `privateca.projects.locations.reusableConfigs.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `privateca.projects.locations.reusableConfigs.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `privateca.projects.locations.reusableConfigs.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-privateca-v1beta1-openapi/`.
