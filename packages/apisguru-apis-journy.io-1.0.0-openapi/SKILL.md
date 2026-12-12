---
name: apisguru-apis-journy-io-1-0-0-openapi
description: Call the Developer documentation API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-journy.io-1.0.0-openapi. Use when a task mentions Developer documentation or operations such as deleteAccount, upsertAccount, addUserToAccount.
---

# Developer documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Developer documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-journy.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-journy.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.journy.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `deleteAccount` — `DELETE /accounts`: Delete account
- `upsertAccount` — `POST /accounts/upsert`: Create or update account
- `addUserToAccount` — `POST /accounts/users/add`: Add users to an account
- `removeUserFromAccount` — `POST /accounts/users/remove`: Remove user from account
- `getEvents` — `GET /events`: Get events
- `trackJourneyEvent` — `POST /events`: Track event
- `link` — `POST /link`: Link web activity to user
- `getAccountProperties` — `GET /properties/accounts`: Get account properties
- `getUserProperties` — `GET /properties/users`: Get user properties
- `getAccountSegments` — `GET /segments/accounts`: Get account segments
- `getUserSegments` — `GET /segments/users`: Get user segments
- `trackEvent` — `POST /track`: Track event
- `getTrackingSnippet` — `GET /tracking/snippet`: Get snippet for a website
- `deleteUser` — `DELETE /users`: Delete user
- `upsertUser` — `POST /users/upsert`: Create or update user
- `getValidity` — `GET /validate`: Validate API key

## Verify

Run `bun test` inside `packages/apisguru-apis-journy.io-1.0.0-openapi/`.
