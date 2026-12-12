---
name: apisguru-apis-transavia-com-1-0-swagger
description: Call the Airports API v2 API (version 1.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-transavia.com-1.0-swagger. Use when a task mentions Airports API v2 or operations such as 58d8bcb7a9e6240e200cff24, 58d8bcb8a9e6240e200cff26, 58d8bcb8a9e6240e200cff27.
---

# Airports API v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Airports API v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-transavia.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-transavia.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.transavia.com/v2/airports`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (5)

- `58d8bcb7a9e6240e200cff24` — `GET /`: All airports
- `58d8bcb8a9e6240e200cff26` — `GET /countrycode/{countryCode}`: Airport(s) by country code.
- `58d8bcb8a9e6240e200cff27` — `GET /nearest`: Nearest airport(s) by geo coordinates.
- `58d8bcb8a9e6240e200cff28` — `GET /nearest/{id}`: Nearest airport(s) by airport id.
- `58d8bcb7a9e6240e200cff25` — `GET /{id}`: Airport by id.

## Verify

Run `bun test` inside `packages/apisguru-apis-transavia.com-1.0-swagger/`.
