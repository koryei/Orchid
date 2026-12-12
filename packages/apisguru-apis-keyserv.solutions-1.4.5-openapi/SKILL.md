---
name: apisguru-apis-keyserv-solutions-1-4-5-openapi
description: Call the KeyServ API (version 1.4.5, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-keyserv.solutions-1.4.5-openapi. Use when a task mentions KeyServ or operations such as KeysApiCurrent, KeysApiCustom, KeysApiExpiry.
---

# KeyServ

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KeyServ API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-keyserv.solutions-1.4.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-keyserv.solutions-1.4.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://keyserv.solutions`.
4. Authentication: none declared in the OpenAPI document.

## Operations (24)

- `KeysApiCurrent` — `GET /v1/KeysApi/Current/{serial}`
- `KeysApiCustom` — `GET /v1/KeysApi/Custom/{serial}`
- `KeysApiExpiry` — `GET /v1/KeysApi/Expiry/{serial}`
- `KeysApiFind` — `GET /v1/KeysApi/Find/{serial}`
- `ProductsApiPatchProduct2` — `POST /v1/ProductsApi`
- `ProductsApiPatchProduct` — `PATCH /v1/ProductsApi`
- `ProductsApiCount` — `POST /v1/ProductsApi/Count`
- `ProductsApiFind` — `POST /v1/ProductsApi/Find`
- `ProductsApiList` — `POST /v1/ProductsApi/List`
- `ProductsApiSave` — `POST /v1/ProductsApi/Save`
- `ProductsApiDeleteProduct2` — `POST /v1/ProductsApi/{serial}`
- `ProductsApiDeleteProduct` — `DELETE /v1/ProductsApi/{serial}`
- `SubscriptionsApiPutSubscription` — `PUT /v1/SubscriptionsApi`
- `SubscriptionsApiPutSubscription2` — `POST /v1/SubscriptionsApi`
- `SubscriptionsApiCount` — `POST /v1/SubscriptionsApi/Count`
- `SubscriptionsApiDisable2` — `POST /v1/SubscriptionsApi/Disable`
- `SubscriptionsApiDisable` — `PATCH /v1/SubscriptionsApi/Disable`
- `SubscriptionsApiEnable2` — `POST /v1/SubscriptionsApi/Enable`
- `SubscriptionsApiEnable` — `PATCH /v1/SubscriptionsApi/Enable`
- `SubscriptionsApiFind` — `POST /v1/SubscriptionsApi/Find`
- `SubscriptionsApiList` — `POST /v1/SubscriptionsApi/List`
- `SubscriptionsApiSave` — `POST /v1/SubscriptionsApi/Save`
- `SubscriptionsApiDeleteSubscription2` — `POST /v1/SubscriptionsApi/{serial}`
- `SubscriptionsApiDeleteSubscription` — `DELETE /v1/SubscriptionsApi/{serial}`

## Verify

Run `bun test` inside `packages/apisguru-apis-keyserv.solutions-1.4.5-openapi/`.
