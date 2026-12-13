---
name: apisguru-apis-amazonaws-com-personalize-events-2018-03-22-1ab24
description: Call the Amazon Personalize Events API (version 2018-03-22, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-personalize-events-2018-03-22-openapi. Use when a task mentions Amazon Personalize Events or operations such as PutEvents, PutItems, PutUsers.
---

# Amazon Personalize Events

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Personalize Events API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-personalize-events-2018-03-22-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-personalize-events-2018-03-22-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://personalize-events.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (3)

- `PutEvents` — `POST /events`: Records user interaction event data.
- `PutItems` — `POST /items`: Adds one or more items to an Items dataset.
- `PutUsers` — `POST /users`: Adds one or more users to a Users dataset.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-personalize-events-2018-03-22-openapi/`.
