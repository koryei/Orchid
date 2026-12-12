---
name: apisguru-apis-nytimes-com-community-3-0-0-openapi
description: Call the Community API API (version 3.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nytimes.com-community-3.0.0-openapi. Use when a task mentions Community API or operations such as GETuser-content-by-date-json, GETuser-content-recent-json, GETuser-content-url-json.
---

# Community API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Community API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nytimes.com-community-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nytimes.com-community-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.nytimes.com/svc/community/v3`.
4. Authentication: API key (`api-key`).

## Operations (4)

- `GETuser-content-by-date-json` — `GET /user-content/by-date.json`: Comments by Date
- `GETuser-content-recent-json` — `GET /user-content/recent.json`: Recent User Comments
- `GETuser-content-url-json` — `GET /user-content/url.json`: Comments by URL
- `GETuser-content-user-json` — `GET /user-content/user.json`: Comments by User

## Verify

Run `bun test` inside `packages/apisguru-apis-nytimes.com-community-3.0.0-openapi/`.
