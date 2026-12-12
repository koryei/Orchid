---
name: apisguru-apis-solarvps-com-1-0-0-swagger
description: Call the Solar VPS API (version 1.0.0, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-solarvps.com-1.0.0-swagger. Use when a task mentions Solar VPS or operations such as GET /contacts, GET /dns/{domain}, POST /dns/{domain}/add.
---

# Solar VPS

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Solar VPS API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-solarvps.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-solarvps.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.ss.solarvps.com`.
4. Authentication: API key (`apiKey`).

## Operations (20)

- `GET /contacts`: View all contacts under your account
- `GET /dns/{domain}`: View all your records for a given domain
- `POST /dns/{domain}/add`: Add dns record for given domain
- `POST /dns/{domain}/delete`: Delete dns record for a given domain
- `POST /dns/{domain}/update`: Update dns record for a given domain
- `GET /domains`: View all your domains managed by SolarVPS Distributed DNS
- `POST /domains/add`: Add domain to be managed by SolarVPS Distributed DNS
- `POST /domains/delete`: Delete domain from SolarVPS Distributed DNS
- `GET /key/generate`: Generate API Key
- `GET /key/get`: Get API Key
- `GET /pods`: View all your pods
- `GET /pods/{podId}`: View information on a specific pod
- `GET /pods/{podId}/ping`: Ping your specified pod
- `GET /pods/{podId}/{action}`: Perform action on a specific pod
- `GET /solarray`: View all your monitors
- `GET /solarray/critical`: View all your critical notifications
- `GET /tickets`: View all your tickets
- `POST /tickets/{department}/add`: Open ticket with desired department
- `GET /tickets/{ticketId}`: View details on a specific ticket
- `POST /tickets/{ticketid}/update`: Post a reply to a ticket

## Verify

Run `bun test` inside `packages/apisguru-apis-solarvps.com-1.0.0-swagger/`.
