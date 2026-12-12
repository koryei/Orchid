---
name: apisguru-apis-vonage-com-account-1-11-8-openapi
description: Call the Account API API (version 1.11.8, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vonage.com-account-1.11.8-openapi. Use when a task mentions Account API or operations such as AccountCtrl.getAccountServicesByAccountID, AccountCtrl.getLocationsByAccountID, AccountCtrl.getLocationByID.
---

# Account API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Account API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vonage.com-account-1.11.8-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vonage.com-account-1.11.8-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.vonage.com/t/vbc.prod/provisioning`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (3)

- `AccountCtrl.getAccountServicesByAccountID` — `GET /api/accounts/{account_id}`: Get account data by ID
- `AccountCtrl.getLocationsByAccountID` — `GET /api/accounts/{account_id}/locations`: Get account locations data by account ID
- `AccountCtrl.getLocationByID` — `GET /api/accounts/{account_id}/locations/{location_id}`: Get location data by account ID and location ID

## Verify

Run `bun test` inside `packages/apisguru-apis-vonage.com-account-1.11.8-openapi/`.
