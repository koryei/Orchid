---
name: apisguru-apis-import-io-extraction-1-0-swagger
description: Call the import.io API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-import.io-extraction-1.0-swagger. Use when a task mentions import.io or operations such as GET /extractor/{extractorId}.
---

# import.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the import.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-import.io-extraction-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-import.io-extraction-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://extraction.import.io`.
4. Authentication: API key (`apikey`).

## Operations (1)

- `GET /extractor/{extractorId}`: Query by extractor endpoint, adhoc runs only.

## Verify

Run `bun test` inside `packages/apisguru-apis-import.io-extraction-1.0-swagger/`.
