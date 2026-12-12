---
name: apisguru-apis-peoplefinderspro-com-1-0-0-openapi
description: Call the Self Service Developer API API (version 1.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-peoplefinderspro.com-1.0.0-openapi. Use when a task mentions Self Service Developer API or operations such as POST /address/autocomplete, POST /contact/enrich, POST /email/enrich.
---

# Self Service Developer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Self Service Developer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-peoplefinderspro.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-peoplefinderspro.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.peoplefinderspro.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `POST /address/autocomplete`: Search
- `POST /contact/enrich`: Search
- `POST /email/enrich`: Search
- `Search` — `POST /identity/verify_id`: Search
- `POST /phone/enrich`: Search

## Verify

Run `bun test` inside `packages/apisguru-apis-peoplefinderspro.com-1.0.0-openapi/`.
