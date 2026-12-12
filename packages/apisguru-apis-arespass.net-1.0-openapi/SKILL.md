---
name: apisguru-apis-arespass-net-1-0-openapi
description: Call the Arespass API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-arespass.net-1.0-openapi. Use when a task mentions Arespass or operations such as GET /about, GET /ec.
---

# Arespass

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Arespass API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-arespass.net-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-arespass.net-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://arespass.net/v1.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /about`: Metadata about this API: version number, release date and available languages. Metadata requests…
- `GET /ec`: The entropy calculator - alias ec -, analyzes a password and calculates its entropy. Entropy…

## Verify

Run `bun test` inside `packages/apisguru-apis-arespass.net-1.0-openapi/`.
