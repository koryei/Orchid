---
name: apisguru-apis-bethmardutho-org-1-0-0-swagger
description: Call the SEDRA IV API API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bethmardutho.org-1.0.0-swagger. Use when a task mentions SEDRA IV API or operations such as GET /lexeme/{id}, GET /word/{id}.
---

# SEDRA IV API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SEDRA IV API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bethmardutho.org-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bethmardutho.org-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://sedra.bethmardutho.org/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /lexeme/{id}`: Get Syriac lexeme.
- `GET /word/{id}`: Get Syriac word.

## Verify

Run `bun test` inside `packages/apisguru-apis-bethmardutho.org-1.0.0-swagger/`.
