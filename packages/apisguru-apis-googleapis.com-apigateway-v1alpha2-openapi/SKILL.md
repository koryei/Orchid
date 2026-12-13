---
name: apisguru-apis-googleapis-com-apigateway-v1alpha2-openapi
description: Call the API Gateway API API (version v1alpha2, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-apigateway-v1alpha2-openapi. Use when a task mentions API Gateway API or operations such as apigateway.projects.locations.operations.get, apigateway.projects.locations.operations.delete, apigateway.projects.locations.list.
---

# API Gateway API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API Gateway API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-apigateway-v1alpha2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-apigateway-v1alpha2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apigateway.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `apigateway.projects.locations.operations.get` — `GET /v1alpha2/{name}`: Gets the latest state of a long-running operation.
- `apigateway.projects.locations.operations.delete` — `DELETE /v1alpha2/{name}`: Deletes a long-running operation.
- `apigateway.projects.locations.list` — `GET /v1alpha2/{name}/locations`: Lists information about the supported locations for this service.
- `apigateway.projects.locations.operations.list` — `GET /v1alpha2/{name}/operations`: Lists operations that match the specified filter in the request.
- `apigateway.projects.locations.operations.cancel` — `POST /v1alpha2/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `apigateway.projects.locations.gateways.getIamPolicy` — `GET /v1alpha2/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `apigateway.projects.locations.gateways.setIamPolicy` — `POST /v1alpha2/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `apigateway.projects.locations.gateways.testIamPermissions` — `POST /v1alpha2/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-apigateway-v1alpha2-openapi/`.
