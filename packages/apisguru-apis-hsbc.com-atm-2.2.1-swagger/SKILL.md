---
name: apisguru-apis-hsbc-com-atm-2-2-1-swagger
description: Call the ATM Locator API API (version 2.2.1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hsbc.com-atm-2.2.1-swagger. Use when a task mentions ATM Locator API or operations such as GET /open-banking/v2.2/atms, GET /x-open-banking/v2.2/atms/country/{country}, GET /x-open-banking/v2.2/atms/country/{country}/town/{town}.
---

# ATM Locator API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ATM Locator API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hsbc.com-atm-2.2.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hsbc.com-atm-2.2.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dikpeqbnwi3kx.cloudfront.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `GET /open-banking/v2.2/atms`: This API will return data about all our ATMs and is prepared to the Open Banking standards as…
- `GET /x-open-banking/v2.2/atms/country/{country}`: This extended API will return data about all ATMs in the specified country.
- `GET /x-open-banking/v2.2/atms/country/{country}/town/{town}`: This extended API will return data about all ATMs in the specified town.
- `GET /x-open-banking/v2.2/atms/geo-location/lat/{latitude}/long/{longitude}`: This extended API will data about all ATMs within a specified radius (1 to 10 miles) of the…
- `GET /x-open-banking/v2.2/atms/postcode/{postcode}`: This extended API will return data about all ATMs within a 5 mile radius of the specified postcode.

## Verify

Run `bun test` inside `packages/apisguru-apis-hsbc.com-atm-2.2.1-swagger/`.
