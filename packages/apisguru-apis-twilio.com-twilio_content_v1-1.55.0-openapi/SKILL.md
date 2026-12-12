---
name: apisguru-apis-twilio-com-twilio-content-v1-1-55-0-openapi
description: Call the Twilio - Content API (version 1.55.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliocontentv1-1.55.0-openapi. Use when a task mentions Twilio - Content or operations such as ListContent, FetchContent, DeleteContent.
---

# Twilio - Content

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Content API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_content_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_content_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://content.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (6)

- `ListContent` — `GET /v1/Content`: Retrieve a list of Contents belonging to the account used to make the request
- `FetchContent` — `GET /v1/Content/{Sid}`: Fetch a Content resource by its unique Content Sid
- `DeleteContent` — `DELETE /v1/Content/{Sid}`: Deletes a Content resource
- `FetchApprovalFetch` — `GET /v1/Content/{Sid}/ApprovalRequests`: Fetch a Content resource's approval status by its unique Content Sid
- `ListContentAndApprovals` — `GET /v1/ContentAndApprovals`: Retrieve a list of Contents with approval statuses belonging to the account used to make the request
- `ListLegacyContent` — `GET /v1/LegacyContent`: Retrieve a list of Legacy Contents belonging to the account used to make the request

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_content_v1-1.55.0-openapi/`.
