---
name: apisguru-apis-cdcgov-local-prime-data-hub-0-2-0-oas3-openapi
description: Call the Prime ReportStream API (version 0.2.0-oas3, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cdcgov.local-prime-data-hub-0.2.0-oas3-openapi. Use when a task mentions Prime ReportStream or operations such as POST /reports, GET /settings/organizations, HEAD /settings/organizations.
---

# Prime ReportStream

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Prime ReportStream API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cdcgov.local-prime-data-hub-0.2.0-oas3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cdcgov.local-prime-data-hub-0.2.0-oas3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cdcgov.local`.
4. Authentication: API key (`ApiKeyAuth`), OAuth 2.0 (`OAuth2`).

## Operations (14)

- `POST /reports`: Post a report to the data hub
- `GET /settings/organizations`: The settings for all organizations of the system.
- `HEAD /settings/organizations`: Retrived the last modified for all settings of the system.
- `GET /settings/organizations/{organizationName}`: A single organization settings
- `PUT /settings/organizations/{organizationName}`: Create or update the direct settings associated with an organization
- `DELETE /settings/organizations/{organizationName}`: Delete an organization (and the associated receivers and senders)
- `GET /settings/organizations/{organizationName}/receivers`: A list of receivers and their current settings
- `GET /settings/organizations/{organizationName}/receivers/{receiverName}`: The settings of a single of receiver
- `PUT /settings/organizations/{organizationName}/receivers/{receiverName}`: Update a single reciever
- `DELETE /settings/organizations/{organizationName}/receivers/{receiverName}`: Delete a receiver
- `GET /settings/organizations/{organizationName}/senders`: A list of senders
- `GET /settings/organizations/{organizationName}/senders/{senderName}`: The settings of a single of sender
- `PUT /settings/organizations/{organizationName}/senders/{senderName}`: Update a single sender
- `DELETE /settings/organizations/{organizationName}/senders/{senderName}`: Delete a sender

## Verify

Run `bun test` inside `packages/apisguru-apis-cdcgov.local-prime-data-hub-0.2.0-oas3-openapi/`.
