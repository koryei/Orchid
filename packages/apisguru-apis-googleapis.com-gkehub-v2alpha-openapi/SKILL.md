---
name: apisguru-apis-googleapis-com-gkehub-v2alpha-openapi
description: Call the GKE Hub API API (version v2alpha, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gkehub-v2alpha-openapi. Use when a task mentions GKE Hub API or operations such as gkehub.projects.locations.operations.get, gkehub.projects.locations.list, gkehub.projects.locations.operations.list.
---

# GKE Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GKE Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gkehub-v2alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gkehub-v2alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gkehub.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `gkehub.projects.locations.operations.get` — `GET /v2alpha/{name}`: Gets the latest state of a long-running operation.
- `gkehub.projects.locations.list` — `GET /v2alpha/{name}/locations`: Lists information about the supported locations for this service.
- `gkehub.projects.locations.operations.list` — `GET /v2alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `gkehub.projects.locations.operations.cancel` — `POST /v2alpha/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gkehub-v2alpha-openapi/`.
