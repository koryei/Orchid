---
name: apisguru-apis-chaingateway-io-1-0-openapi
description: Call the Chaingateway.io API (version 1.0, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-chaingateway.io-1.0-openapi. Use when a task mentions Chaingateway.io or operations such as clearAddress, deleteAddress, exportAddress.
---

# Chaingateway.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Chaingateway.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-chaingateway.io-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-chaingateway.io-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://eu.eth.chaingateway.io/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (21)

- `clearAddress` — `POST /clearAddress`: clearAddress
- `deleteAddress` — `POST /deleteAddress`: deleteAddress
- `exportAddress` — `POST /exportAddress`: exportAddress
- `getBlock` — `POST /getBlock`: getBlock
- `getEthereumBalance` — `POST /getEthereumBalance`: getEthereumBalance
- `getExchangeRate` — `POST /getExchangeRate`: getExchangeRate
- `getGasPrice` — `POST /getGasPrice`: getGasPrice
- `getLastBlockNumber` — `POST /getLastBlockNumber`: getLastBlockNumber
- `getToken` — `POST /getToken`: getToken
- `getTokenBalance` — `POST /getTokenBalance`: getTokenBalance
- `getTransactions` — `POST /getTransactions`: getTransactions
- `importAddress` — `POST /importAddress`: importAddress
- `listAddresses` — `POST /listAddresses`: listAddresses
- `listFailedIPNs` — `POST /listFailedIPNs`: listFailedIPNs
- `listSubscribedAddresses` — `POST /listSubscribedAddresses`: listSubscribedAddresses
- `newAddress` — `POST /newAddress`: newAddress
- `resendFailedIPN` — `POST /resendFailedIPN`: resendFailedIPN
- `sendEthereum` — `POST /sendEthereum`: sendEthereum
- `sendToken` — `POST /sendToken`: sendToken
- `subscribeAddress` — `POST /subscribeAddress`: subscribeAddress
- `unsubscribeAddress` — `POST /unsubscribeAddress`: unsubscribeAddress

## Verify

Run `bun test` inside `packages/apisguru-apis-chaingateway.io-1.0-openapi/`.
