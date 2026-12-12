---
name: apisguru-apis-globalwinescore-com-8234aab51481d37a30757d92-4a264
description: Call the GlobalWineScore API Documentation API (version 8234aab51481d37a30757d925b7f4…, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-globalwinescore.com-8234aab51481d37a30757d925b7f4221a659427e-openapi. Use when a task mentions GlobalWineScore API Documentation or operations such as listHistoricalGWS, GET /globalwinescores/latest/.
---

# GlobalWineScore API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GlobalWineScore API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-globalwinescore.com-8234aab51481d37a30757d925b7f4221a659427e-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-globalwinescore.com-8234aab51481d37a30757d925b7f4221a659427e-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.globalwinescore.com`.
4. Authentication: API key (`TokenAuthentication`).

## Operations (2)

- `listHistoricalGWS` — `GET /globalwinescores/`: List all historical GWS
- `GET /globalwinescores/latest/`: List all latest GWS

## Verify

Run `bun test` inside `packages/apisguru-apis-globalwinescore.com-8234aab51481d37a30757d925b7f4221a659427e-openapi/`.
