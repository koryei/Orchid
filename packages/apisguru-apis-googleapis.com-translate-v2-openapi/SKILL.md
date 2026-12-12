---
name: apisguru-apis-googleapis-com-translate-v2-openapi
description: Call the Google Cloud Translation API API (version v2, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-translate-v2-openapi. Use when a task mentions Google Cloud Translation API or operations such as language.translations.list, language.translations.translate, language.detections.list.
---

# Google Cloud Translation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Cloud Translation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-translate-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-translate-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://translation.googleapis.com/language/translate`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `language.translations.list` — `GET /v2`: Translates input text, returning translated text.
- `language.translations.translate` — `POST /v2`: Translates input text, returning translated text.
- `language.detections.list` — `GET /v2/detect`: Detects the language of text within a request.
- `language.detections.detect` — `POST /v2/detect`: Detects the language of text within a request.
- `language.languages.list` — `GET /v2/languages`: Returns a list of supported languages for translation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-translate-v2-openapi/`.
