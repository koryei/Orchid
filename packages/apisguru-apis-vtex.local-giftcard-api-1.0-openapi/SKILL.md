---
name: apisguru-apis-vtex-local-giftcard-api-1-0-openapi
description: Call the GiftCard API API (version 1.0, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-giftcard-api-1.0-openapi. Use when a task mentions GiftCard API or operations such as CreateGiftCard, GetGiftCardusingJSON, GetGiftCardbyID.
---

# GiftCard API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GiftCard API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-giftcard-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-giftcard-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (11)

- `CreateGiftCard` — `POST /giftcards`: Create GiftCard
- `GetGiftCardusingJSON` — `POST /giftcards/_search`: Get GiftCard using JSON
- `GetGiftCardbyID` — `GET /giftcards/{giftCardID}`: Get GiftCard by ID
- `GetGiftCardTransactions` — `GET /giftcards/{giftCardID}/transactions`: Get GiftCard Transactions
- `CreateGiftCardTransaction` — `POST /giftcards/{giftCardID}/transactions`: Create GiftCard Transaction
- `GetGiftCardTransactionbyID` — `GET /giftcards/{giftCardID}/transactions/{transactionID}`: Get GiftCard Transaction by ID
- `GetTransactionAuthorizations` — `GET /giftcards/{giftCardID}/transactions/{transactionID}/authorization`: Get Transaction Authorizations
- `GetTransactionCancellations` — `GET /giftcards/{giftCardID}/transactions/{transactionID}/cancellations`: Get Transaction Cancellations
- `CancelGiftCardTransaction` — `POST /giftcards/{giftCardID}/transactions/{transactionID}/cancellations`: Cancel GiftCard Transaction
- `GetTransactionSettlements` — `GET /giftcards/{giftCardID}/transactions/{transactionID}/settlements`: Get Transaction Settlements
- `SettleGiftCardTransaction` — `POST /giftcards/{giftCardID}/transactions/{transactionID}/settlements`: Settle GiftCard Transaction

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-giftcard-api-1.0-openapi/`.
