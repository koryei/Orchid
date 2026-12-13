---
name: apisguru-apis-googleapis-com-policysimulator-v1beta1-openapi
description: Call the Policy Simulator API API (version v1beta1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-policysimulator-v1beta1-openapi. Use when a task mentions Policy Simulator API or operations such as policysimulator.projects.locations.replays.operations.list.
---

# Policy Simulator API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Policy Simulator API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-policysimulator-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-policysimulator-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://policysimulator.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (1)

- `policysimulator.projects.locations.replays.operations.list` — `GET /v1beta1/{name}`: Lists operations that match the specified filter in the request.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-policysimulator-v1beta1-openapi/`.
