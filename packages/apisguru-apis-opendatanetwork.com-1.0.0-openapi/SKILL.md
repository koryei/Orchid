---
name: apisguru-apis-opendatanetwork-com-1-0-0-openapi
description: Call the ODN API API (version 1.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-opendatanetwork.com-1.0.0-openapi. Use when a task mentions ODN API or operations such as Find all available data for some entities, Get constraint permutations for entities, Create a map.
---

# ODN API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ODN API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-opendatanetwork.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-opendatanetwork.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.opendatanetwork.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `Find all available data for some entities` — `GET /data/v1/availability/`: Find all available data for some entities
- `Get constraint permutations for entities` — `GET /data/v1/constraint/{variable}`: Get constraint permutations for entities
- `Create a map` — `GET /data/v1/map/new`: Create a map
- `Get values for variables` — `GET /data/v1/values`: Get values for variables
- `Get Entities` — `GET /entity/v1`: Get Entities
- `Find the relatives of an entity` — `GET /entity/v1/{relation}`: Find the relatives of an entity
- `Get datasets` — `GET /search/v1/dataset`: Get datasets
- `Get questions` — `GET /search/v1/question`: Get questions
- `Get suggestions` — `GET /suggest/v1/{type}`: Get suggestions

## Verify

Run `bun test` inside `packages/apisguru-apis-opendatanetwork.com-1.0.0-openapi/`.
