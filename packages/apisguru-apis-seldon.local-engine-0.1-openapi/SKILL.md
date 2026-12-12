---
name: apisguru-apis-seldon-local-engine-0-1-openapi
description: Call the Seldon External API API (version 0.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-seldon.local-engine-0.1-openapi. Use when a task mentions Seldon External API or operations such as SendFeedback, Predict.
---

# Seldon External API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Seldon External API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-seldon.local-engine-0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-seldon.local-engine-0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://seldon.local`.
4. Authentication: HTTP Bearer (`HTTPBearer`).

## Operations (2)

- `SendFeedback` — `POST /seldon/{namespace}/{deployment}/api/v1.0/feedback`
- `Predict` — `POST /seldon/{namespace}/{deployment}/api/v1.0/predictions`

## Verify

Run `bun test` inside `packages/apisguru-apis-seldon.local-engine-0.1-openapi/`.
