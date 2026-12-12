---
name: apisguru-apis-mastercard-com-billpay-1-0-swagger
description: Call the Bill Payment Validator API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-billpay-1.0-swagger. Use when a task mentions Bill Payment Validator or operations such as POST /isRoutingValid.
---

# Bill Payment Validator

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bill Payment Validator API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-billpay-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-billpay-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com/billpayAPI/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `POST /isRoutingValid`: Bill Payment Validator service returns the processing status for a potential RPPS transaction

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-billpay-1.0-swagger/`.
