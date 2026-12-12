---
name: apisguru-apis-magick-nu-1-0-swagger
description: Call the Tradeworks API (version 1.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-magick.nu-1.0-swagger. Use when a task mentions Tradeworks or operations such as getStrategiesStrategyIdStrategyId, getStrategiesTemplates, postTradingAccounts.
---

# Tradeworks

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Tradeworks API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-magick.nu-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-magick.nu-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://devui.magick.nu/rest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `getStrategiesStrategyIdStrategyId` — `GET /strategies/strategyId/{strategyId}`: Get Strategy by ID
- `getStrategiesTemplates` — `GET /strategies/templates`: Get all Template Strategies
- `postTradingAccounts` — `POST /tradingAccounts`: Add a Trading Account
- `putTradingAccountsPasswordUsernameBrokerserverMt4username` — `PUT /tradingAccounts/password/{username}/{brokerserver}/{mt4username}`: Update MT4 Account Password
- `postUsers` — `POST /users`: Create a new Tradeworks User
- `getUsersEmailEmail` — `GET /users/email/{email}`: Check if email is available
- `putUsersPasswordUsername` — `PUT /users/password/{username}`: Update user's password
- `getUsersUsernameUsername` — `GET /users/username/{username}`: Check if username is available

## Verify

Run `bun test` inside `packages/apisguru-apis-magick.nu-1.0-swagger/`.
