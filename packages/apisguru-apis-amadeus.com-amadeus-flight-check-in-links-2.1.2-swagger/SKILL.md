---
name: apisguru-apis-amadeus-com-amadeus-flight-check-in-links-2-52f24
description: Call the Flight Check-in Links API (version 2.1.2, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-flight-check-in-links-2.1.2-swagger. Use when a task mentions Flight Check-in Links or operations such as getCheckinURLs.
---

# Flight Check-in Links

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Flight Check-in Links API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-flight-check-in-links-2.1.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-flight-check-in-links-2.1.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getCheckinURLs` — `GET /reference-data/urls/checkin-links`: Lists Check-in URLs.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-flight-check-in-links-2.1.2-swagger/`.
