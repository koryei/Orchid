---
name: apisguru-apis-quickchart-io-1-0-0-openapi
description: Call the QuickChart API API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-quickchart.io-1.0.0-openapi. Use when a task mentions QuickChart API or operations such as GET /chart, POST /chart, GET /qr.
---

# QuickChart API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the QuickChart API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-quickchart.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-quickchart.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://quickchart.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /chart`: Generate a chart (GET)
- `POST /chart`: Generate a chart (POST)
- `GET /qr`: Generate a QR code (GET)
- `POST /qr`: Generate a QR code (POST)

## Verify

Run `bun test` inside `packages/apisguru-apis-quickchart.io-1.0.0-openapi/`.
