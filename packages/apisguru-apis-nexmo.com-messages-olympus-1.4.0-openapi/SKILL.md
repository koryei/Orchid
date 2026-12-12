---
name: apisguru-apis-nexmo-com-messages-olympus-1-4-0-openapi
description: Call the Messages API API (version 1.4.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-messages-olympus-1.4.0-openapi. Use when a task mentions Messages API or operations such as SendMessage.
---

# Messages API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Messages API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-messages-olympus-1.4.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-messages-olympus-1.4.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v1/messages`.
4. Authentication: HTTP Basic (`basicAuth`), HTTP Bearer (`bearerAuth`).

## Operations (1)

- `SendMessage` — `POST /`: Send a message to the given channel.

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-messages-olympus-1.4.0-openapi/`.
