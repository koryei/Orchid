---
name: apisguru-apis-nexmo-com-conversation-v2-1-0-1-openapi
description: Call the Conversation API API (version 1.0.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-conversation.v2-1.0.1-openapi. Use when a task mentions Conversation API or operations such as get-conversations, get-events, get-members.
---

# Conversation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Conversation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-conversation.v2-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-conversation.v2-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v0.2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `get-conversations` — `GET /conversations`: List Conversations
- `get-events` — `GET /conversations/{conversation_id}/events`: List Events
- `get-members` — `GET /conversations/{conversation_id}/members`: List Members
- `get-users` — `GET /users`: List Users

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-conversation.v2-1.0.1-openapi/`.
