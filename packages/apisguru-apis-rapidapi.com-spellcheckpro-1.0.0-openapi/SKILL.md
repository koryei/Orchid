---
name: apisguru-apis-rapidapi-com-spellcheckpro-1-0-0-openapi
description: Call the SpellCheckPro API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rapidapi.com-spellcheckpro-1.0.0-openapi. Use when a task mentions SpellCheckPro or operations such as checkSpellingRussian.
---

# SpellCheckPro

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SpellCheckPro API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rapidapi.com-spellcheckpro-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rapidapi.com-spellcheckpro-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://spellcheckpro.p.rapidapi.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `checkSpellingRussian` — `POST /check_spelling`: Check Spelling (Russian)

## Verify

Run `bun test` inside `packages/apisguru-apis-rapidapi.com-spellcheckpro-1.0.0-openapi/`.
