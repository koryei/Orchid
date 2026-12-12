---
name: apisguru-apis-beezup-com-2-0-openapi
description: Call the BeezUP Merchant API API (version 2.0, 226 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-beezup.com-2.0-openapi. Use when a task mentions BeezUP Merchant API or operations such as ChangeOrderListV3, ChangeOrderListV2, ClearMerchantOrderInfoListV3.
---

# BeezUP Merchant API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BeezUP Merchant API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-beezup.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-beezup.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.beezup.com`.
4. Authentication: API key (`apikey`).

## Operations (25 of 226 shown)

- `ChangeOrderListV3` — `POST /orders/v3/batches/changeOrders`: Send a batch of operations to change your marketplace Order information: accept, ship, etc. (max…
- `ChangeOrderListV2` — `POST /orders/v3/batches/changeOrders/{changeOrderType}`: Send a batch of operations to change your marketplace Order information: accept, ship, etc. (max…
- `ClearMerchantOrderInfoListV3` — `POST /orders/v3/batches/clearMerchantOrderInfos`: Send a batch of operations to clear an Order's merchant information (max 100 items per call)
- `SetMerchantOrderInfoListV3` — `POST /orders/v3/batches/setMerchantOrderInfos`: Send a batch of operations to set an Order's merchant information (max 100 items per call)
- `HarvestAllV3` — `POST /orders/v3/harvest`: Send harvest request to all your marketplaces
- `GetOrderListFullV3` — `POST /orders/v3/list/full`: Get a paginated list of all Orders with all Order and Order Item(s) properties
- `GetOrderListLightV3` — `POST /orders/v3/list/light`: Get a paginated list of all Orders without details
- `GetOrderManagementReadyMarketplaceBusinessCode` — `GET /orders/v3/lov/orderManagementReadyMarketplaceBusinessCode`: Get the list of MarketplaceBusinessCode ready for Order Management
- `GetMarketplaceAccountsSynchronizationV3` — `GET /orders/v3/status`: Get current synchronization status between your marketplaces and BeezUP accounts
- `HarvestAccount` — `POST /orders/v3/{marketplaceTechnicalCode}/{accountId}/harvest`: Send harvest request for an Account
- `GetOrderV3` — `GET /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}`: Get full Order and Order Item(s) properties
- `HeadOrderV3` — `HEAD /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}`: Get the meta information about the order (ETag, Last-Modified)
- `ClearMerchantOrderInfoV3` — `POST /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}/clearMerchantOrderInfo`: Clear an Order's merchant information
- `HarvestOrderV3` — `POST /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}/harvest`: Send harvest request for a single Order
- `GetOrderHistoryV3` — `GET /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}/history`: Get an Order's harvest and change history
- `GetOrderChangeReportingV3` — `GET /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}/history/{orderChangeExecutionUUID}`: Get the order change reporting
- `SetMerchantOrderInfoV3` — `POST /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}/setMerchantOrderInfo`: Set an Order's merchant information
- `ChangeOrderV3` — `POST /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}/{changeOrderType}`: Change your marketplace Order Information (accept, ship, etc.)
- `GetChannelsIndex` — `GET /v2/public/channels/`: Get public channel index
- `GetChannels` — `GET /v2/public/channels/{countryIsoCode}`: The channel list for one country
- `GetPublicLovIndex` — `GET /v2/public/lov/`: Get all list names
- `GetPublicListOfValues` — `GET /v2/public/lov/{listName}`: Get the list of values related to this list name
- `Login` — `POST /v2/public/security/login`: Login
- `LostPassword` — `POST /v2/public/security/lostpassword`: Lost password
- `Register` — `POST /v2/public/security/register`: User Registration

## Verify

Run `bun test` inside `packages/apisguru-apis-beezup.com-2.0-openapi/`.
