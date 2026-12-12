---
name: apisguru-apis-googleapis-com-securitycenter-v1p1alpha1-openapi
description: Call the Security Command Center API API (version v1p1alpha1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-securitycenter-v1p1alpha1-openapi. Use when a task mentions Security Command Center API or operations such as securitycenter.organizations.operations.list, securitycenter.organizations.operations.delete, securitycenter.organizations.operations.cancel.
---

# Security Command Center API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Command Center API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-securitycenter-v1p1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-securitycenter-v1p1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://securitycenter.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `securitycenter.organizations.operations.list` — `GET /v1p1alpha1/{name}`: Lists operations that match the specified filter in the request.
- `securitycenter.organizations.operations.delete` — `DELETE /v1p1alpha1/{name}`: Deletes a long-running operation.
- `securitycenter.organizations.operations.cancel` — `POST /v1p1alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-securitycenter-v1p1alpha1-openapi/`.
