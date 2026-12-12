---
name: apisguru-apis-nebl-io-1-3-0-openapi
description: Call the Neblio REST API Suite API (version 1.3.0, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nebl.io-1.3.0-openapi. Use when a task mentions Neblio REST API Suite or operations such as jsonrpc, getAddress, getAddressBalance.
---

# Neblio REST API Suite

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Neblio REST API Suite API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nebl.io-1.3.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nebl.io-1.3.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ntp1node.nebl.io/`.
4. Authentication: HTTP Basic (`rpcAuth`).

## Operations (25 of 50 shown)

- `jsonrpc` — `POST /`: Send a JSON-RPC call to a localhost neblio-Qt or nebliod node
- `getAddress` — `GET /ins/addr/{address}`: Returns address object
- `getAddressBalance` — `GET /ins/addr/{address}/balance`: Returns address balance in sats
- `getAddressTotalReceived` — `GET /ins/addr/{address}/totalReceived`: Returns total received by address in sats
- `getAddressTotalSent` — `GET /ins/addr/{address}/totalSent`: Returns total sent by address in sats
- `getAddressUnconfirmedBalance` — `GET /ins/addr/{address}/unconfirmedBalance`: Returns address unconfirmed balance in sats
- `getAddressUtxos` — `GET /ins/addr/{address}/utxo`: Returns all UTXOs at a given address
- `getBlockIndex` — `GET /ins/block-index/{blockindex}`: Returns block hash of block
- `getBlock` — `GET /ins/block/{blockhash}`: Returns information regarding a Neblio block
- `getRawTx` — `GET /ins/rawtx/{txid}`: Returns raw transaction hex
- `getStatus` — `GET /ins/status`: Utility API for calling several blockchain node functions
- `getSync` — `GET /ins/sync`: Get node sync status
- `sendTx` — `POST /ins/tx/send`: Broadcasts a signed raw transaction to the network (not NTP1 specific)
- `getTx` — `GET /ins/tx/{txid}`: Returns transaction object
- `getTxs` — `GET /ins/txs`: Get transactions by block or address
- `getAddressInfo` — `GET /ntp1/addressinfo/{address}`: Information On a Neblio Address
- `broadcastTx` — `POST /ntp1/broadcast`: Broadcasts a signed raw transaction to the network
- `burnToken` — `POST /ntp1/burntoken`: Builds a transaction that burns an NTP1 Token
- `issueToken` — `POST /ntp1/issue`: Builds a transaction that issues a new NTP1 Token
- `sendToken` — `POST /ntp1/sendtoken`: Builds a transaction that sends an NTP1 Token
- `getTokenHolders` — `GET /ntp1/stakeholders/{tokenid}`: Get Addresses Holding a Token
- `getTokenId` — `GET /ntp1/tokenid/{tokensymbol}`: Returns the tokenId representing a token
- `getTokenMetadata` — `GET /ntp1/tokenmetadata/{tokenid}`: Get Metadata of Token
- `getTokenMetadataOfUtxo` — `GET /ntp1/tokenmetadata/{tokenid}/{utxo}`: Get UTXO Metadata of Token
- `getTransactionInfo` — `GET /ntp1/transactioninfo/{txid}`: Information On an NTP1 Transaction

## Verify

Run `bun test` inside `packages/apisguru-apis-nebl.io-1.3.0-openapi/`.
