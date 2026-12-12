---
name: apisguru-apis-archive-org-wayback-1-0-0-openapi
description: Call the Wayback API API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-archive.org-wayback-1.0.0-openapi. Use when a task mentions Wayback API or operations such as GET /wayback/v1/available, POST /wayback/v1/available.
---

# Wayback API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Wayback API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-archive.org-wayback-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-archive.org-wayback-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.archive.org`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /wayback/v1/available`
- `POST /wayback/v1/available`

## Verify

Run `bun test` inside `packages/apisguru-apis-archive.org-wayback-1.0.0-openapi/`.
