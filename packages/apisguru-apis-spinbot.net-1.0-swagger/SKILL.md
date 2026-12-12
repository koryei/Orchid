---
name: apisguru-apis-spinbot-net-1-0-swagger
description: Call the Article Rewriter and Article Extractor API API (version 1.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-spinbot.net-1.0-swagger. Use when a task mentions Article Rewriter and Article Extractor API or operations such as getInfo, postArticle, postPrettySpinner.
---

# Article Rewriter and Article Extractor API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Article Rewriter and Article Extractor API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-spinbot.net-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-spinbot.net-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.spinbot.net`.
4. Authentication: API key (`key`).

## Operations (5)

- `getInfo` — `GET /api/acc`: Return the user credit information.
- `postArticle` — `POST /api/article`: Extracting the main article of the given URL.
- `postPrettySpinner` — `POST /api/pretty-spinner`: Human readable auto rewrite your article.
- `postSpinner` — `POST /api/spinner`: Rewriting (spinning) your input article.
- `postSpintax` — `POST /api/spintax`: Generate Spintax format for the input article

## Verify

Run `bun test` inside `packages/apisguru-apis-spinbot.net-1.0-swagger/`.
