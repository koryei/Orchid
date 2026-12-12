---
name: apisguru-apis-afterbanks-com-3-0-0-swagger
description: Call the Afterbanks API API (version 3.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-afterbanks.com-3.0.0-swagger. Use when a task mentions Afterbanks API or operations such as GET /forms, POST /me, POST /serviceV3.
---

# Afterbanks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Afterbanks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-afterbanks.com-3.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-afterbanks.com-3.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.afterbanks.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `GET /forms`: Lista de bancos soportados
- `POST /me`: Información de uso de mi licencia
- `POST /serviceV3`: Posición global y movimientos hasta una fecha dada.

## Verify

Run `bun test` inside `packages/apisguru-apis-afterbanks.com-3.0.0-swagger/`.
