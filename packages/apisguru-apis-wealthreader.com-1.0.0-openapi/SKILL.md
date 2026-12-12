---
name: apisguru-apis-wealthreader-com-1-0-0-openapi
description: Call the Wealth Reader API API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wealthreader.com-1.0.0-openapi. Use when a task mentions Wealth Reader API or operations such as GET /entities, POST /entities, GET /error-codes.
---

# Wealth Reader API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Wealth Reader API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wealthreader.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wealthreader.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://virtserver.swaggerhub.com/Wealth-Reader/api/1.0.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `GET /entities`: Obtiene el listado de entidades soportadas
- `POST /entities`: Obtiene los activos financieros y el detalle de su composición
- `GET /error-codes`: Listado de códigos de error

## Verify

Run `bun test` inside `packages/apisguru-apis-wealthreader.com-1.0.0-openapi/`.
