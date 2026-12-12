---
name: apisguru-apis-amazonaws-com-runtime-lex-2016-11-28-openapi
description: Call the Amazon Lex Runtime Service API (version 2016-11-28, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-runtime.lex-2016-11-28-openapi. Use when a task mentions Amazon Lex Runtime Service or operations such as PutSession, DeleteSession, GetSession.
---

# Amazon Lex Runtime Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Lex Runtime Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-runtime.lex-2016-11-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-runtime.lex-2016-11-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://runtime.lex.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (5)

- `PutSession` — `POST /bot/{botName}/alias/{botAlias}/user/{userId}/session`: Creates a new session or modifies an existing session with an Amazon Lex bot.
- `DeleteSession` — `DELETE /bot/{botName}/alias/{botAlias}/user/{userId}/session`: Removes session information for a specified bot, alias, and user ID.
- `GetSession` — `GET /bot/{botName}/alias/{botAlias}/user/{userId}/session/`: Returns session information for a specified bot, alias, and user ID.
- `PostContent` — `POST /bot/{botName}/alias/{botAlias}/user/{userId}/content#Content-Type`: Sends user input (text or speech) to Amazon Lex.
- `PostText` — `POST /bot/{botName}/alias/{botAlias}/user/{userId}/text`: Sends user input to Amazon Lex.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-runtime.lex-2016-11-28-openapi/`.
