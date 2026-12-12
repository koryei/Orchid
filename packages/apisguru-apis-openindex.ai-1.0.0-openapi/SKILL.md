---
name: apisguru-apis-openindex-ai-1-0-0-openapi
description: Call the OpenIndex Retrieval Plugin API API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openindex.ai-1.0.0-openapi. Use when a task mentions OpenIndex Retrieval Plugin API or operations such as queryquerypost.
---

# OpenIndex Retrieval Plugin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenIndex Retrieval Plugin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openindex.ai-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openindex.ai-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/sub`.
4. Authentication: HTTP Bearer (`HTTPBearer`).

## Operations (1)

- `queryquerypost` — `POST /query`: Query

## Verify

Run `bun test` inside `packages/apisguru-apis-openindex.ai-1.0.0-openapi/`.
