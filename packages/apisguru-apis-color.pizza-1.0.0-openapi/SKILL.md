---
name: apisguru-apis-color-pizza-1-0-0-openapi
description: Call the Color Name API API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-color.pizza-1.0.0-openapi. Use when a task mentions Color Name API or operations such as GET /, GET /lists/, GET /names/.
---

# Color Name API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Color Name API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-color.pizza-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-color.pizza-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.color.pizza/v1/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /`: Get all colors of the default color name list
- `GET /lists/`: Get all colors of the default color name list
- `GET /names/`: Get all colors of the default color name list
- `GET /swatch/`: Generate a color swatch for any color

## Verify

Run `bun test` inside `packages/apisguru-apis-color.pizza-1.0.0-openapi/`.
