---
name: apisguru-apis-ebay-com-commerce-translation-1-openapi
description: Call the Translation API API (version 1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-commerce-translation-1-openapi. Use when a task mentions Translation API or operations such as translate.
---

# Translation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Translation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-commerce-translation-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-commerce-translation-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (1)

- `translate` — `POST /translate`: Translates input text inot a given language.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-commerce-translation-1-openapi/`.
