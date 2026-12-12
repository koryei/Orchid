---
name: apisguru-apis-codesearch-debian-net-1-4-0-openapi
description: Call the Debian Code Search API (version 1.4.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-codesearch.debian.net-1.4.0-openapi. Use when a task mentions Debian Code Search or operations such as search, searchperpackage.
---

# Debian Code Search

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Debian Code Search API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codesearch.debian.net-1.4.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-codesearch.debian.net-1.4.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://codesearch.debian.net/api/v1`.
4. Authentication: API key (`apikey`).

## Operations (2)

- `search` — `GET /search`: Searches through source code
- `searchperpackage` — `GET /searchperpackage`: Like /search, but aggregates per package

## Verify

Run `bun test` inside `packages/apisguru-apis-codesearch.debian.net-1.4.0-openapi/`.
