---
name: apisguru-apis-googleapis-com-accesscontextmanager-v1beta-openapi
description: Call the Access Context Manager API API (version v1beta, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-accesscontextmanager-v1beta-openapi. Use when a task mentions Access Context Manager API or operations such as accesscontextmanager.accessPolicies.list, accesscontextmanager.accessPolicies.create, accesscontextmanager.operations.get.
---

# Access Context Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Access Context Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-accesscontextmanager-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-accesscontextmanager-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://accesscontextmanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `accesscontextmanager.accessPolicies.list` — `GET /v1beta/accessPolicies`: List all AccessPolicies under a container.
- `accesscontextmanager.accessPolicies.create` — `POST /v1beta/accessPolicies`: Create an AccessPolicy.
- `accesscontextmanager.operations.get` — `GET /v1beta/{name}`: Gets the latest state of a long-running operation.
- `accesscontextmanager.accessPolicies.servicePerimeters.delete` — `DELETE /v1beta/{name}`: Delete a Service Perimeter by resource name.
- `accesscontextmanager.accessPolicies.servicePerimeters.patch` — `PATCH /v1beta/{name}`: Update a Service Perimeter.
- `accesscontextmanager.accessPolicies.accessLevels.list` — `GET /v1beta/{parent}/accessLevels`: List all Access Levels for an access policy.
- `accesscontextmanager.accessPolicies.accessLevels.create` — `POST /v1beta/{parent}/accessLevels`: Create an Access Level.
- `accesscontextmanager.accessPolicies.servicePerimeters.list` — `GET /v1beta/{parent}/servicePerimeters`: List all Service Perimeters for an access policy.
- `accesscontextmanager.accessPolicies.servicePerimeters.create` — `POST /v1beta/{parent}/servicePerimeters`: Create a Service Perimeter.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-accesscontextmanager-v1beta-openapi/`.
