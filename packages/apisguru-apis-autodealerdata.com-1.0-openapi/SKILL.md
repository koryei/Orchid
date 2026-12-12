---
name: apisguru-apis-autodealerdata-com-1-0-openapi
description: Call the CIS Automotive API API (version 1.0, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-autodealerdata.com-1.0-openapi. Use when a task mentions CIS Automotive API or operations such as daysSupplydaysSupplyget, daysToSelldaysToSellget, getBrandNamesgetBrandsget.
---

# CIS Automotive API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CIS Automotive API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-autodealerdata.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-autodealerdata.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 35 shown)

- `daysSupplydaysSupplyget` — `GET /daysSupply`: Days worth of supply left on dealer lots
- `daysToSelldaysToSellget` — `GET /daysToSell`: Days a vehicle takes to sell
- `getBrandNamesgetBrandsget` — `GET /getBrands`: Get a list of brand names
- `getDealersgetDealersget` — `GET /getDealers`: Premium. Dealers in a zip code.
- `getDealersgetDealersByIDget` — `GET /getDealersByID`: Premium. Dealers by ID
- `getDealersgetDealersByRegionget` — `GET /getDealersByRegion`: Premium. Dealers in a region.
- `getModelNamesAllgetInactiveModelsget` — `GET /getInactiveModels`: Get a list of model names including discontinued models
- `getModelNamesgetModelsget` — `GET /getModels`: Get a list of model names
- `getRegionBrandMarketSharegetRegionBrandMarketShareget` — `GET /getRegionBrandMarketShare`: Market share of a brand in region
- `getRegionMarketSharegetRegionMarketShareget` — `GET /getRegionMarketShare`: Market share of all brands in region
- `getRegionsgetRegionsget` — `GET /getRegions`: Get a list of region names
- `getSubUserKeysgetSubUserKeysget` — `GET /getSubUserKeys`: Get all Sub User Keys associated with your account.
- `makeTokengetTokenget` — `GET /getToken`: Get a JWT from your API credentials
- `makeTokengetTokenpost` — `POST /getToken`: Get a JWT from your API credentials
- `getAvgListPricelistPriceget` — `GET /listPrice`: Stats on ask price of new vehicles
- `getListingsByDealerlistingsget` — `GET /listings`: Listings by Dealer ID
- `getListings2listings2get` — `GET /listings2`: Flexible Listing Search
- `getListingsByDealerlistingsByDateget` — `GET /listingsByDate`: Listings by Dealer ID and Date
- `getListingsByRegionlistingsByRegionget` — `GET /listingsByRegion`: Listings by Region
- `getListingsByRegionAndDatelistingsByRegionAndDateget` — `GET /listingsByRegionAndDate`: Listings by Region and Date
- `listingsByZipCodelistingsByZipCodeget` — `GET /listingsByZipCode`: Listings by ZipCode
- `listingsByZipCodeAndDatelistingsByZipCodeAndDateget` — `GET /listingsByZipCodeAndDate`: Listings by ZipCode and Date
- `makeSubUserKeymakeSubUserKeypost` — `POST /makeSubUserKey`: Generate a Sub User Key that can be used by your users to make API calls in frontend applications.
- `getModelUsedDistmodelYearDistget` — `GET /modelYearDist`: Used market share of model year by model
- `getDealerSalesregionDailySalesget` — `GET /regionDailySales`: Brand sales by region and Day

## Verify

Run `bun test` inside `packages/apisguru-apis-autodealerdata.com-1.0-openapi/`.
