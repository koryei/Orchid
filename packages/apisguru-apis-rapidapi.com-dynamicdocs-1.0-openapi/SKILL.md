---
name: apisguru-apis-rapidapi-com-dynamicdocs-1-0-openapi
description: Call the DynamicDocs API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rapidapi.com-dynamicdocs-1.0-openapi. Use when a task mentions DynamicDocs or operations such as compile.
---

# DynamicDocs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DynamicDocs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rapidapi.com-dynamicdocs-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rapidapi.com-dynamicdocs-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dynamicdocs.p.rapidapi.com`.
4. Authentication: API key (`Adv-Security-Token`), API key (`X-RapidAPI-Key`).

## Operations (1)

- `compile` — `POST /templates/{template-token}/compile`: Compile New Document PDF

## Verify

Run `bun test` inside `packages/apisguru-apis-rapidapi.com-dynamicdocs-1.0-openapi/`.
