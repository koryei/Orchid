---
name: apisguru-apis-googleapis-com-networkmanagement-v1beta1-openapi
description: Call the Network Management API API (version v1beta1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-networkmanagement-v1beta1-openapi. Use when a task mentions Network Management API or operations such as networkmanagement.projects.locations.global.operations.get, networkmanagement.projects.locations.global.operations.delete, networkmanagement.projects.locations.global.connectivityTests.patch.
---

# Network Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Network Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-networkmanagement-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-networkmanagement-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://networkmanagement.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `networkmanagement.projects.locations.global.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `networkmanagement.projects.locations.global.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `networkmanagement.projects.locations.global.connectivityTests.patch` — `PATCH /v1beta1/{name}`: Updates the configuration of an existing ConnectivityTest.
- `networkmanagement.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `networkmanagement.projects.locations.global.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `networkmanagement.projects.locations.global.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `networkmanagement.projects.locations.global.connectivityTests.rerun` — `POST /v1beta1/{name}:rerun`: Rerun an existing ConnectivityTest.
- `networkmanagement.projects.locations.global.connectivityTests.list` — `GET /v1beta1/{parent}/connectivityTests`: Lists all Connectivity Tests owned by a project.
- `networkmanagement.projects.locations.global.connectivityTests.create` — `POST /v1beta1/{parent}/connectivityTests`: Creates a new Connectivity Test.
- `networkmanagement.projects.locations.global.connectivityTests.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `networkmanagement.projects.locations.global.connectivityTests.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `networkmanagement.projects.locations.global.connectivityTests.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-networkmanagement-v1beta1-openapi/`.
