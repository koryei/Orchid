---
name: apisguru-apis-googleapis-com-realtimebidding-v1alpha-openapi
description: Call the Real-time Bidding API API (version v1alpha, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-realtimebidding-v1alpha-openapi. Use when a task mentions Real-time Bidding API or operations such as realtimebidding.bidders.biddingFunctions.activate, realtimebidding.bidders.biddingFunctions.archive, realtimebidding.bidders.biddingFunctions.list.
---

# Real-time Bidding API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Real-time Bidding API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-realtimebidding-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-realtimebidding-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://realtimebidding.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `realtimebidding.bidders.biddingFunctions.activate` — `POST /v1alpha/{name}:activate`: Activates an existing bidding function.
- `realtimebidding.bidders.biddingFunctions.archive` — `POST /v1alpha/{name}:archive`: Archives an existing bidding function.
- `realtimebidding.bidders.biddingFunctions.list` — `GET /v1alpha/{parent}/biddingFunctions`: Lists the bidding functions that a bidder currently has registered.
- `realtimebidding.bidders.biddingFunctions.create` — `POST /v1alpha/{parent}/biddingFunctions`: Creates a new bidding function.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-realtimebidding-v1alpha-openapi/`.
