---
name: apisguru-apis-parliament-uk-now-v1-openapi
description: Call the Annunciator content API API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-now-v1-openapi. Use when a task mentions Annunciator content API or operations such as GET /api/Message/message/{annunciator}/current, GET /api/Message/message/{annunciator}/{date}.
---

# Annunciator content API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Annunciator content API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-now-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-now-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /api/Message/message/{annunciator}/current`: Return the current message by annunciator type
- `GET /api/Message/message/{annunciator}/{date}`: Return the most recent message by annunciator after date time specified

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-now-v1-openapi/`.
