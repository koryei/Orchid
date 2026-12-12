---
name: apisguru-apis-mastercard-com-maws-1-1-0-swagger
description: Call the MasterCard ABU API API (version 1.1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-maws-1.1.0-swagger. Use when a task mentions MasterCard ABU API or operations such as abuPost.
---

# MasterCard ABU API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MasterCard ABU API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-maws-1.1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-maws-1.1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com/maws`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `abuPost` — `POST /v1/maws`: Access methods for merchants to ABU program.

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-maws-1.1.0-swagger/`.
