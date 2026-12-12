---
name: apisguru-apis-chain49-com-2-0-openapi
description: Call the Chain49 API API (version 2.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-chain49.com-2.0-openapi. Use when a task mentions Chain49 API or operations such as getAvailableBlockchains, getBlockchain, getAddressV2.
---

# Chain49 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Chain49 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-chain49.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-chain49.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.chain49.com`.
4. Authentication: API key (`X-API-Key`), API key (`X-RapidAPI-Host`), API key (`X-RapidAPI-Key`).

## Operations (18)

- `getAvailableBlockchains` — `GET /`: List available blockchains
- `getBlockchain` — `GET /{blockchain}`: Blockchain Info Summary
- `getAddressV2` — `GET /{blockchain}/v2/address/{address}`: Get address V2
- `getBalanceHistoryV2` — `GET /{blockchain}/v2/balancehistory/{addressOrXpub}`: Get Balance History V2
- `getBlockHashV2` — `GET /{blockchain}/v2/block-index/{blockHeight}`: Get block hash V2
- `getBlockV2` — `GET /{blockchain}/v2/block/{blockHashOrHeight}`: Get Block V2
- `getEstimateFeeV2` — `GET /{blockchain}/v2/estimatefee/{confirmationTarget}`: Estimate transaction fee V2
- `getMempoolV2` — `GET /{blockchain}/v2/mempool/`: Get Mempool V2
- `getNFTMetaV2` — `GET /{blockchain}/v2/nft/{nftContract}/{nftTokenId}`: Get NFT metadata V2
- `getRawBlockV2` — `GET /{blockchain}/v2/rawblock/{blockHashOrHeight}`: Get raw block data V2
- `postSendTxV2` — `POST /{blockchain}/v2/sendtx/`: Send transaction (POST) V2
- `getSendTxV2` — `GET /{blockchain}/v2/sendtx/{hex}`: Send transaction (in URL) V2
- `getTickersListV2` — `GET /{blockchain}/v2/tickers-list/`: Get Tickers list V2
- `getTickersV2` — `GET /{blockchain}/v2/tickers/`: Get Tickers V2
- `getTxSpecificV2` — `GET /{blockchain}/v2/tx-specific/{txId}`: Get transaction (as is from Backend) V2
- `getTransactionV2` — `GET /{blockchain}/v2/tx/{txId}`: Get transaction V2
- `getUTXOV2` — `GET /{blockchain}/v2/utxo/{addressOrXpub}`: Get UTXO V2
- `getXpubV2` — `GET /{blockchain}/v2/xpub/{xpub}`: Get xpub V2

## Verify

Run `bun test` inside `packages/apisguru-apis-chain49.com-2.0-openapi/`.
