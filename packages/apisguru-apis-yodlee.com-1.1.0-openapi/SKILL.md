---
name: apisguru-apis-yodlee-com-1-1-0-openapi
description: Call the Yodlee Core APIs API (version 1.1.0, 70 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-yodlee.com-1.1.0-openapi. Use when a task mentions Yodlee Core APIs or operations such as getAllAccounts, createManualAccount, evaluateAddress.
---

# Yodlee Core APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Yodlee Core APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-yodlee.com-1.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-yodlee.com-1.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 70 shown)

- `getAllAccounts` — `GET /accounts`: Get Accounts
- `createManualAccount` — `POST /accounts`: Add Manual Account
- `evaluateAddress` — `POST /accounts/evaluateAddress`: Evaluate Address
- `getHistoricalBalances` — `GET /accounts/historicalBalances`: Get Historical Balances
- `getAccount` — `GET /accounts/{accountId}`: Get Account Details
- `updateAccount` — `PUT /accounts/{accountId}`: Update Account
- `deleteAccount` — `DELETE /accounts/{accountId}`: Delete Account
- `getApiKeys` — `GET /auth/apiKey`: Get API Keys
- `generateApiKey` — `POST /auth/apiKey`: Generate API Key
- `deleteApiKey` — `DELETE /auth/apiKey/{key}`: Delete API Key
- `generateAccessToken` — `POST /auth/token`: Generate Access Token
- `deleteToken` — `DELETE /auth/token`: Delete Token
- `getSubscribedEvents` — `GET /cobrand/config/notifications/events`: Get Subscribed Events
- `updateSubscribedEvent` — `PUT /cobrand/config/notifications/events/{eventName}`: Update Subscription
- `createSubscriptionEvent` — `POST /cobrand/config/notifications/events/{eventName}`: Subscribe Event
- `deleteSubscribedEvent` — `DELETE /cobrand/config/notifications/events/{eventName}`: Delete Subscription
- `cobrandLogin` — `POST /cobrand/login`: Cobrand Login
- `cobrandLogout` — `POST /cobrand/logout`: Cobrand Logout
- `getPublicKey` — `GET /cobrand/publicKey`: Get Public Key
- `getSubscribedNotificationEvents` — `GET /configs/notifications/events`: Get Subscribed Notification Events
- `updateSubscribedNotificationEvent` — `PUT /configs/notifications/events/{eventName}`: Update Notification Subscription
- `createSubscriptionNotificationEvent` — `POST /configs/notifications/events/{eventName}`: Subscribe For Notification Event
- `deleteSubscribedNotificationEvent` — `DELETE /configs/notifications/events/{eventName}`: Delete Notification Subscription
- `getPublicEncryptionKey` — `GET /configs/publicKey`: Get Public Key
- `getDataExtractsEvents` — `GET /dataExtracts/events`: Get Events

## Verify

Run `bun test` inside `packages/apisguru-apis-yodlee.com-1.1.0-openapi/`.
