---
name: apisguru-apis-mercure-local-0-3-2-openapi
description: Call the The Mercure protocol API (version 0.3.2, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mercure.local-0.3.2-openapi. Use when a task mentions The Mercure protocol or operations such as GET /.well-known/mercure, POST /.well-known/mercure, GET /.well-known/mercure/subscriptions.
---

# The Mercure protocol

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Mercure protocol API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mercure.local-0.3.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mercure.local-0.3.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mercure.local`.
4. Authentication: HTTP Bearer (`Bearer`), API key (`Cookie`).

## Operations (5)

- `GET /.well-known/mercure`: Subscribe to updates
- `POST /.well-known/mercure`: Publish an update
- `GET /.well-known/mercure/subscriptions`: Active subscriptions
- `GET /.well-known/mercure/subscriptions/{topic}`: Active subscriptions for the given topic
- `GET /.well-known/mercure/subscriptions/{topic}/{subscriber}`: Active subscription for the given topic and subscriber

## Verify

Run `bun test` inside `packages/apisguru-apis-mercure.local-0.3.2-openapi/`.
