---
name: apisguru-apis-tokenjay-app-1-0-0-openapi
description: Call the TokenJay API services API (version 1.0.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tokenjay.app-1.0.0-openapi. Use when a task mentions TokenJay API services or operations such as getAgeUsdInfo, ergoPayCreateBabelBox1, ergoPayCreateBabelBox.
---

# TokenJay API services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TokenJay API services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tokenjay.app-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tokenjay.app-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tokenjay.app/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 27 shown)

- `getAgeUsdInfo` — `GET /ageusd/info`: Returns state of AgeUSD at this moment
- `ergoPayCreateBabelBox1` — `GET /cancelbabel/{boxId}`
- `ergoPayCreateBabelBox` — `GET /createbabel/{address}`
- `getBabelFeeOverview` — `GET /mosaik/babelfee/`
- `getBabelFeeNewOffer` — `GET /mosaik/babelfee/newoffer`
- `doCreateBabelBox` — `POST /mosaik/babelfee/newoffer/doit`
- `replaceTokenAmountInputFields` — `POST /mosaik/babelfee/newoffer/new-input`
- `checkForNotifications` — `GET /mosaik/babelfee/notificationcheck`
- `mainApp1` — `GET /mosaik/boxconsolidation/`
- `epConsolidate` — `GET /mosaik/boxconsolidation/consolidate/{p2pkaddress}`
- `mainApp` — `GET /mosaik/tokenburn`
- `getBurningTransaction` — `GET /mosaik/tokenburn/get/{uuid}`
- `prepareTransaction` — `POST /mosaik/tokenburn/prepare`
- `addPaymentRequest` — `POST /payment/addrequest`: Creates a new payment request. Will return request id to check for transaction state and ergopay…
- `getPaymentState` — `GET /payment/state/{requestId}`: Returns the state of a payment request. Please note that payment requests are purged after some…
- `getPeersList` — `GET /peers/list`: Lists known peers sorted by block height
- `doSigmaRsvExchange` — `GET /sigrsv/exchange/`: Builds ErgoPayRequest for SigRSV exchange
- `calcSigmaRsvExchange` — `GET /sigrsv/exchange/{amount}/info`: Calculates SigRSV exchange
- `getSigmaRsvPrice` — `GET /sigrsv/price`: Lists price and available volume for SigmaRSV
- `doSigmaUsdExchange` — `GET /sigusd/exchange/`: Builds ErgoPayRequest for SigUSD exchange
- `calcSigmaUsdExchange` — `GET /sigusd/exchange/{amount}/info`: Calculates SigUSD exchange
- `getSigmaUsdPrice` — `GET /sigusd/price`: Lists price and available volume for SigmaUSD
- `checkToken` — `GET /tokens/check/{tokenId}/{tokenName}`: Check a token verification
- `listBlocked` — `GET /tokens/listBlocked`: Lists all blocked tokens
- `listGenuine` — `GET /tokens/listGenuine`: Lists all genuine tokens known

## Verify

Run `bun test` inside `packages/apisguru-apis-tokenjay.app-1.0.0-openapi/`.
