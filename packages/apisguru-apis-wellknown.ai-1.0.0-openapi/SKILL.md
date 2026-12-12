---
name: apisguru-apis-wellknown-ai-1-0-0-openapi
description: Call the Wellknown API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wellknown.ai-1.0.0-openapi. Use when a task mentions Wellknown or operations such as GET /api/plugins, getProvider.
---

# Wellknown

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Wellknown API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wellknown.ai-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wellknown.ai-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://wellknown.ai/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /api/plugins`: Returns a list of Wellknown ai-plugins json objects from the Wellknown ai-plugins registry.
- `getProvider` — `GET /plugins`: List all the Wellknown AI Plugins.

## Verify

Run `bun test` inside `packages/apisguru-apis-wellknown.ai-1.0.0-openapi/`.
