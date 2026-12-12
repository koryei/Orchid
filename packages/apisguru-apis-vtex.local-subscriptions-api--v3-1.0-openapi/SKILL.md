---
name: apisguru-apis-vtex-local-subscriptions-api-v3-1-0-openapi
description: Call the Subscriptions API (v3) API (version 1.0, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-subscriptions-api--v3-1.0-openapi. Use when a task mentions Subscriptions API (v3) or operations such as GET /api/rns/pub/cycles, GET /api/rns/pub/cycles/{cycleId}, POST /api/rns/pub/cycles/{cycleId}/retry.
---

# Subscriptions API (v3)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Subscriptions API (v3) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-subscriptions-api--v3-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-subscriptions-api--v3-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (20)

- `GET /api/rns/pub/cycles`: List cycles
- `GET /api/rns/pub/cycles/{cycleId}`: Get cycle details
- `POST /api/rns/pub/cycles/{cycleId}/retry`: Retry cycle
- `GET /api/rns/pub/subscriptions`: List subscriptions
- `POST /api/rns/pub/subscriptions`: Create subscription
- `POST /api/rns/pub/subscriptions/simulate`: Calculate the current prices for the provided subscription template
- `GET /api/rns/pub/subscriptions/{id}`: Get subscription details
- `PATCH /api/rns/pub/subscriptions/{id}`: Update subscription
- `POST /api/rns/pub/subscriptions/{id}/items`: Add item to subscription
- `DELETE /api/rns/pub/subscriptions/{id}/items/{itemId}`: Remove items from a subscription.
- `PATCH /api/rns/pub/subscriptions/{id}/items/{itemId}`: Edit items on a subscription.
- `POST /api/rns/pub/subscriptions/{id}/simulate`: Calculate the current prices for a specific subscription
- `GET /api/rns/pub/subscriptions/{subscriptionId}/conversation-message`: Get conversation messages
- `GET /api/rns/pvt/plans`: List plans
- `GET /api/rns/pvt/plans/{id}`: Get plan details
- `GET /api/rns/pvt/reports`: List report templates
- `POST /api/rns/pvt/reports/{reportName}/documents`: Generate report
- `GET /api/rns/pvt/reports/{reportName}/documents/{documentId}`: Get report document details
- `GetSettings` — `GET /api/rns/settings`: Get Subscription Settings
- `EditSettings` — `POST /api/rns/settings`: Edit Subscriptions settings

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-subscriptions-api--v3-1.0-openapi/`.
