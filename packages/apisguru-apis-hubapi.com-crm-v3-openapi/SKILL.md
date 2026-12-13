---
name: apisguru-apis-hubapi-com-crm-v3-openapi
description: Call the CRM cards API (version v3, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-crm-v3-openapi. Use when a task mentions CRM cards or operations such as get-/crm/v3/extensions/cards/sample-response, get-/crm/v3/extensions/cards/{appId}, post-/crm/v3/extensions/cards/{appId}.
---

# CRM cards

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CRM cards API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-crm-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-crm-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com/crm/v3/extensions/cards`.
4. Authentication: API key (`developerhapikey`).

## Operations (6)

- `get-/crm/v3/extensions/cards/sample-response` — `GET /sample-response`: Get sample card detail response
- `get-/crm/v3/extensions/cards/{appId}` — `GET /{appId}`: Get all cards
- `post-/crm/v3/extensions/cards/{appId}` — `POST /{appId}`: Create a new card
- `get-/crm/v3/extensions/cards/{appId}/{cardId}` — `GET /{appId}/{cardId}`: Get a card.
- `delete-/crm/v3/extensions/cards/{appId}/{cardId}` — `DELETE /{appId}/{cardId}`: Delete a card
- `patch-/crm/v3/extensions/cards/{appId}/{cardId}` — `PATCH /{appId}/{cardId}`: Update a card

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-crm-v3-openapi/`.
