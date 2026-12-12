---
name: apisguru-apis-bulksms-com-1-0-0-openapi
description: Call the BulkSMS JSON REST API API (version 1.0.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bulksms.com-1.0.0-openapi. Use when a task mentions BulkSMS JSON REST API or operations such as GET /blocked-numbers, POST /blocked-numbers, POST /credit/transfer.
---

# BulkSMS JSON REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BulkSMS JSON REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bulksms.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bulksms.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.bulksms.com/v1`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (15)

- `GET /blocked-numbers`: List blocked numbers
- `POST /blocked-numbers`: Create a blocked number
- `POST /credit/transfer`: Transfer credits to another account
- `GET /messages`: Retrieve Messages
- `POST /messages`: Send Messages
- `GET /messages/send`: Send message by simple GET or POST
- `GET /messages/{id}`: Show Message
- `GET /messages/{id}/relatedReceivedMessages`: List Related Messages
- `GET /profile`: Get profile
- `POST /rmm/pre-sign-attachment`: Upload an attachment via a signed URL
- `GET /webhooks`: List webhooks
- `POST /webhooks`: Create a webhook
- `GET /webhooks/{id}`: Read a webhook
- `POST /webhooks/{id}`: Update a webhook
- `DELETE /webhooks/{id}`: Delete a webhook

## Verify

Run `bun test` inside `packages/apisguru-apis-bulksms.com-1.0.0-openapi/`.
