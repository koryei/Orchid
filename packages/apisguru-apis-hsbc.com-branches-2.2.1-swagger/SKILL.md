---
name: apisguru-apis-hsbc-com-branches-2-2-1-swagger
description: Call the Branch Locator API API (version 2.2.1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hsbc.com-branches-2.2.1-swagger. Use when a task mentions Branch Locator API or operations such as GET /open-banking/v2.2/branches, GET /x-open-banking/v2.2/branches/country/{country}, GET /x-open-banking/v2.2/branches/country/{country}/town/{town}.
---

# Branch Locator API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Branch Locator API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hsbc.com-branches-2.2.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hsbc.com-branches-2.2.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dikpeqbnwi3kx.cloudfront.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `GET /open-banking/v2.2/branches`: This API will return the branch details for all branches and is prepared to the Open Banking…
- `GET /x-open-banking/v2.2/branches/country/{country}`: This extended API will return the branch details for all branches in the specified country.
- `GET /x-open-banking/v2.2/branches/country/{country}/town/{town}`: This extended API will return the branch details for all branches in the specified town.
- `GET /x-open-banking/v2.2/branches/geo-location/lat/{latitude}/long/{longitude}`: This API will return the branch details for all branches within a specified radius (1 to 10 miles)…
- `GET /x-open-banking/v2.2/branches/postcode/{postcode}`: This extended API will return the branch details for all branches within a 5 mile radius of the…
- `GET /x-open-banking/v2.2/branches/sortcode/{sortcode}`: This extended API will return the branch details for a branch specified by its sort code.

## Verify

Run `bun test` inside `packages/apisguru-apis-hsbc.com-branches-2.2.1-swagger/`.
