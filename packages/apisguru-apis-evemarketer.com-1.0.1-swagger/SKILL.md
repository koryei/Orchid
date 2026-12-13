---
name: apisguru-apis-evemarketer-com-1-0-1-swagger
description: Call the EVEMarketer Marketstat API API (version 1.0.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-evemarketer.com-1.0.1-swagger. Use when a task mentions EVEMarketer Marketstat API or operations such as GET /marketstat, POST /marketstat, GET /marketstat/json.
---

# EVEMarketer Marketstat API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EVEMarketer Marketstat API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-evemarketer.com-1.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-evemarketer.com-1.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.evemarketer.com/ec`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /marketstat`: XML Marketstat
- `POST /marketstat`: XML Marketstat
- `GET /marketstat/json`: JSON Marketstat
- `POST /marketstat/json`: JSON Marketstat

## Verify

Run `bun test` inside `packages/apisguru-apis-evemarketer.com-1.0.1-swagger/`.
