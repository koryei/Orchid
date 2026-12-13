---
name: apisguru-apis-apimatic-io-1-0-openapi
description: Call the APIMATIC API Transformer API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apimatic.io-1.0-openapi. Use when a task mentions APIMATIC API Transformer or operations such as ConvertAPI.
---

# APIMATIC API Transformer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the APIMATIC API Transformer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apimatic.io-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apimatic.io-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apimatic.io/api/transform`.
4. Authentication: API key (`api-key`), HTTP Basic (`basic`).

## Operations (1)

- `ConvertAPI` — `POST /transform`: Transform API Descriptions from/to various formats

## Verify

Run `bun test` inside `packages/apisguru-apis-apimatic.io-1.0-openapi/`.
