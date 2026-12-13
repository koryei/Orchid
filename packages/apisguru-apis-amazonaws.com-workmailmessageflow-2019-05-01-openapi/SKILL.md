---
name: apisguru-apis-amazonaws-com-workmailmessageflow-2019-05-01-2d075
description: Call the Amazon WorkMail Message Flow API (version 2019-05-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-workmailmessageflow-2019-05-01-openapi. Use when a task mentions Amazon WorkMail Message Flow or operations such as GetRawMessageContent, PutRawMessageContent.
---

# Amazon WorkMail Message Flow

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon WorkMail Message Flow API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-workmailmessageflow-2019-05-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-workmailmessageflow-2019-05-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://workmailmessageflow.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (2)

- `GetRawMessageContent` — `GET /messages/{messageId}`: Retrieves the raw content of an in-transit email message, in MIME format.
- `PutRawMessageContent` — `POST /messages/{messageId}`: Updates the raw content of an in-transit email message, in MIME format.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-workmailmessageflow-2019-05-01-openapi/`.
