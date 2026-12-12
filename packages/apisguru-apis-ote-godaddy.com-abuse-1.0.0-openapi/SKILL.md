---
name: apisguru-apis-ote-godaddy-com-abuse-1-0-0-openapi
description: Call the API API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ote-godaddy.com-abuse-1.0.0-openapi. Use when a task mentions API or operations such as getTickets, createTicket, getTicketInfo.
---

# API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ote-godaddy.com-abuse-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ote-godaddy.com-abuse-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.ote-godaddy.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `getTickets` — `GET /v1/abuse/tickets`: List all abuse tickets ids that match user provided filters
- `createTicket` — `POST /v1/abuse/tickets`: Create a new abuse ticket
- `getTicketInfo` — `GET /v1/abuse/tickets/{ticketId}`: Return the abuse ticket data for a given ticket id

## Verify

Run `bun test` inside `packages/apisguru-apis-ote-godaddy.com-abuse-1.0.0-openapi/`.
