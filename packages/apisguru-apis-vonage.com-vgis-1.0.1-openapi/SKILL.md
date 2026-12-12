---
name: apisguru-apis-vonage-com-vgis-1-0-1-openapi
description: Call the Vonage Integration Suite API (version 1.0.1, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vonage.com-vgis-1.0.1-openapi. Use when a task mentions Vonage Integration Suite or operations such as getUser, getAccount, listCalls.
---

# Vonage Integration Suite

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vonage Integration Suite API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vonage.com-vgis-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vonage.com-vgis-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.vonage.com/t/vbc.prod/vis/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (20)

- `getUser` — `GET /self`: User info
- `getAccount` — `GET /self/account`: Account info
- `listCalls` — `GET /self/calls`: List active calls
- `createCall` — `POST /self/calls`: Place a call
- `getCallsCount` — `GET /self/calls/count`: Get calls count
- `getRoles` — `GET /self/calls/{id}`: Get a call
- `destroyCall` — `DELETE /self/calls/{id}`: End a call
- `callAnswer` — `PUT /self/calls/{id}/answer`: Answer call (On supported devices)
- `callHold` — `PUT /self/calls/{id}/hold`: Put call on hold
- `callUnold` — `DELETE /self/calls/{id}/hold`: Unhold
- `callTransfer` — `POST /self/calls/{id}/transfer`: Transfer call
- `callVMTransfer` — `PUT /self/calls/{id}/vmtransfer`: Send call to voicemail
- `listEvents` — `GET /self/events`: List events
- `getEventsCount` — `GET /self/events/count`: Get events count
- `getEvent` — `GET /self/events/{id}`: Get event
- `listWebhooks` — `GET /self/webhooks`: List web hooks
- `createWebhook` — `POST /self/webhooks`: Create a new webhook subscription
- `viewWebhook` — `GET /self/webhooks/{id}`: Get web hook details
- `destroyWebhook` — `DELETE /self/webhooks/{id}`: Remove a web hook
- `renewWebhook` — `PUT /self/webhooks/{id}/renew`: Renews a web hook

## Verify

Run `bun test` inside `packages/apisguru-apis-vonage.com-vgis-1.0.1-openapi/`.
