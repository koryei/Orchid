---
name: apisguru-apis-beanstream-com-1-0-1-swagger
description: Call the Beanstream Payments API (version 1.0.1, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-beanstream.com-1.0.1-swagger. Use when a task mentions Beanstream Payments or operations such as POST /payments, GET /payments/{transId}, POST /payments/{transId}/completions.
---

# Beanstream Payments

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Beanstream Payments API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-beanstream.com-1.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-beanstream.com-1.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.beanstream.com/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (15)

- `POST /payments`: Make Payment
- `GET /payments/{transId}`: Get payment
- `POST /payments/{transId}/completions`: Complete pre-auth
- `POST /payments/{transId}/returns`: Return payment
- `POST /payments/{transId}/void`: Void Transaction
- `POST /profiles`: Create Profile
- `GET /profiles/{profileId}`: Get profile
- `PUT /profiles/{profileId}`: Update Profile
- `DELETE /profiles/{profileId}`: Delete profile
- `GET /profiles/{profileId}/cards`: Get cards
- `POST /profiles/{profileId}/cards`: Add card
- `PUT /profiles/{profileId}/cards/{cardId}`: Update card
- `DELETE /profiles/{profileId}/cards/{cardId}`: Delete card
- `POST /reports`: Search Query
- `POST /scripts/tokenization/tokens`: Tokenize credit card

## Verify

Run `bun test` inside `packages/apisguru-apis-beanstream.com-1.0.1-swagger/`.
