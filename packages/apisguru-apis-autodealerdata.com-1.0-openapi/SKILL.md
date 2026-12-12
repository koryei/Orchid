---
name: apisguru-apis-autodealerdata-com-1-0-openapi
description: Call the CIS Automotive API (version 1.0, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-autodealerdata.com-1.0-openapi. Use when a task mentions CIS Automotive API, dealer inventory, vehicle listings, VIN history or recall data, or operations such as getBrands, listings2, vehicleHistory or vinDecode.
---

# CIS Automotive API

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the CIS Automotive API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger it:

- "Get a token for my CIS Automotive API key" or "authenticate to the automotive data API" → `getToken` (SDK) or the `get_token` tool.
- "Which brands are in the region?" or "list the regions you support" → `getBrands`, `getRegions`.
- "Which Ford models are active / which are discontinued?" → `getModels`, `getInactiveModels`.
- "How many days of supply are left for Ford in California?" or "how long does a car take to sell?" → `daysSupply`, `daysToSell`.
- "Find new Ford F-150 listings near zip code 92701" or "search listings by dealer, region or date" → `listings2`, `listingsByZipCode`, `listingsByRegion`, `listings`, `listingsByDate`.
- "What is the market share of Toyota in this region?" or "what are the top models there?" → `getRegionBrandMarketShare`, `getRegionMarketShare`, `topModels`.
- "What is the average ask or sale price of new cars?" or "show the price histogram for a model" → `listPrice`, `salePrice`, `salePriceHistogram`.
- "What is this VIN worth, and what did similar cars sell for?" → `similarSalePrice`, `valuation`.
- "Has this VIN been on the market since 2024-01-01?" or "give me the history of this VIN" → `vehicleSeen`, `vehicleHistory`.
- "Decode this VIN and check for recalls" → `vinDecode`.
- "Create or revoke a Sub User Key for my frontend" → `makeSubUserKey`, `revokeSubUserKey`, `getSubUserKeys`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-autodealerdata.com-1.0-openapi/src/client.ts`. It exports `OrchidClient`, `createClient`, `ApiError` and `SDK_ENDPOINTS` (the table of every operation: method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-autodealerdata.com-1.0-openapi/src/mcp.ts`. It exports `MCP_TOOLS` (one tool per operation with a strict input schema), `MCP_SERVER`, and `createMcpTools` / `createMcpServer` for binding tools to your own client.
3. Base URL: the OpenAPI document states no server URL, so the SDK defaults to `https://api.autodealerdata.com`. Pass `baseUrl` to `OrchidClient` to point somewhere else.
4. Authentication: the document declares no security scheme, but the API wants a JSON Web Token (JWT) in the `jwt` query parameter of nearly every operation. Get it first from `/getToken` with your `apiID` and `apiKey`; it is valid for about an hour. `/getToken`, `/getSubUserKeys`, `/makeSubUserKey` and `/revokeSubUserKey` take the raw `apiID` and `apiKey` instead.
5. Names: brand, region and model names come from `/getBrands`, `/getRegions` and `/getModels`; pass them back unchanged. Region defaults are often `REGION_STATE_CA`. Dates are `YYYY-MM-DD`.

Minimal flow, in the SDK:

```ts
const client = new OrchidClient();
const { token } = await client.getToken({ apiID, apiKey });
const listings = await client.listings2({ jwt: token, zipCode: 92701, brandName: "Ford", daysBack: 30 });
```

The same flow through MCP: call the `get_token` tool with `{ apiID, apiKey }`, then call e.g. `listings2` with the token as `jwt`.

## Operations (35)

Every operation is available as a method and as a tool. Tool names are the path in snake case; when two methods share a path the second one is prefixed with its HTTP verb (for example `get_token` and `post_get_token`).

- `daysSupply` — `GET /daysSupply`: Days worth of supply left on dealer lots
- `daysToSell` — `GET /daysToSell`: Days a vehicle takes to sell
- `getBrands` — `GET /getBrands`: Get a list of brand names
- `getDealers` — `GET /getDealers`: Premium. Dealers in a zip code.
- `getDealersByID` — `GET /getDealersByID`: Premium. Dealers by ID
- `getDealersByRegion` — `GET /getDealersByRegion`: Premium. Dealers in a region.
- `getInactiveModels` — `GET /getInactiveModels`: Get a list of model names including discontinued models
- `getModels` — `GET /getModels`: Get a list of model names
- `getRegionBrandMarketShare` — `GET /getRegionBrandMarketShare`: Market share of a brand in region
- `getRegionMarketShare` — `GET /getRegionMarketShare`: Market share of all brands in region
- `getRegions` — `GET /getRegions`: Get a list of region names
- `getSubUserKeys` — `GET /getSubUserKeys`: Get all Sub User Keys associated with your account.
- `getToken` / `postToken` — `GET` and `POST /getToken`: Get a JWT from your API credentials
- `listPrice` — `GET /listPrice`: Stats on ask price of new vehicles
- `listings` — `GET /listings`: Listings by Dealer ID
- `listings2` — `GET /listings2`: Flexible Listing Search
- `listingsByDate` — `GET /listingsByDate`: Listings by Dealer ID and Date
- `listingsByRegion` — `GET /listingsByRegion`: Listings by Region
- `listingsByRegionAndDate` — `GET /listingsByRegionAndDate`: Listings by Region and Date
- `listingsByZipCode` — `GET /listingsByZipCode`: Listings by ZipCode
- `listingsByZipCodeAndDate` — `GET /listingsByZipCodeAndDate`: Listings by ZipCode and Date
- `makeSubUserKey` — `POST /makeSubUserKey`: Generate a Sub User Key that can be used by your users to make API calls in frontend applications. Takes a JSON body `{ endPoints: string[] }`.
- `modelYearDist` — `GET /modelYearDist`: Used market share of model year by model
- `regionDailySales` — `GET /regionDailySales`: Brand sales by region and Day
- `regionSales` — `GET /regionSales`: Premium. Brand sales by region and month
- `revokeSubUserKey` — `PUT /revokeSubUserKey`: Revoke a Sub User Key associated with your account.
- `salePrice` — `GET /salePrice`: Stats on sale price of new vehicles
- `salePriceHistogram` — `GET /salePriceHistogram`: Histogram of sales price of new vehicles by model
- `similarSalePrice` — `GET /similarSalePrice`: Premium. Simple Vehicle Market Report
- `topModels` — `GET /topModels`: Top models in a given region
- `valuation` — `GET /valuation`: Premium. Simple Vehicle Market Report Over Arbitrary Locations and Vehicles.
- `vehicleHistory` — `GET /vehicleHistory`: Premium. Simple Vehicle History Report
- `vehicleSeen` — `GET /vehicleSeen`: Checks if a VIN appeared on the market on or after a given date.
- `vinDecode` — `GET /vinDecode`: Vin decoder and Recall Info

## Error handling

- Non-2xx responses throw an `ApiError` with `status` and `body`; in MCP they come back as a result with `isError: true`.
- Status 429, 502, 503 and 504 are retried twice with backoff, honouring `Retry-After`.
- A 403 usually means the JWT is missing, invalid or expired: fetch a new one.
- A 422 means a query parameter failed validation; the error body lists the offending fields.
- Credentials in messages are redacted, so it is safe to log them.

## Verify

Run `bun test` inside `packages/apisguru-apis-autodealerdata.com-1.0-openapi/`.
