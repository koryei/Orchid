---
name: apisguru-apis-o2-cz-mobility-1-2-0-swagger
description: Call the Mobility API API (version 1.2.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-o2.cz-mobility-1.2.0-swagger. Use when a task mentions Mobility API or operations such as getInfo, transit.
---

# Mobility API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mobility API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-o2.cz-mobility-1.2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-o2.cz-mobility-1.2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://developer.o2.cz/mobility/sandbox/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getInfo` — `GET /info`: Information about versions of application and data.
- `transit` — `GET /transit/{from}/{to}`: Transit between basic residential units

## Verify

Run `bun test` inside `packages/apisguru-apis-o2.cz-mobility-1.2.0-swagger/`.
