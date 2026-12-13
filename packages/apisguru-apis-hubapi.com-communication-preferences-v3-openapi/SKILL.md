---
name: apisguru-apis-hubapi-com-communication-preferences-v3-openapi
description: Call the Subscriptions API (version v3, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-communication-preferences-v3-openapi. Use when a task mentions Subscriptions or operations such as get-/communication-preferences/v3/definitionsgetPage, get-/communication-preferences/v3/status/email/{emailAddress}getEmailStatus, post-/communication-preferences/v3/subscribesubscribe.
---

# Subscriptions

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Subscriptions API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-communication-preferences-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-communication-preferences-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com`.
4. Authentication: OAuth 2.0 (`oauth2legacy`), API key (`privateappslegacy`).

## Operations (4)

- `get-/communication-preferences/v3/definitionsgetPage` — `GET /communication-preferences/v3/definitions`: Get subscription definitions
- `get-/communication-preferences/v3/status/email/{emailAddress}getEmailStatus` — `GET /communication-preferences/v3/status/email/{emailAddress}`: Get subscription statuses for a contact
- `post-/communication-preferences/v3/subscribesubscribe` — `POST /communication-preferences/v3/subscribe`: Subscribe a contact
- `post-/communication-preferences/v3/unsubscribeunsubscribe` — `POST /communication-preferences/v3/unsubscribe`: Unsubscribe a contact

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-communication-preferences-v3-openapi/`.
