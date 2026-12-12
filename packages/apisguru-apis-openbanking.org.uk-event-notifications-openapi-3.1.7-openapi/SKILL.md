---
name: apisguru-apis-openbanking-org-uk-event-notifications-opena-3f02c
description: Call the Event Notification API Specification - TPP Endpoints API (version 3.1.7, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openbanking.org.uk-event-notifications-openapi-3.1.7-openapi. Use when a task mentions Event Notification API Specification - TPP Endpoints or operations such as CreateEventNotification.
---

# Event Notification API Specification - TPP Endpoints

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Event Notification API Specification - TPP Endpoints API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openbanking.org.uk-event-notifications-openapi-3.1.7-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openbanking.org.uk-event-notifications-openapi-3.1.7-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://openbanking.org.uk`.
4. Authentication: OAuth 2.0 (`TPPOAuth2Security`).

## Operations (1)

- `CreateEventNotification` — `POST /event-notifications`: Send an event notification

## Verify

Run `bun test` inside `packages/apisguru-apis-openbanking.org.uk-event-notifications-openapi-3.1.7-openapi/`.
