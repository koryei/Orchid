---
name: apisguru-apis-googleapis-com-blockchainnodeengine-v1-openapi
description: Call the Blockchain Node Engine API API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-blockchainnodeengine-v1-openapi. Use when a task mentions Blockchain Node Engine API or operations such as blockchainnodeengine.projects.locations.operations.get, blockchainnodeengine.projects.locations.operations.delete, blockchainnodeengine.projects.locations.blockchainNodes.patch.
---

# Blockchain Node Engine API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Blockchain Node Engine API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-blockchainnodeengine-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-blockchainnodeengine-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://blockchainnodeengine.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `blockchainnodeengine.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `blockchainnodeengine.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `blockchainnodeengine.projects.locations.blockchainNodes.patch` — `PATCH /v1/{name}`: Updates the parameters of a single blockchain node.
- `blockchainnodeengine.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `blockchainnodeengine.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `blockchainnodeengine.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `blockchainnodeengine.projects.locations.blockchainNodes.list` — `GET /v1/{parent}/blockchainNodes`: Lists blockchain nodes in a given project and location.
- `blockchainnodeengine.projects.locations.blockchainNodes.create` — `POST /v1/{parent}/blockchainNodes`: Creates a new blockchain node in a given project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-blockchainnodeengine-v1-openapi/`.
