---
name: apisguru-apis-apideck-com-sms-10-0-0-openapi
description: Call the SMS API API (version 10.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-sms-10.0.0-openapi. Use when a task mentions SMS API or operations such as messagesAll, messagesAdd, messagesOne.
---

# SMS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SMS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-sms-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-sms-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (5)

- `messagesAll` — `GET /sms/messages`: List Messages
- `messagesAdd` — `POST /sms/messages`: Create Message
- `messagesOne` — `GET /sms/messages/{id}`: Get Message
- `messagesDelete` — `DELETE /sms/messages/{id}`: Delete Message
- `messagesUpdate` — `PATCH /sms/messages/{id}`: Update Message

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-sms-10.0.0-openapi/`.
