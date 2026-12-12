---
name: apisguru-apis-vtex-local-checkout-api-1-0-openapi
description: Call the Checkout API API (version 1.0, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-checkout-api-1.0-openapi. Use when a task mentions Checkout API or operations such as ProcessOrder, CreateANewCart, GetCartInformationById.
---

# Checkout API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Checkout API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-checkout-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-checkout-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 32 shown)

- `ProcessOrder` — `POST /api/checkout/pub/gatewayCallback/{orderGroup}`: Process order
- `CreateANewCart` — `GET /api/checkout/pub/orderForm`: Get current or create a new cart
- `GetCartInformationById` — `GET /api/checkout/pub/orderForm/{orderFormId}`: Get cart information by ID
- `AddClientPreferences` — `POST /api/checkout/pub/orderForm/{orderFormId}/attachments/clientPreferencesData`: Add client preferences
- `AddClientProfile` — `POST /api/checkout/pub/orderForm/{orderFormId}/attachments/clientProfileData`: Add client profile
- `AddMarketingData` — `POST /api/checkout/pub/orderForm/{orderFormId}/attachments/marketingData`: Add marketing data
- `AddMerchantContextData` — `POST /api/checkout/pub/orderForm/{orderFormId}/attachments/merchantContextData`: Add merchant context data
- `AddPaymentData` — `POST /api/checkout/pub/orderForm/{orderFormId}/attachments/paymentData`: Add payment data
- `AddShippingAddress` — `POST /api/checkout/pub/orderForm/{orderFormId}/attachments/shippingData`: Add shipping address and select delivery option
- `AddCoupons` — `POST /api/checkout/pub/orderForm/{orderFormId}/coupons`: Add coupons to the cart
- `SetMultipleCustomFieldValues` — `PUT /api/checkout/pub/orderForm/{orderFormId}/customData/{appId}`: Set multiple custom field values
- `SetSingleCustomFieldValue` — `PUT /api/checkout/pub/orderForm/{orderFormId}/customData/{appId}/{appFieldName}`: Set single custom field value
- `Removesinglecustomfieldvalue` — `DELETE /api/checkout/pub/orderForm/{orderFormId}/customData/{appId}/{appFieldName}`: Remove single custom field value
- `GetCartInstallments` — `GET /api/checkout/pub/orderForm/{orderFormId}/installments`: Cart installments
- `Items` — `POST /api/checkout/pub/orderForm/{orderFormId}/items`: Add cart items
- `RemoveAllItems` — `POST /api/checkout/pub/orderForm/{orderFormId}/items/removeAll`: Remove all items
- `ItemsUpdate` — `POST /api/checkout/pub/orderForm/{orderFormId}/items/update`: Update cart items
- `PriceChange` — `PUT /api/checkout/pub/orderForm/{orderFormId}/items/{itemIndex}/price`: Change price
- `ClearorderFormMessages` — `POST /api/checkout/pub/orderForm/{orderFormId}/messages/clear`: Clear orderForm messages
- `IgnoreProfileData` — `PATCH /api/checkout/pub/orderForm/{orderFormId}/profile`: Ignore profile data
- `PlaceOrderFromExistingOrderForm` — `POST /api/checkout/pub/orderForm/{orderFormId}/transaction`: Place order from an existing cart
- `CartSimulation` — `POST /api/checkout/pub/orderForms/simulation`: Cart simulation
- `PlaceOrder` — `PUT /api/checkout/pub/orders`: Place order
- `ListPickupPpointsByLocation` — `GET /api/checkout/pub/pickup-points`: List pickup points by location
- `GetAddressByPostalCode` — `GET /api/checkout/pub/postal-code/{countryCode}/{postalCode}`: Get address by postal code

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-checkout-api-1.0-openapi/`.
