---
name: apisguru-apis-funtranslations-com-starwars-2-3-swagger
description: Call the Starwars Translations API API (version 2.3, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-funtranslations.com-starwars-2.3-swagger. Use when a task mentions Starwars Translations API or operations such as GET /translate/cheunh, GET /translate/gungan, GET /translate/huttese.
---

# Starwars Translations API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Starwars Translations API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-funtranslations.com-starwars-2.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-funtranslations.com-starwars-2.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.funtranslations.com`.
4. Authentication: API key (`X-Funtranslations-Api-Secret`).

## Operations (6)

- `GET /translate/cheunh`: Translate from English to Starwars cheunh.
- `GET /translate/gungan`: Translate from English to Starwars Gungan Language.
- `GET /translate/huttese`: Translate from English to Starwars Huttese Language.
- `GET /translate/mandalorian`: Translate from English to Starwars Mandalorian Language.
- `GET /translate/sith`: Translate from English to Sith Speak.
- `GET /translate/yoda`: Translate from English to Yoda Speak.

## Verify

Run `bun test` inside `packages/apisguru-apis-funtranslations.com-starwars-2.3-swagger/`.
