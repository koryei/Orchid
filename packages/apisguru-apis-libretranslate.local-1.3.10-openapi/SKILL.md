---
name: apisguru-apis-libretranslate-local-1-3-10-openapi
description: Call the LibreTranslate API (version 1.3.10, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-libretranslate.local-1.3.10-openapi. Use when a task mentions LibreTranslate or operations such as POST /detect, GET /frontend/settings, GET /languages.
---

# LibreTranslate

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LibreTranslate API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-libretranslate.local-1.3.10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-libretranslate.local-1.3.10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://libretranslate.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `POST /detect`: Detect the language of a single text
- `GET /frontend/settings`: Retrieve frontend specific settings
- `GET /languages`: Retrieve list of supported languages
- `POST /suggest`: Submit a suggestion to improve a translation
- `POST /translate`: Translate text from a language to another
- `POST /translate_file`: Translate file from a language to another

## Verify

Run `bun test` inside `packages/apisguru-apis-libretranslate.local-1.3.10-openapi/`.
