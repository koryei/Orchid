---
name: apisguru-apis-sheetlabs-com-rig-veda-1-2-swagger
description: Call the rv API API (version 1.2, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sheetlabs.com-rig-veda-1.2-swagger. Use when a task mentions rv API or operations such as GET /resources.
---

# rv API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the rv API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sheetlabs.com-rig-veda-1.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sheetlabs.com-rig-veda-1.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api-rv.herokuapp.com/rv/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GET /resources`: Fetch all verses sung for a specific category of god, person, or object

## Verify

Run `bun test` inside `packages/apisguru-apis-sheetlabs.com-rig-veda-1.2-swagger/`.
