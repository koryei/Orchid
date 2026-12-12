---
name: apisguru-apis-data-gov-3-0-swagger
description: Call the Regulations.gov API (version 3.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-data.gov-3.0-swagger. Use when a task mentions Regulations.gov or operations such as docket, document, documents.
---

# Regulations.gov

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Regulations.gov API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-data.gov-3.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-data.gov-3.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.data.gov/regulations/v3`.
4. Authentication: API key (`apikey`).

## Operations (3)

- `docket` — `GET /docket.{response_format}`: Returns Docket information
- `document` — `GET /document.{response_format}`: Returns Document information
- `documents` — `GET /documents.{response_format}`: Search for Documents

## Verify

Run `bun test` inside `packages/apisguru-apis-data.gov-3.0-swagger/`.
