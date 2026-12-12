---
name: apisguru-apis-nexmo-com-dispatch-0-3-4-openapi
description: Call the Dispatch API API (version 0.3.4, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-dispatch-0.3.4-openapi. Use when a task mentions Dispatch API or operations such as createWorkflow.
---

# Dispatch API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dispatch API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-dispatch-0.3.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-dispatch-0.3.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v0.1/dispatch`.
4. Authentication: HTTP Basic (`basicAuth`), HTTP Bearer (`bearerAuth`).

## Operations (1)

- `createWorkflow` — `POST /`: Create a workflow

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-dispatch-0.3.4-openapi/`.
