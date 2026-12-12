---
name: apisguru-apis-link-fish-2018-07-05-swagger
description: Call the link.fish API API (version 2018-07-05, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-link.fish-2018-07-05-swagger. Use when a task mentions link.fish API or operations such as GET /Urls/apps, GET /Urls/browser-data, GET /Urls/browser-screenshot.
---

# link.fish API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the link.fish API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-link.fish-2018-07-05-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-link.fish-2018-07-05-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.link.fish`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (8)

- `GET /Urls/apps`: Get mobile apps
- `GET /Urls/browser-data`: Extract data (browser)
- `GET /Urls/browser-screenshot`: Generate screenshot (browser)
- `GET /Urls/data`: Extract data
- `GET /Urls/data-raw`: Return data of JSON/XML
- `GET /Urls/data-tabular`: Return tabular data
- `GET /Urls/geo-coordinates`: Get geo coordinates
- `GET /Urls/social-media`: Get social media accounts

## Verify

Run `bun test` inside `packages/apisguru-apis-link.fish-2018-07-05-swagger/`.
