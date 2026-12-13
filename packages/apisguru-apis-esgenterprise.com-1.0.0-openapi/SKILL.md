---
name: apisguru-apis-esgenterprise-com-1-0-0-openapi
description: Call the ESG Rating Data API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-esgenterprise.com-1.0.0-openapi. Use when a task mentions ESG Rating Data or operations such as GET /search.
---

# ESG Rating Data

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ESG Rating Data API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-esgenterprise.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-esgenterprise.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tf689y3hbj.execute-api.us-east-1.amazonaws.com/prod/authorization`.
4. Authentication: API key (`apikey`).

## Operations (1)

- `GET /search`: List all company ESG Ratings

## Verify

Run `bun test` inside `packages/apisguru-apis-esgenterprise.com-1.0.0-openapi/`.
