---
name: apisguru-apis-api2cart-com-1-1-openapi
description: Call the Swagger API2Cart API (version 1.1, 147 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-api2cart.com-1.1-openapi. Use when a task mentions Swagger API2Cart or operations such as AccountCartAdd, AccountCartList, AccountConfigUpdate.
---

# Swagger API2Cart

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Swagger API2Cart API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-api2cart.com-1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-api2cart.com-1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.api2cart.com/v1.1`.
4. Authentication: API key (`apikey`), API key (`storekey`).

## Operations (25 of 147 shown)

- `AccountCartAdd` — `POST /account.cart.add.json`: Add store to the account
- `AccountCartList` — `GET /account.cart.list.json`: Get list of carts.
- `AccountConfigUpdate` — `PUT /account.config.update.json`: Update configs in the API2Cart database.
- `AccountFailedWebhooks` — `GET /account.failed_webhooks.json`: List webhooks that was not delivered to the callback.
- `AccountSupportedPlatforms` — `GET /account.supported_platforms.json`: Get list of supported platforms
- `AttributeAdd` — `POST /attribute.add.json`: Add new attribute
- `AttributeAssignGroup` — `POST /attribute.assign.group.json`: Assign attribute to the group
- `AttributeAssignSet` — `POST /attribute.assign.set.json`: Assign attribute to the attribute set
- `AttributeAttributesetList` — `GET /attribute.attributeset.list.json`: Get attributeset list
- `AttributeCount` — `GET /attribute.count.json`: Get attributes count
- `AttributeDelete` — `DELETE /attribute.delete.json`: Delete attribute from store
- `AttributeGroupList` — `GET /attribute.group.list.json`: Get attribute group list
- `AttributeInfo` — `GET /attribute.info.json`: Get attribute info
- `AttributeList` — `GET /attribute.list.json`: Get attributes list
- `AttributeTypeList` — `GET /attribute.type.list.json`: Get list of supported attributes types
- `AttributeUnassignGroup` — `POST /attribute.unassign.group.json`: Unassign attribute from group
- `AttributeUnassignSet` — `POST /attribute.unassign.set.json`: Unassign attribute from attribute set
- `AttributeUpdate` — `POST /attribute.update.json`: Update attribute data
- `BasketInfo` — `GET /basket.info.json`: Retrieve basket information.
- `BasketItemAdd` — `POST /basket.item.add.json`: Add item to basket
- `BasketLiveShippingServiceCreate` — `POST /basket.live_shipping_service.create.json`: Create live shipping rate service.
- `BasketLiveShippingServiceDelete` — `DELETE /basket.live_shipping_service.delete.json`: Delete live shipping rate service.
- `BasketLiveShippingServiceList` — `GET /basket.live_shipping_service.list.json`: Retrieve a list of live shipping rate services.
- `BridgeDelete` — `POST /bridge.delete.json`: Delete bridge from the store.
- `BridgeDownload` — `GET /bridge.download.file`: Download bridge for store

## Verify

Run `bun test` inside `packages/apisguru-apis-api2cart.com-1.1-openapi/`.
