---
name: apisguru-apis-interactivebrokers-com-1-0-0-openapi
description: Call the IBKR 3rd Party Web API API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-interactivebrokers.com-1.0.0-openapi. Use when a task mentions IBKR 3rd Party Web API or operations such as GET /accounts, POST /accounts/{account}/orderimpact, GET /accounts/{account}/orders.
---

# IBKR 3rd Party Web API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IBKR 3rd Party Web API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-interactivebrokers.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-interactivebrokers.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.interactivebrokers.com/tradingapi/v1`.
4. Authentication: API key (`cookieAuth`).

## Operations (16)

- `GET /accounts`: Brokerage Accounts
- `POST /accounts/{account}/order_impact`: Return margin impact info
- `GET /accounts/{account}/orders`: Open Orders
- `POST /accounts/{account}/orders`: Place Order
- `GET /accounts/{account}/orders/{CustomerOrderId}`: Return specific order info
- `PUT /accounts/{account}/orders/{CustomerOrderId}`: Modify Order
- `DELETE /accounts/{account}/orders/{CustomerOrderId}`: Cancel Order
- `GET /accounts/{account}/positions`: Account Positions
- `GET /accounts/{account}/summary`: Account Values Summary
- `GET /accounts/{account}/trades`: Returns trades in account
- `GET /marketdata/exchange_components`: Exchange Components
- `GET /marketdata/snapshot`: Market Data Snapshot
- `POST /oauth/access_token`: Obtain a access token
- `POST /oauth/live_session_token`: Obtain a live session token
- `POST /oauth/request_token`: Obtain a request token
- `GET /secdef`: Get security definition

## Verify

Run `bun test` inside `packages/apisguru-apis-interactivebrokers.com-1.0.0-openapi/`.
