---
name: apisguru-apis-parliament-uk-writtenquestions-v1-openapi
description: Call the Written Questions Service API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-writtenquestions-v1-openapi. Use when a task mentions Written Questions Service API or operations such as GET /api/dailyreports/dailyreports, GET /api/writtenquestions/questions, GET /api/writtenquestions/questions/{date}/{uin}.
---

# Written Questions Service API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Written Questions Service API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-writtenquestions-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-writtenquestions-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `GET /api/dailyreports/dailyreports`: Returns a list of daily reports
- `GET /api/writtenquestions/questions`: Returns a list of written questions
- `GET /api/writtenquestions/questions/{date}/{uin}`: Returns a written question
- `GET /api/writtenquestions/questions/{id}`: Returns a written question
- `GET /api/writtenstatements/statements`: Returns a list of written statements
- `GET /api/writtenstatements/statements/{date}/{uin}`: Returns a written statemnet
- `GET /api/writtenstatements/statements/{id}`: Returns a written statement

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-writtenquestions-v1-openapi/`.
