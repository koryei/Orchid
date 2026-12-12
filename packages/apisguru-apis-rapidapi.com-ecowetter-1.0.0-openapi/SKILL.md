---
name: apisguru-apis-rapidapi-com-ecowetter-1-0-0-openapi
description: Call the Historische Daten API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rapidapi.com-ecowetter-1.0.0-openapi. Use when a task mentions Historische Daten or operations such as GET /public/history.
---

# Historische Daten

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Historische Daten API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rapidapi.com-ecowetter-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rapidapi.com-ecowetter-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ecowetter.de`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GET /public/history`: Wetter 2021 für Berlin, Reichstag

## Verify

Run `bun test` inside `packages/apisguru-apis-rapidapi.com-ecowetter-1.0.0-openapi/`.
