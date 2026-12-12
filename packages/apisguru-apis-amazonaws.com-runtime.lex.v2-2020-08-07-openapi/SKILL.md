---
name: apisguru-apis-amazonaws-com-runtime-lex-v2-2020-08-07-openapi
description: Call the Amazon Lex Runtime V2 API (version 2020-08-07, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-runtime.lex.v2-2020-08-07-openapi. Use when a task mentions Amazon Lex Runtime V2 or operations such as GetSession, PutSession, DeleteSession.
---

# Amazon Lex Runtime V2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Lex Runtime V2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-runtime.lex.v2-2020-08-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-runtime.lex.v2-2020-08-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://runtime-v2-lex.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (5)

- `GetSession` — `GET /bots/{botId}/botAliases/{botAliasId}/botLocales/{localeId}/sessions/{sessionId}`: Returns session information for a specified bot, alias, and user.
- `PutSession` — `POST /bots/{botId}/botAliases/{botAliasId}/botLocales/{localeId}/sessions/{sessionId}`: Creates a new session or modifies an existing session with an Amazon Lex V2 bot.
- `DeleteSession` — `DELETE /bots/{botId}/botAliases/{botAliasId}/botLocales/{localeId}/sessions/{sessionId}`: Removes session information for a specified bot, alias, and user ID.
- `RecognizeText` — `POST /bots/{botId}/botAliases/{botAliasId}/botLocales/{localeId}/sessions/{sessionId}/text`: Sends user input to Amazon Lex V2.
- `RecognizeUtterance` — `POST /bots/{botId}/botAliases/{botAliasId}/botLocales/{localeId}/sessions/{sessionId}/utterance#Content-Type`: Sends user input to Amazon Lex V2.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-runtime.lex.v2-2020-08-07-openapi/`.
