---
name: apisguru-apis-vonage-com-user-1-11-8-openapi
description: Call the User API API (version 1.11.8, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vonage.com-user-1.11.8-openapi. Use when a task mentions User API or operations such as UserCtrl.getUsers, UserCtrl.getUserByID.
---

# User API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the User API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vonage.com-user-1.11.8-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vonage.com-user-1.11.8-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.vonage.com/t/vbc.prod/provisioning`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (2)

- `UserCtrl.getUsers` — `GET /api/accounts/{account_id}/users`: Get account users data by account ID
- `UserCtrl.getUserByID` — `GET /api/accounts/{account_id}/users/{user_id}`: Get user data by account ID and user ID

## Verify

Run `bun test` inside `packages/apisguru-apis-vonage.com-user-1.11.8-openapi/`.
