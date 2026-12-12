---
name: apisguru-apis-moonmoonmoonmoon-com-1-0-swagger
description: Call the Moon by Ai Weiwei & Olafur Eliasson API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-moonmoonmoonmoon.com-1.0-swagger. Use when a task mentions Moon by Ai Weiwei & Olafur Eliasson or operations such as Markshashtags, Marksindex.
---

# Moon by Ai Weiwei & Olafur Eliasson

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Moon by Ai Weiwei & Olafur Eliasson API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-moonmoonmoonmoon.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-moonmoonmoonmoon.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://moonmoonmoonmoon.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `Markshashtags` — `GET /api/hashtags`: Fetches popular hashtags or marks tagged with specified hashtag
- `Marksindex` — `GET /api/marks`: Fetches marks

## Verify

Run `bun test` inside `packages/apisguru-apis-moonmoonmoonmoon.com-1.0-swagger/`.
