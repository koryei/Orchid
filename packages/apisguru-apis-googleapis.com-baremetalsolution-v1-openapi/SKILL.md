---
name: apisguru-apis-googleapis-com-baremetalsolution-v1-openapi
description: Call the Bare Metal Solution API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-baremetalsolution-v1-openapi. Use when a task mentions Bare Metal Solution API or operations such as baremetalsolution.operations.list, baremetalsolution.operations.delete, baremetalsolution.operations.cancel.
---

# Bare Metal Solution API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bare Metal Solution API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-baremetalsolution-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-baremetalsolution-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://baremetalsolution.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `baremetalsolution.operations.list` — `GET /v1/{name}`: Lists operations that match the specified filter in the request.
- `baremetalsolution.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `baremetalsolution.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-baremetalsolution-v1-openapi/`.
