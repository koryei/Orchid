---
name: apisguru-apis-d7networks-com-1-0-2-openapi
description: Call the D7SMS API (version 1.0.2, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-d7networks.com-1.0.2-openapi. Use when a task mentions D7SMS or operations such as BalanceGet, SendPost, SendbatchPost.
---

# D7SMS

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the D7SMS API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-d7networks.com-1.0.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-d7networks.com-1.0.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rest-api.d7networks.com/secure`.
4. Authentication: HTTP Basic (`auth`).

## Operations (3)

- `BalanceGet` — `GET /balance`: Balance
- `SendPost` — `POST /send`: SendSMS
- `SendbatchPost` — `POST /sendbatch`: Bulk SMS

## Verify

Run `bun test` inside `packages/apisguru-apis-d7networks.com-1.0.2-openapi/`.
