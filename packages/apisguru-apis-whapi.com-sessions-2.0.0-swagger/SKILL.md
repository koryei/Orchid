---
name: apisguru-apis-whapi-com-sessions-2-0-0-swagger
description: Call the Sessions API API (version 2.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-whapi.com-sessions-2.0.0-swagger. Use when a task mentions Sessions API or operations such as logIn, validateSession, logOut.
---

# Sessions API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Sessions API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-whapi.com-sessions-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-whapi.com-sessions-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.whapi.com/v2/sessions`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `logIn` — `POST /tickets`: Logs in a customer and obtains an authentication ticket.
- `validateSession` — `GET /tickets/{tgt}`: Checks the validity of a session ticket.
- `logOut` — `DELETE /tickets/{tgt}`: Log out a customer.
- `getServiceTicket` — `GET /tickets/{tgt}/serviceTicket`: Obtains a one-time Service Ticket that can be used to access other William Hill services.

## Verify

Run `bun test` inside `packages/apisguru-apis-whapi.com-sessions-2.0.0-swagger/`.
