---
name: apisguru-apis-chaingateway-io-1-0-0-openapi
description: Call the Chaingateway.io V2 API (version 1.0.0, 119 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-chaingateway.io-1.0.0-openapi. Use when a task mentions Chaingateway.io V2 or operations such as getlastblocknumber4, getblock4, getfees.
---

# Chaingateway.io V2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Chaingateway.io V2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-chaingateway.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-chaingateway.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dev.api.chaingateway.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 119 shown)

- `getlastblocknumber4` — `GET /v2/bitcoin/blocks/number`: getLastBlockNumber
- `getblock4` — `GET /v2/bitcoin/blocks/{block}`: getBlock
- `getfees` — `GET /v2/bitcoin/fees`: getFees
- `getblockchaininfo` — `GET /v2/bitcoin/info`: getBlockchaIninfo
- `sendtransaction4` — `POST /v2/bitcoin/transactions`: sendTransaction
- `gettransaction4` — `GET /v2/bitcoin/transactions/{id}/decoded`: getTransaction
- `getwallet` — `GET /v2/bitcoin/wallets`: getWallet
- `createwallet` — `POST /v2/bitcoin/wallets`: createWallet
- `exportaddressprivatekey` — `POST /v2/bitcoin/wallets/{name}/addresses/{address}/export`: exportAddressPrivateKey
- `getwalletaddresses` — `GET /v2/bitcoin/wallets/{wallet_name}/addresses`: getWalletAddresses
- `createwalletaddress` — `POST /v2/bitcoin/wallets/{wallet_name}/addresses`: createWalletAddress
- `deletewallet` — `DELETE /v2/bitcoin/wallets/{walletname}`: deleteWallet
- `listsubscribedaddresses4` — `GET /v2/bitcoin/webhooks`: listSubscribedAddresses
- `subscribeaddress4` — `POST /v2/bitcoin/webhooks`: subscribeAddress
- `listfailedipns4` — `GET /v2/bitcoin/webhooks/notifications/failed`: listFailedIPNs
- `resendfailedipn4` — `POST /v2/bitcoin/webhooks/notifications/failed/{notification_id}`: resendFailedIPN
- `unsubscribeaddress4` — `DELETE /v2/bitcoin/webhooks/{id}`: unsubscribeAddress
- `listaddress` — `GET /v2/bsc/addresses`: listAddress
- `newaddress2` — `POST /v2/bsc/addresses`: newAddress
- `exportaddress2` — `POST /v2/bsc/addresses/export/{address}`: exportAddress
- `importaddress2` — `POST /v2/bsc/addresses/import`: importAddress
- `deleteaddress2` — `DELETE /v2/bsc/addresses/{address}`: deleteAddress
- `listtransactionsbyaddress2` — `GET /v2/bsc/addresses/{address}/transactions/{page}`: ListTransactionsByAddress
- `getbinancecoinbalance` — `GET /v2/bsc/balances/{address}`: getBinanceCoinBalance
- `getbep20balance` — `GET /v2/bsc/balances/{contract}/bep20/{token_id}`: getBEP20Balance

## Verify

Run `bun test` inside `packages/apisguru-apis-chaingateway.io-1.0.0-openapi/`.
