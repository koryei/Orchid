---
name: apisguru-apis-googleapis-com-acceleratedmobilepageurl-v1-openapi
description: Call the Accelerated Mobile Pages (AMP) URL API API (version v1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-acceleratedmobilepageurl-v1-openapi. Use when a task mentions Accelerated Mobile Pages (AMP) URL API or operations such as acceleratedmobilepageurl.ampUrls.batchGet.
---

# Accelerated Mobile Pages (AMP) URL API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Accelerated Mobile Pages (AMP) URL API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-acceleratedmobilepageurl-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-acceleratedmobilepageurl-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://acceleratedmobilepageurl.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `acceleratedmobilepageurl.ampUrls.batchGet` — `POST /v1/ampUrls:batchGet`: Returns AMP URL(s) and equivalent AMP Cache URL(s)(/amp/cache/overviewamp-cache-url-format).

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-acceleratedmobilepageurl-v1-openapi/`.
