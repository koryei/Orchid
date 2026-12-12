---
name: apisguru-apis-breadcrumbs-one-v1-openapi
description: Call the Breadcrumbs One API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-breadcrumbs.one-v1-openapi. Use when a task mentions Breadcrumbs One or operations such as POST /node, POST /pathfinder, GET /risk/address.
---

# Breadcrumbs One

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Breadcrumbs One API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-breadcrumbs.one-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-breadcrumbs.one-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.breadcrumbs.one`.
4. Authentication: API key (`X-API-KEY`).

## Operations (5)

- `POST /node`: Shows the incoming and outgoing transactions from blockchain address
- `POST /pathfinder`: Automatically find path between crypto addresses
- `GET /risk/address`: Will check the risk score for single address
- `GET /risk/transaction`: Will check the risk score for every addresses in a transaction
- `POST /sanctioned_address`: Verify if the addresses provided are in our sanctioned lists

## Verify

Run `bun test` inside `packages/apisguru-apis-breadcrumbs.one-v1-openapi/`.
