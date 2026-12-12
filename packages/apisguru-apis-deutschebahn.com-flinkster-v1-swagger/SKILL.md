---
name: apisguru-apis-deutschebahn-com-flinkster-v1-swagger
description: Call the FlinksterAPING API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-deutschebahn.com-flinkster-v1-swagger. Use when a task mentions FlinksterAPING or operations such as listAreas, getArea, listBookingProposals.
---

# FlinksterAPING

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FlinksterAPING API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-deutschebahn.com-flinkster-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-deutschebahn.com-flinkster-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.deutschebahn.com/flinkster-api-ng/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `listAreas` — `GET /areas`: List Areas by Criteria.
- `getArea` — `GET /areas/{areaUID}`: Get area by UID.
- `listBookingProposals` — `GET /bookingproposals`: Query for available RentalObjects of a specific view
- `getIndex` — `GET /index`: Show index.
- `listCategories` — `GET /providernetworks/{providernetworkUID}/categories`: Lists all categories
- `getCategory` — `GET /providernetworks/{providernetworkUID}/categories/{categoryUID}`: Get a Category by UID
- `getPrices` — `GET /providernetworks/{providernetworkUID}/prices`: Get information about the prices.
- `getRentalObject` — `GET /providernetworks/{providernetworkUID}/rentalobjects/{rentalObjectUID}`: Get information about the RentalObject.
- `getProviderNetwork` — `GET /providernetworks/{uid}`: Get information about the ProviderNetworkResources.
- `getProvider` — `GET /providers/{uid}`: Get information about the ProviderResourceImpl.

## Verify

Run `bun test` inside `packages/apisguru-apis-deutschebahn.com-flinkster-v1-swagger/`.
