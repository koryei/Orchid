---
name: apisguru-apis-fungenerators-com-pirate-1-5-openapi
description: Call the Pirates API API (version 1.5, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-pirate-1.5-openapi. Use when a task mentions Pirates API or operations such as GET /pirate/generate/insult, GET /pirate/generate/lorem-ipsum, GET /pirate/generate/name.
---

# Pirates API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pirates API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-pirate-1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-pirate-1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (4)

- `GET /pirate/generate/insult`: Generate random pirate insults.
- `GET /pirate/generate/lorem-ipsum`: Generate pirate lorem ipsum.
- `GET /pirate/generate/name`: Generate random pirate names.
- `GET /pirate/translate`: Translate from English to pirate.

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-pirate-1.5-openapi/`.
