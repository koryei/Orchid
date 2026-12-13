---
name: apisguru-apis-googleapis-com-apigateway-v1beta-openapi
description: Call the API Gateway API API (version v1beta, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-apigateway-v1beta-openapi. Use when a task mentions API Gateway API or operations such as apigateway.projects.locations.operations.get, apigateway.projects.locations.operations.delete, apigateway.projects.locations.gateways.patch.
---

# API Gateway API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API Gateway API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-apigateway-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-apigateway-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apigateway.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (15)

- `apigateway.projects.locations.operations.get` — `GET /v1beta/{name}`: Gets the latest state of a long-running operation.
- `apigateway.projects.locations.operations.delete` — `DELETE /v1beta/{name}`: Deletes a long-running operation.
- `apigateway.projects.locations.gateways.patch` — `PATCH /v1beta/{name}`: Updates the parameters of a single Gateway.
- `apigateway.projects.locations.list` — `GET /v1beta/{name}/locations`: Lists information about the supported locations for this service.
- `apigateway.projects.locations.operations.list` — `GET /v1beta/{name}/operations`: Lists operations that match the specified filter in the request.
- `apigateway.projects.locations.operations.cancel` — `POST /v1beta/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `apigateway.projects.locations.apis.list` — `GET /v1beta/{parent}/apis`: Lists Apis in a given project and location.
- `apigateway.projects.locations.apis.create` — `POST /v1beta/{parent}/apis`: Creates a new Api in a given project and location.
- `apigateway.projects.locations.apis.configs.list` — `GET /v1beta/{parent}/configs`: Lists ApiConfigs in a given project and location.
- `apigateway.projects.locations.apis.configs.create` — `POST /v1beta/{parent}/configs`: Creates a new ApiConfig in a given project and location.
- `apigateway.projects.locations.gateways.list` — `GET /v1beta/{parent}/gateways`: Lists Gateways in a given project and location.
- `apigateway.projects.locations.gateways.create` — `POST /v1beta/{parent}/gateways`: Creates a new Gateway in a given project and location.
- `apigateway.projects.locations.gateways.getIamPolicy` — `GET /v1beta/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `apigateway.projects.locations.gateways.setIamPolicy` — `POST /v1beta/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `apigateway.projects.locations.gateways.testIamPermissions` — `POST /v1beta/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-apigateway-v1beta-openapi/`.
