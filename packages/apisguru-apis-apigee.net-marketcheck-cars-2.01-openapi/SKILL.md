---
name: apisguru-apis-apigee-net-marketcheck-cars-2-01-openapi
description: Call the Marketcheck APIs API (version 2.01, 71 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi. Use when a task mentions Marketcheck APIs or operations such as GET /car/dealer/inventory/active, getRecallHistory, get.
---

# Marketcheck APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Marketcheck APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://marketcheck-prod.apigee.net/v2`.
4. Authentication: HTTP Basic (`authorizeEndpoint`).

## Operations (25 of 71 shown)

- `GET /car/dealer/inventory/active`: Get dealers active inventory
- `getRecallHistory` — `GET /car/recall/{vin}`: Recall info by vin
- `get` — `GET /client/configure/get`: get client filters
- `set` — `POST /client/configure/set`: set client filters
- `crmCheck` — `GET /crm_check/car/{vin}`: CRM check of a particular vin
- `GET /dealer/car/uk/{id}`: Dealer by id
- `getDealer` — `GET /dealer/car/{id}`: Dealer by id
- `GET /dealer/heavy-equipment/{id}`: Dealer by id
- `GET /dealer/motorcycle/{id}`: Dealer by id
- `GET /dealer/rv/{id}`: Dealer by id
- `dealerSearch` — `GET /dealers/car`: Find car dealers around
- `GET /dealers/car/uk`: Find car dealers around
- `GET /dealers/heavy-equipment`: Find car dealers around
- `GET /dealers/motorcycle`: Find car dealers around
- `GET /dealers/rv`: Find car dealers around
- `decodeViaEPI` — `GET /decode/car/epi/{vin}/specs`: EPI VIN Decoder
- `decodeViaNeoVIN` — `GET /decode/car/neovin/{vin}/specs`: NeoVIN Decoder
- `decode` — `GET /decode/car/{vin}/specs`: VIN Decoder
- `GET /history/car/uk/{vrm}`: Get a cars online listing history
- `getCarHistory` — `GET /history/car/{vin}`: Get a cars online listing history
- `getCachedImage` — `GET /image/cache/car/{listingID}/{imageID}`: Fetch cached image
- `GET /listing/car/auction/{id}`: Listing by id
- `GET /listing/car/auction/{id}/extra`: Long text Listings attributes for Listing with the given id
- `GET /listing/car/auction/{id}/media`: Listing media by id
- `GET /listing/car/fsbo/{id}`: Listing by id

## Verify

Run `bun test` inside `packages/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/`.
