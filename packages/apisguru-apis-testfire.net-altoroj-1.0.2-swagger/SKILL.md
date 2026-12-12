---
name: apisguru-apis-testfire-net-altoroj-1-0-2-swagger
description: Call the AltoroJ REST API API (version 1.0.2, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-testfire.net-altoroj-1.0.2-swagger. Use when a task mentions AltoroJ REST API or operations such as getAccount, getAccountBalance, showLastTenTransactions.
---

# AltoroJ REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AltoroJ REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-testfire.net-altoroj-1.0.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-testfire.net-altoroj-1.0.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `getAccount` — `GET /account`: Returns a list of all the accounts owned by the user
- `getAccountBalance` — `GET /account/{accountNo}`: Returns details about a specific account
- `showLastTenTransactions` — `GET /account/{accountNo}/transactions`: Returns the last 10 transactions attached to an account
- `getTransactions` — `POST /account/{accountNo}/transactions`: Return transactions between 2 specific dates
- `addUser` — `POST /admin/addUser`: Add new user
- `changePassword` — `POST /admin/changePassword`: Change user password
- `sendFeedback` — `POST /feedback/submit`: Submit feedback for the bank
- `getFeedback` — `GET /feedback/{feedbackId}`: Retrieve feedback
- `checkLogin` — `GET /login`: Check if any user is logged in
- `login` — `POST /login`: Login method
- `doLogOut` — `GET /logout`: Logout from the bank
- `trasnfer` — `POST /transfer`: Transfer money between two accounts

## Verify

Run `bun test` inside `packages/apisguru-apis-testfire.net-altoroj-1.0.2-swagger/`.
