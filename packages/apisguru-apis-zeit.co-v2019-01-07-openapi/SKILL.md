---
name: apisguru-apis-zeit-co-v2019-01-07-openapi
description: Call the ZEIT API API (version v2019-01-07, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-zeit.co-v2019-01-07-openapi. Use when a task mentions ZEIT API or operations such as getWebhooks, createWebhook, deleteWebhooks.
---

# ZEIT API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ZEIT API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-zeit.co-v2019-01-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-zeit.co-v2019-01-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.zeit.co`.
4. Authentication: HTTP Bearer (`bearerAuth`), OAuth 2.0 (`oauthAuthentication`).

## Operations (5)

- `getWebhooks` — `GET /v1/integrations/webhooks`: Get a list of existent webhooks
- `createWebhook` — `POST /v1/integrations/webhooks`: Create a new webhook
- `deleteWebhooks` — `DELETE /v1/integrations/webhooks/:id`: Remove a webhook by id
- `getDomains` — `GET /v4/domains`: Gets a list of domains registered for the authenticating user.
- `getDomain` — `GET /v4/domains/{name}`: Get a domain for the authenticated user by name

## Verify

Run `bun test` inside `packages/apisguru-apis-zeit.co-v2019-01-07-openapi/`.
