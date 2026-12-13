---
name: apisguru-apis-freetv-app-com-v1-openapi
description: Call the News Plugin API (version v1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-freetv-app.com-v1-openapi. Use when a task mentions News Plugin or operations such as getLatestNews.
---

# News Plugin

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the News Plugin API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-freetv-app.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-freetv-app.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://staging2.freetv-app.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getLatestNews` — `GET /services?funcs=GetLatestNewsForChatGPT&mobile=1`: Provide real-time news or various categorized news according to the user's language, with each…

## Verify

Run `bun test` inside `packages/apisguru-apis-freetv-app.com-v1-openapi/`.
