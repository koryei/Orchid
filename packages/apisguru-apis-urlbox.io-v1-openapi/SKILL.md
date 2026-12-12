---
name: apisguru-apis-urlbox-io-v1-openapi
description: Call the Urlbox API API (version v1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-urlbox.io-v1-openapi. Use when a task mentions Urlbox API or operations such as renderSync.
---

# Urlbox API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Urlbox API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-urlbox.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-urlbox.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.urlbox.io`.
4. Authentication: HTTP Bearer (`SecretKey`).

## Operations (1)

- `renderSync` — `POST /v1/render/sync`: Render a URL as an image or video

## Verify

Run `bun test` inside `packages/apisguru-apis-urlbox.io-v1-openapi/`.
