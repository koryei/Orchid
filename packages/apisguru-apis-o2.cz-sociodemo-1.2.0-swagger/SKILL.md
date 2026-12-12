---
name: apisguru-apis-o2-cz-sociodemo-1-2-0-swagger
description: Call the Socio-demo API API (version 1.2.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-o2.cz-sociodemo-1.2.0-swagger. Use when a task mentions Socio-demo API or operations such as age, gender, getInfo.
---

# Socio-demo API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Socio-demo API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-o2.cz-sociodemo-1.2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-o2.cz-sociodemo-1.2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://developer.o2.cz/sociodemo/sandbox/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `age` — `GET /age/{location}`: Presence in a location aggregated by age
- `gender` — `GET /gender/{location}`: Presence in a location aggregated by gender
- `getInfo` — `GET /info`: Information about versions of application and data.

## Verify

Run `bun test` inside `packages/apisguru-apis-o2.cz-sociodemo-1.2.0-swagger/`.
