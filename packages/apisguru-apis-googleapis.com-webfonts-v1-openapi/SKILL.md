---
name: apisguru-apis-googleapis-com-webfonts-v1-openapi
description: Call the Web Fonts Developer API API (version v1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-webfonts-v1-openapi. Use when a task mentions Web Fonts Developer API or operations such as webfonts.webfonts.list.
---

# Web Fonts Developer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Web Fonts Developer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-webfonts-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-webfonts-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://webfonts.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `webfonts.webfonts.list` — `GET /v1/webfonts`: Retrieves the list of fonts currently served by the Google Fonts Developer API.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-webfonts-v1-openapi/`.
