---
name: apisguru-apis-sheerseo-com-0-0-1-swagger
description: Call the SheerSEO API API (version 0.0.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sheerseo.com-0.0.1-swagger. Use when a task mentions SheerSEO API or operations such as rankCollect, rankSubmit, serpCollect.
---

# SheerSEO API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SheerSEO API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sheerseo.com-0.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sheerseo.com-0.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.sheerseo.com/seo/api`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (4)

- `rankCollect` — `POST /rank-collect`: Submit serp jobs
- `rankSubmit` — `POST /rank-submit`: Submit rank jobs
- `serpCollect` — `POST /serp-collect`: Submit serp jobs
- `serpSubmit` — `POST /serp-submit`: Submit serp jobs

## Verify

Run `bun test` inside `packages/apisguru-apis-sheerseo.com-0.0.1-swagger/`.
