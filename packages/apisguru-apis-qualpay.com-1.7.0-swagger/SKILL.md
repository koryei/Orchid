---
name: apisguru-apis-qualpay-com-1-7-0-swagger
description: Call the Qualpay Payment Gateway API API (version 1.7.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-qualpay.com-1.7.0-swagger. Use when a task mentions Qualpay Payment Gateway API or operations such as Get Card Type Information, Authorization, Batch Close.
---

# Qualpay Payment Gateway API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Qualpay Payment Gateway API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-qualpay.com-1.7.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-qualpay.com-1.7.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api-test.qualpay.com/pg`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (14)

- `Get Card Type Information` — `POST /ardef`: Get Card type Information for Visa, Mastercard, and Discover
- `Authorization` — `POST /auth`: Authorize Transaction
- `Batch Close` — `POST /batchClose`: Close Batch
- `Capture` — `POST /capture/{pgIdOrig}`: Capture an Authorized Transaction
- `Credit` — `POST /credit`: Issue Credit to Cardholder
- `Send Receipt` — `POST /emailReceipt/{pgId}`: Send Transaction Receipt Email
- `Expire` — `POST /expireToken`: Expire Token
- `Force` — `POST /force`: Force Transaction Approval
- `Recharge` — `POST /recharge/{pgIdOrig}`: Recharge Previously Settled Transaction
- `Refund` — `POST /refund/{pgIdOrig}`: Refund Previously Captured Transaction
- `Sale` — `POST /sale`: Sale (Auth + Capture)
- `Tokenize` — `POST /tokenize`: Tokenize Card
- `Verify` — `POST /verify`: Verify Card
- `Void` — `POST /void/{pgIdOrig}`: Void a Previously Authorized Transaction

## Verify

Run `bun test` inside `packages/apisguru-apis-qualpay.com-1.7.0-swagger/`.
