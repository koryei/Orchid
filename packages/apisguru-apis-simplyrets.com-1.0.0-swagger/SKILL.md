---
name: apisguru-apis-simplyrets-com-1-0-0-swagger
description: Call the SimplyRETS API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-simplyrets.com-1.0.0-swagger. Use when a task mentions SimplyRETS or operations such as GET /openhouses, GET /openhouses/{openHouseKey}, GET /properties.
---

# SimplyRETS

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SimplyRETS API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-simplyrets.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-simplyrets.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.simplyrets.com`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (4)

- `GET /openhouses`: The SimplyRETS OpenHouses API
- `GET /openhouses/{openHouseKey}`: Single OpenHouse Endpoint
- `GET /properties`: The SimplyRETS Listings API
- `GET /properties/{mlsId}`: Single Listing Endpoint

## Verify

Run `bun test` inside `packages/apisguru-apis-simplyrets.com-1.0.0-swagger/`.
