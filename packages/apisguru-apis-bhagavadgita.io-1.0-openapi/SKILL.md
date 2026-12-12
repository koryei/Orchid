---
name: apisguru-apis-bhagavadgita-io-1-0-openapi
description: Call the Bhagavad Gita API API (version 1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bhagavadgita.io-1.0-openapi. Use when a task mentions Bhagavad Gita API or operations such as GET /api/v1/chapters, GET /api/v1/chapters/{chapternumber}, GET /api/v1/chapters/{chapternumber}/verses.
---

# Bhagavad Gita API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bhagavad Gita API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bhagavadgita.io-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bhagavadgita.io-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `GET /api/v1/chapters`: Get all the 18 Chapters of the Bhagavad Gita.
- `GET /api/v1/chapters/{chapter_number}`: Get a specific chapter from the Bhagavad Gita.
- `GET /api/v1/chapters/{chapter_number}/verses`: Get all the Verses from a Chapter.
- `GET /api/v1/chapters/{chapter_number}/verses/{verse_number}`: Get a particular verse from a chapter.
- `GET /api/v1/verses`: Get all the Verses.
- `POST /auth/oauth/token`: Send client credentials and get an access token.

## Verify

Run `bun test` inside `packages/apisguru-apis-bhagavadgita.io-1.0-openapi/`.
