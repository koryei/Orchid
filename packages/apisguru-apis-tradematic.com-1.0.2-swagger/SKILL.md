---
name: apisguru-apis-tradematic-com-1-0-2-swagger
description: Call the Tradematic Cloud API API (version 1.0.2, 67 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tradematic.com-1.0.2-swagger. Use when a task mentions Tradematic Cloud API or operations such as GET /autofollow/strategies, POST /autofollow/strategies, GET /autofollow/strategies/{strategyid}.
---

# Tradematic Cloud API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Tradematic Cloud API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tradematic.com-1.0.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tradematic.com-1.0.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tradematic.com`.
4. Authentication: API key (`Secured`).

## Operations (25 of 67 shown)

- `GET /autofollow/strategies`: Get autofollow strategies list
- `POST /autofollow/strategies`: Create new autofollow strategy
- `GET /autofollow/strategies/{strategyid}`: Get autofollow strategy by ID
- `PUT /autofollow/strategies/{strategyid}`: Update autofollow strategy
- `PUT /autofollow/strategies/{strategyid}/content`: Update rules for strategy that was created with strategy builder
- `GET /autofollow/strategies/{strategyid}/positions`: Get positions for strategy
- `GET /autofollow/strategies/{strategyid}/signals`: Get trading signals for strategy
- `POST /autofollow/strategies/{strategyid}/signals`: Send a new signal for autofollow strategy
- `GET /builder/rules`: Get strategy builder rules list
- `GET /builder/rules/{ruleid}`: Get strategy builder rules by ID
- `GET /client/apikeys`: Get API keys
- `POST /client/apikeys`: Create new API key
- `DELETE /client/apikeys/{keyid}`: Delete API key
- `GET /client/users`: Get users list
- `POST /client/users/login`: Logs user into the system
- `POST /client/users/register`: Register a new user
- `GET /client/users/{userid}`: Get user by ID
- `GET /cloud/accounts`: Get trading accounts list
- `GET /cloud/accounts/{accountid}`: Get trading account by ID
- `POST /cloud/accounts/{accountid}/closeall`: Close all positions by account
- `GET /cloud/accounts/{accountid}/orders`: Get orders list by account
- `POST /cloud/accounts/{accountid}/orders`: Place a new order
- `DELETE /cloud/accounts/{accountid}/orders/{orderid}`: Cancel an order by ID
- `GET /cloud/accounts/{accountid}/snapshots`: Get account equity and cash snapshots
- `POST /cloud/accounts/{accountid}/sync`: Syhchronize an account with account active strategies

## Verify

Run `bun test` inside `packages/apisguru-apis-tradematic.com-1.0.2-swagger/`.
