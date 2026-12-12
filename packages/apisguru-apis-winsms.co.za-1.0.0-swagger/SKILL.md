---
name: apisguru-apis-winsms-co-za-1-0-0-swagger
description: Call the WINSMS API (version 1.0.0, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-winsms.co.za-1.0.0-swagger. Use when a task mentions WINSMS or operations such as getCreditBalance, transferCredits, getShortCodeMessages.
---

# WINSMS

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WINSMS API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-winsms.co.za-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-winsms.co.za-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.winsms.co.za/api/rest/v1`.
4. Authentication: API key (`APIKeyHeader`).

## Operations (11)

- `getCreditBalance` — `GET /credits/balance`: Get your current WinSMS credit balance
- `transferCredits` — `POST /credits/transfer`: Transfer credits between main and sub accounts.
- `getShortCodeMessages` — `GET /shortcode/incoming`: Get a list of incoming short/long code messages
- `getIncomingMessages` — `GET /sms/incoming`: Get a list of incoming SMS messages
- `getOptoutMessages` — `GET /sms/incoming/optout`: Get a list of incoming opt-out SMS messages
- `smsSend` — `POST /sms/outgoing/send`: Send SMS messages
- `smsSendBatch` — `POST /sms/outgoing/sendmulti`: Send multiple different SMS messages
- `smsStatus` — `POST /sms/outgoing/status`: Get SMS delivery statuses
- `getScheduledMessages` — `GET /sms/scheduled`: Get a list of scheduled SMS messages
- `deleteScheduledMessages` — `POST /sms/scheduled/delete`: Delete scheduled SMS messages and refund credits
- `getSubAccounts` — `GET /subaccounts`: Get a list of all Sub Accounts.

## Verify

Run `bun test` inside `packages/apisguru-apis-winsms.co.za-1.0.0-swagger/`.
