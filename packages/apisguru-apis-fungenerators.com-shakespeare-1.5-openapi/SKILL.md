---
name: apisguru-apis-fungenerators-com-shakespeare-1-5-openapi
description: Call the Shakespeare API API (version 1.5, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-shakespeare-1.5-openapi. Use when a task mentions Shakespeare API or operations such as GET /shakespeare/generate/insult, GET /shakespeare/generate/lorem-ipsum, GET /shakespeare/generate/name.
---

# Shakespeare API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Shakespeare API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-shakespeare-1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-shakespeare-1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (5)

- `GET /shakespeare/generate/insult`: Generate random Shakespeare style insults.
- `GET /shakespeare/generate/lorem-ipsum`: Generate Shakespeare lorem ipsum.
- `GET /shakespeare/generate/name`: Generate random Shakespearen names.
- `GET /shakespeare/quote`: Get a random Shakespeare quote.
- `GET /shakespeare/translate`: Translate from English to Shakespeare English.

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-shakespeare-1.5-openapi/`.
