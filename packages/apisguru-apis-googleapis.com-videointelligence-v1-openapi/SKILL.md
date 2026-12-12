---
name: apisguru-apis-googleapis-com-videointelligence-v1-openapi
description: Call the Cloud Video Intelligence API API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-videointelligence-v1-openapi. Use when a task mentions Cloud Video Intelligence API or operations such as videointelligence.operations.projects.locations.operations.get, videointelligence.operations.projects.locations.operations.delete, videointelligence.operations.projects.locations.operations.cancel.
---

# Cloud Video Intelligence API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Video Intelligence API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-videointelligence-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-videointelligence-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://videointelligence.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `videointelligence.operations.projects.locations.operations.get` — `GET /v1/operations/{name}`: Gets the latest state of a long-running operation.
- `videointelligence.operations.projects.locations.operations.delete` — `DELETE /v1/operations/{name}`: Deletes a long-running operation.
- `videointelligence.operations.projects.locations.operations.cancel` — `POST /v1/operations/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `videointelligence.videos.annotate` — `POST /v1/videos:annotate`: Performs asynchronous video annotation.
- `videointelligence.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `videointelligence.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `videointelligence.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `videointelligence.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-videointelligence-v1-openapi/`.
