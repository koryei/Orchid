---
name: apisguru-apis-vtex-local-recurrence-v1-1-0-openapi
description: Call the Subscription (v1 - deprecated) API (version 1.0, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-recurrence--v1--1.0-openapi. Use when a task mentions Subscription (v1 - deprecated) or operations such as GetRecurrencebyemail, Updaterecurrence, Getselfrecurrence.
---

# Subscription (v1 - deprecated)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Subscription (v1 - deprecated) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-recurrence--v1--1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-recurrence--v1--1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (11)

- `GetRecurrencebyemail` — `GET /subscriptions`: Get Subscriptions
- `Updaterecurrence` — `PUT /subscriptions`: Update Subscription
- `Getselfrecurrence` — `GET /subscriptions/me`: Get self Subscription
- `Getrecurrencesettings` — `GET /subscriptions/settings`: Get Subscription settings
- `Updaterecurrencesettings` — `PUT /subscriptions/settings`: Update Subscription settings
- `GetRecurrencebyrecurrenceId` — `GET /subscriptions/{recurrenceId}`: Get Subscription by recurrenceId
- `Updatepartialrecurrence` — `PATCH /subscriptions/{recurrenceId}`: Update partial Subscription
- `Getrecurrenceaddresses` — `GET /subscriptions/{recurrenceId}/addresses`: Get Subscription addresses
- `Addrecurrenceitem` — `POST /subscriptions/{recurrenceId}/items`: Add Subscription item
- `Reindexrecurrence` — `PATCH /subscriptions/{recurrenceId}/reindex`: Reindex Subscription
- `Getpaymentaccounts` — `GET /subscriptions/{recurrenceid}/accounts`: Get payment accounts

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-recurrence--v1--1.0-openapi/`.
