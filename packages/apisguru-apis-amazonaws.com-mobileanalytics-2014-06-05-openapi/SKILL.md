---
name: apisguru-apis-amazonaws-com-mobileanalytics-2014-06-05-openapi
description: Call the Amazon Mobile Analytics API (version 2014-06-05, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mobileanalytics-2014-06-05-openapi. Use when a task mentions Amazon Mobile Analytics or operations such as PutEvents.
---

# Amazon Mobile Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Mobile Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mobileanalytics-2014-06-05-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mobileanalytics-2014-06-05-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mobileanalytics.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (1)

- `PutEvents` — `POST /2014-06-05/events#x-amz-Client-Context`: The PutEvents operation records one or more events.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mobileanalytics-2014-06-05-openapi/`.
