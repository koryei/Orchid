---
name: apisguru-apis-amazonaws-com-personalize-runtime-2018-05-22-ad0dc
description: Call the Amazon Personalize Runtime API (version 2018-05-22, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-personalize-runtime-2018-05-22-openapi. Use when a task mentions Amazon Personalize Runtime or operations such as GetPersonalizedRanking, GetRecommendations.
---

# Amazon Personalize Runtime

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Personalize Runtime API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-personalize-runtime-2018-05-22-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-personalize-runtime-2018-05-22-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://personalize-runtime.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (2)

- `GetPersonalizedRanking` — `POST /personalize-ranking`: Re-ranks a list of recommended items for the given user.
- `GetRecommendations` — `POST /recommendations`: Returns a list of recommended items.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-personalize-runtime-2018-05-22-openapi/`.
