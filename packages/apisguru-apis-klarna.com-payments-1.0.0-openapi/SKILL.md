---
name: apisguru-apis-klarna-com-payments-1-0-0-openapi
description: Call the Klarna Payments API V1 API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-klarna.com-payments-1.0.0-openapi. Use when a task mentions Klarna Payments API V1 or operations such as cancelAuthorization, purchaseToken, createOrder.
---

# Klarna Payments API V1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Klarna Payments API V1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-klarna.com-payments-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-klarna.com-payments-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.klarna.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `cancelAuthorization` — `DELETE /payments/v1/authorizations/{authorizationToken}`: Cancel an existing authorization
- `purchaseToken` — `POST /payments/v1/authorizations/{authorizationToken}/customer-token`: Generate a consumer token
- `createOrder` — `POST /payments/v1/authorizations/{authorizationToken}/order`: Create a new order
- `createCreditSession` — `POST /payments/v1/sessions`: Create a new payment session
- `readCreditSession` — `GET /payments/v1/sessions/{session_id}`: Read an existing payment session
- `updateCreditSession` — `POST /payments/v1/sessions/{session_id}`: Update an existing payment session

## Verify

Run `bun test` inside `packages/apisguru-apis-klarna.com-payments-1.0.0-openapi/`.
