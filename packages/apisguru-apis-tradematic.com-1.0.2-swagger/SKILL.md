---
name: apisguru-apis-tradematic-com-1-0-2-swagger
description: Call the Tradematic Cloud API (version 1.0.2, 67 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tradematic.com-1.0.2-swagger. Use when a task mentions Tradematic Cloud, trading accounts, orders, autofollow strategies, market data, news or backtest tasks, or operations such as GET /autofollow/strategies or POST /cloud/accounts/{accountid}/orders.
---

# Tradematic Cloud API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs to talk to the Tradematic Cloud API and you want a
typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete triggers, drawn from the API's own operations:

- **Accounts and orders** — "list my trading accounts", "place an order on account 12",
  "cancel order 99", "close all positions", "show trades for an account",
  "get equity and cash snapshots".
- **Autofollow strategies** — "list autofollow strategies", "create an autofollow strategy",
  "update the rules of a strategy built with the strategy builder", "show positions for a strategy",
  "read the trading signals of a strategy", "send a new signal".
- **Cloud strategies** — "which strategies are running", "start a strategy on an account",
  "stop strategy 7", "list sessions or connections", "what connectors are available".
- **Market data** — "list markets", "look up a symbol", "download historical candles for a
  symbol between two timestamps", "what is the server time".
- **Users and keys** — "log a user in", "register a user", "list or create API keys",
  "delete API key 3".
- **News and tasks** — "get the latest news", "create a backtest task", "show the equity curve,
  drawdown or performance of task 5", "is task 5 finished".

Do not use it for unrelated APIs. Every operation it covers is listed in `SDK_ENDPOINTS`
in `src/client.ts` and mirrored one-to-one by `MCP_TOOLS` in `src/mcp.ts`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tradematic.com-1.0.2-swagger/src/client.ts`.
   `SDK_ENDPOINTS` lists every operation (method, path, operation id). Create a client with
   `new TradematicClient({ apiKey })` or the `createClient` factory.
2. MCP: the tools live in `packages/apisguru-apis-tradematic.com-1.0.2-swagger/src/mcp.ts`.
   `MCP_TOOLS` has one tool per operation with a strict input schema; each tool takes
   `{ path?, query?, body? }` and returns text content.
3. Base URL: `https://api.tradematic.com`.
4. Authentication: API key (`Secured`), sent in the `X-API-Key` header.
5. Failures: non-2xx responses throw `ApiError` with `status` and `body`. Rate limits (`429`)
   and `502`/`503`/`504` are retried automatically.

## Operations (25 of 67 shown)

- `GET /autofollow/strategies`: Get autofollow strategies list
- `POST /autofollow/strategies`: Create new autofollow strategy
- `GET /autofollow/strategies/{strategyid}`: Get autofollow strategy by ID
- `PUT /autofollow/strategies/{strategyid}`: Update autofollow strategy
- `PUT /autofollow/strategies/{strategyid}/content`: Update rules for a strategy created with the strategy builder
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
- `POST /cloud/accounts/{accountid}/sync`: Synchronize an account with account active strategies

The other 42 operations are listed in `SDK_ENDPOINTS`.

## Verify

Run `bun test` inside `packages/apisguru-apis-tradematic.com-1.0.2-swagger/`.
