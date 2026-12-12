---
name: apisguru-apis-amadeus-com-amadeus-airline-code-lookup-1-1-3cbc1
description: Call the Airline Code Lookup API API (version 1.1.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-airline-code-lookup-1.1.1-swagger. Use when a task mentions Airline Code Lookup API or operations such as getairlines.
---

# Airline Code Lookup API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Airline Code Lookup API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-airline-code-lookup-1.1.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-airline-code-lookup-1.1.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getairlines` — `GET /reference-data/airlines`: Return airlines information.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-airline-code-lookup-1.1.1-swagger/`.
