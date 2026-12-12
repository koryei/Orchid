---
name: apisguru-apis-vtex-local-giftcard-hub-api-1-0-openapi
description: Call the GiftCard Hub API API (version 1.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-giftcard-hub-api-1.0-openapi. Use when a task mentions GiftCard Hub API or operations such as ListAllGiftCardProviders, Create/UpdateGiftCardProviderbyID, DeleteGiftCardProviderbyID.
---

# GiftCard Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GiftCard Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-giftcard-hub-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-giftcard-hub-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (15)

- `ListAllGiftCardProviders` — `GET /giftcardproviders`: List All GiftCard Providers
- `Create/UpdateGiftCardProviderbyID` — `PUT /giftcardproviders/{giftCardProviderID}`: Create/Update GiftCard Provider by ID
- `DeleteGiftCardProviderbyID` — `DELETE /giftcardproviders/{giftCardProviderID}`: Delete GiftCard Provider by ID
- `CreateGiftCardinGiftCardProvider` — `POST /giftcardproviders/{giftCardProviderID}/giftcards`: Create GiftCard in GiftCard Provider
- `GetGiftCardfromGiftCardProvider` — `POST /giftcardproviders/{giftCardProviderID}/giftcards/_search`: Get GiftCard from GiftCard Provider
- `GetGiftCardfromGiftCardProviderbyID` — `GET /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}`: Get GiftCard from GiftCard Provider by ID
- `ListAllGiftCardTransactions` — `GET /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions`: List All GiftCard Transactions
- `CreateGiftCardTransaction` — `POST /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions`: Create GiftCard Transaction
- `ListAllGiftCardCancellationTransactions` — `GET /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{tId}/cancellations`: List All GiftCard Cancellation Transactions
- `CreateGiftCardCancellationTransaction` — `POST /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{tId}/cancellations`: Create GiftCard Cancellation Transaction
- `ListAllGiftCardSettlementTransactions` — `GET /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{tId}/settlements`: List All GiftCard Settlement Transactions
- `CreateGiftCardSettlementTransaction` — `POST /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{tId}/settlements`: Create GiftCard Settlement Transaction
- `GetGiftCardTransactionbyID` — `GET /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{transactionID}`: Get GiftCard Transaction by ID
- `GetGiftCardAuthorizationTransaction` — `GET /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{transactionID}/authorization`: Get GiftCard Authorization Transaction
- `GetGiftCardProviderbyID` — `GET /giftcardproviders/{giftCardProviderId}`: Get GiftCard Provider by ID

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-giftcard-hub-api-1.0-openapi/`.
