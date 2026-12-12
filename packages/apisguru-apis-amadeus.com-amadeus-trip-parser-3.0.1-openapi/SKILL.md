---
name: apisguru-apis-amadeus-com-amadeus-trip-parser-3-0-1-openapi
description: Call the Trip Parser API (version 3.0.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-trip-parser-3.0.1-openapi. Use when a task mentions Trip Parser or operations such as PostTripParserRequest.
---

# Trip Parser

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Trip Parser API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-trip-parser-3.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-trip-parser-3.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v3`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `PostTripParserRequest` — `POST /travel/trip-parser`: POST Trip Parser request

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-trip-parser-3.0.1-openapi/`.
