---
name: apisguru-apis-shorten-rest-1-0-0-openapi
description: Call the Shorten.REST API Documentation API (version 1.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-shorten.rest-1.0.0-openapi. Use when a task mentions Shorten.REST API Documentation or operations such as GetAlias, UpdateAlias, CreateAlias.
---

# Shorten.REST API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Shorten.REST API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-shorten.rest-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-shorten.rest-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.shorten.rest`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (7)

- `GetAlias` — `GET /aliases`: Get alias
- `UpdateAlias` — `PUT /aliases`: Update alias
- `CreateAlias` — `POST /aliases`: Create alias
- `DeleteAlias` — `DELETE /aliases`: Delete alias
- `GetAliases` — `GET /aliases/all`: Get aliases by domain
- `GetClicks` — `GET /clicks`: Get clicks
- `GetStatistics` — `POST /clicks/pg`: Get clicks statistics

## Verify

Run `bun test` inside `packages/apisguru-apis-shorten.rest-1.0.0-openapi/`.
