---
name: apisguru-apis-seldon-local-wrapper-0-1-openapi
description: Call the Seldon External API API (version 0.1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-seldon.local-wrapper-0.1-openapi. Use when a task mentions Seldon External API or operations such as Aggregate, Aggregate2, TransformInput4.
---

# Seldon External API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Seldon External API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-seldon.local-wrapper-0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-seldon.local-wrapper-0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://seldon.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `Aggregate` — `GET /aggregate`
- `Aggregate2` — `POST /aggregate`
- `TransformInput4` — `GET /predict`
- `TransformInput3` — `POST /predict`
- `Route2` — `GET /route`
- `Route` — `POST /route`
- `SendFeedback2` — `GET /send-feedback`
- `SendFeedback` — `POST /send-feedback`
- `TransformInput2` — `GET /transform-input`
- `TransformInput` — `POST /transform-input`
- `TransformOutput2` — `GET /transform-output`
- `TransformOutput` — `POST /transform-output`

## Verify

Run `bun test` inside `packages/apisguru-apis-seldon.local-wrapper-0.1-openapi/`.
