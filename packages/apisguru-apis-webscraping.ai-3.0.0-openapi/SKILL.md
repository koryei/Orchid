---
name: apisguru-apis-webscraping-ai-3-0-0-openapi
description: Call the WebScraping.AI API (version 3.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-webscraping.ai-3.0.0-openapi. Use when a task mentions WebScraping.AI or operations such as account, getHTML, getSelected.
---

# WebScraping.AI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WebScraping.AI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-webscraping.ai-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-webscraping.ai-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.webscraping.ai`.
4. Authentication: API key (`apikey`).

## Operations (4)

- `account` — `GET /account`: Information about your account calls quota
- `getHTML` — `GET /html`: Page HTML by URL
- `getSelected` — `GET /selected`: HTML of a selected page area by URL and CSS selector
- `getSelectedMultiple` — `GET /selected-multiple`: HTML of multiple page areas by URL and CSS selectors

## Verify

Run `bun test` inside `packages/apisguru-apis-webscraping.ai-3.0.0-openapi/`.
