---
name: apisguru-apis-landregistry-gov-uk-deed-1-0-0-swagger
description: Call the Deed API API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-landregistry.gov.uk-deed-1.0.0-swagger. Use when a task mentions Deed API or operations such as addDeed, GET /deed/{deedreference}.
---

# Deed API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Deed API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-landregistry.gov.uk-deed-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-landregistry.gov.uk-deed-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.landregistry.gov.uk/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `addDeed` — `POST /deed/`: Deed
- `GET /deed/{deed_reference}`: Deed

## Verify

Run `bun test` inside `packages/apisguru-apis-landregistry.gov.uk-deed-1.0.0-swagger/`.
