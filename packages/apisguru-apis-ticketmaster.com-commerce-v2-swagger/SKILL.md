---
name: apisguru-apis-ticketmaster-com-commerce-v2-swagger
description: Call the Commerce API API (version v2, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ticketmaster.com-commerce-v2-swagger. Use when a task mentions Commerce API or operations such as getEventOffers.
---

# Commerce API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Commerce API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ticketmaster.com-commerce-v2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ticketmaster.com-commerce-v2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//www.ticketmaster.com/commerce/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getEventOffers` — `GET /commerce/v2/events/{eventId}/offers`: Event Offers

## Verify

Run `bun test` inside `packages/apisguru-apis-ticketmaster.com-commerce-v2-swagger/`.
