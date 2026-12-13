---
name: apisguru-apis-apidapp-com-2019-02-14t164701z-openapi
description: Call the ApiDapp API (version 2019-02-14T16:47:01Z, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apidapp.com-2019-02-14t164701z-openapi. Use when a task mentions ApiDapp or operations such as OPTIONS /, POST /account, OPTIONS /account.
---

# ApiDapp

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiDapp API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apidapp.com-2019-02-14t164701z-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apidapp.com-2019-02-14t164701z-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ethereum.apidapp.com/1`.
4. Authentication: API key (`Key2`).

## Operations (25 of 54 shown)

- `OPTIONS /`
- `POST /account`: Create new account
- `OPTIONS /account`
- `GET /account/{id}`: Get account balance
- `OPTIONS /account/{id}`
- `GET /block`: Access detailed block information
- `OPTIONS /block`
- `GET /block/{id}`: Get information about particular block
- `OPTIONS /block/{id}`
- `GET /block/{id}/transaction`: Get transaction count within block
- `OPTIONS /block/{id}/transaction`
- `GET /block/{id}/transaction/{index}`: Get information about particular transaction within block
- `OPTIONS /block/{id}/transaction/{index}`
- `GET /blockchain`: Get a list of supported blockchains
- `OPTIONS /blockchain`
- `GET /blockchain/{id}`: Get information about blockchain woth given id
- `OPTIONS /blockchain/{id}`
- `POST /contract`: Create a new smart contract
- `OPTIONS /contract`
- `GET /contract/{id}`: Get contract balance
- `POST /contract/{id}`: Call the contract
- `OPTIONS /contract/{id}`
- `OPTIONS /echo`
- `GET /erc20`: Get token information such as name, total amount in circulation, etc
- `POST /erc20`

## Verify

Run `bun test` inside `packages/apisguru-apis-apidapp.com-2019-02-14t164701z-openapi/`.
