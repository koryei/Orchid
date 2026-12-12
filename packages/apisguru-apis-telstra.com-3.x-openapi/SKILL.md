---
name: apisguru-apis-telstra-com-3-x-openapi
description: Call the Messaging API v3.x API (version 3.x, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-telstra.com-3.x-openapi. Use when a task mentions Messaging API v3.x or operations such as getTrialNumbers, createTrialNumbers, healthCheck.
---

# Messaging API v3.x

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Messaging API v3.x API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-telstra.com-3.x-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-telstra.com-3.x-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://products.api.telstra.com/messaging/v3`.
4. Authentication: OAuth 2.0 (`bearerauth`).

## Operations (18)

- `getTrialNumbers` — `GET /free-trial-numbers`: get all free trial numbers
- `createTrialNumbers` — `POST /free-trial-numbers`: create free trial number list
- `healthCheck` — `GET /health-check`: health check
- `getMessages` — `GET /messages`: fetch all sent/received messages
- `sendMessages` — `POST /messages`: send messages
- `getMessageById` — `GET /messages/{messageId}`: fetch a specific message
- `updateMessageById` — `PUT /messages/{messageId}`: update a message
- `deleteMessageById` — `DELETE /messages/{messageId}`: delete a message
- `updateMessageTags` — `PATCH /messages/{messageId}`: update message tags
- `getReports` — `GET /reports`: fetch all reports
- `messagesReport` — `POST /reports/messages`: submit a request for a messages report
- `getReport` — `GET /reports/{reportId}`: fetch a specific report
- `getNumbers` — `GET /virtual-numbers`: fetch all virtual numbers
- `assignNumber` — `POST /virtual-numbers`: assign a virtual number
- `getVirtualNumber` — `GET /virtual-numbers/{virtual-number}`: fetch a virtual number
- `updateNumber` — `PUT /virtual-numbers/{virtual-number}`: update a virtual number
- `deleteNumber` — `DELETE /virtual-numbers/{virtual-number}`: delete a virtual number
- `getRecipientOptouts` — `GET /virtual-numbers/{virtual-number}/optouts`: Get recipient optouts list

## Verify

Run `bun test` inside `packages/apisguru-apis-telstra.com-3.x-openapi/`.
