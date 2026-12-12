---
name: apisguru-apis-who-hosts-this-com-0-0-1-swagger
description: Call the Who Hosts This API API (version 0.0.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-who-hosts-this.com-0.0.1-swagger. Use when a task mentions Who Hosts This API or operations such as GET /Detect, GET /Status.
---

# Who Hosts This API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Who Hosts This API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-who-hosts-this.com-0.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-who-hosts-this.com-0.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.who-hosts-this.com/APIEndpoint`.
4. Authentication: API key (`QueryKey`).

## Operations (2)

- `GET /Detect`: Discover the hosting provider for a web site
- `GET /Status`: View usage details for the current billing period

## Verify

Run `bun test` inside `packages/apisguru-apis-who-hosts-this.com-0.0.1-swagger/`.
