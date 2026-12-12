---
name: apisguru-apis-calorieninjas-com-1-0-0-openapi
description: Call the CalorieNinjas API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-calorieninjas.com-1.0.0-openapi. Use when a task mentions CalorieNinjas or operations such as GET /v1/nutrition.
---

# CalorieNinjas

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CalorieNinjas API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-calorieninjas.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-calorieninjas.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `api.calorieninjas.com`.
4. Authentication: API key (`x-api-key`).

## Operations (1)

- `GET /v1/nutrition`: Get nutrition text for an input string containing food and beverage words.

## Verify

Run `bun test` inside `packages/apisguru-apis-calorieninjas.com-1.0.0-openapi/`.
