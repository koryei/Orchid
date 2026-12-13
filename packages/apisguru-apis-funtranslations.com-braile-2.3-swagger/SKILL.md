---
name: apisguru-apis-funtranslations-com-braile-2-3-swagger
description: Call the FunTranslations Braille API API (version 2.3, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-funtranslations.com-braile-2.3-swagger. Use when a task mentions FunTranslations Braille API or operations such as GET /translate/braille, GET /translate/braille/dots, GET /translate/braille/html.
---

# FunTranslations Braille API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FunTranslations Braille API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-funtranslations.com-braile-2.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-funtranslations.com-braile-2.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.funtranslations.com`.
4. Authentication: API key (`X-Funtranslations-Api-Secret`).

## Operations (5)

- `GET /translate/braille`: Translate from English to Braille.
- `GET /translate/braille/dots`: Use this to see which dots are enabled for each Braille letters.
- `GET /translate/braille/html`: Translate from English to Braille Image characters.
- `GET /translate/braille/image`: Translate from English to Braille image characters.
- `GET /translate/braille/unicode`: Translate from English to Braille Unicode characters.

## Verify

Run `bun test` inside `packages/apisguru-apis-funtranslations.com-braile-2.3-swagger/`.
