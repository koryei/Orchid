---
name: apisguru-apis-googleapis-com-servicebroker-v1-openapi
description: Call the Service Broker API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-servicebroker-v1-openapi. Use when a task mentions Service Broker or operations such as servicebroker.getIamPolicy, servicebroker.setIamPolicy, servicebroker.testIamPermissions.
---

# Service Broker

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Broker API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-servicebroker-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-servicebroker-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://servicebroker.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `servicebroker.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `servicebroker.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `servicebroker.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-servicebroker-v1-openapi/`.
