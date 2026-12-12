---
name: apisguru-apis-amazonaws-com-qldb-session-2019-07-11-openapi
description: Call the Amazon QLDB Session API (version 2019-07-11, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-qldb-session-2019-07-11-openapi. Use when a task mentions Amazon QLDB Session or operations such as SendCommand.
---

# Amazon QLDB Session

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon QLDB Session API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-qldb-session-2019-07-11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-qldb-session-2019-07-11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://session.qldb.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (1)

- `SendCommand` — `POST /#X-Amz-Target=QLDBSession.SendCommand`: Sends a command to an Amazon QLDB ledger.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-qldb-session-2019-07-11-openapi/`.
