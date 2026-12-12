---
name: apisguru-apis-ebay-com-sell-logistics-v1-beta-0-0-openapi
description: Call the Logistics API API (version v1beta.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-sell-logistics-v1beta.0.0-openapi. Use when a task mentions Logistics API or operations such as createFromShippingQuote, getShipment, cancelShipment.
---

# Logistics API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Logistics API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-sell-logistics-v1_beta.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-sell-logistics-v1_beta.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (6)

- `createFromShippingQuote` — `POST /shipment/create_from_shipping_quote`: This method creates a "shipment" based on the shippingQuoteId and rateId values supplied in the…
- `getShipment` — `GET /shipment/{shipmentId}`: This method retrieves the shipment details for the specified shipment ID.
- `cancelShipment` — `POST /shipment/{shipmentId}/cancel`: This method cancels the shipment associated with the specified shipment ID and the associated…
- `downloadLabelFile` — `GET /shipment/{shipmentId}/download_label_file`: This method returns the shipping label file that was generated for the shipmentId value specified…
- `createShippingQuote` — `POST /shipping_quote`: The createShippingQuote method returns a shipping quote that contains a list of live "rates." Each…
- `getShippingQuote` — `GET /shipping_quote/{shippingQuoteId}`: This method retrieves the complete details of the shipping quote associated with the specified…

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-sell-logistics-v1_beta.0.0-openapi/`.
