---
name: apisguru-apis-rbaskets-in-1-0-0-swagger
description: Call the Request Baskets API API (version 1.0.0, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rbaskets.in-1.0.0-swagger. Use when a task mentions Request Baskets API or operations such as GET /api/baskets, GET /api/baskets/{name}, PUT /api/baskets/{name}.
---

# Request Baskets API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Request Baskets API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rbaskets.in-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rbaskets.in-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rbaskets.in`.
4. Authentication: API key (`baskettoken`), API key (`servicetoken`).

## Operations (20)

- `GET /api/baskets`: Get baskets
- `GET /api/baskets/{name}`: Get basket settings
- `PUT /api/baskets/{name}`: Update basket settings
- `POST /api/baskets/{name}`: Create new basket
- `DELETE /api/baskets/{name}`: Delete basket
- `GET /api/baskets/{name}/requests`: Get collected requests
- `DELETE /api/baskets/{name}/requests`: Delete all requests
- `GET /api/baskets/{name}/responses/{method}`: Get response settings
- `PUT /api/baskets/{name}/responses/{method}`: Update response settings
- `GET /api/stats`: Get baskets statistics
- `GET /api/version`: Get service version
- `GET /baskets`: Get baskets
- `GET /baskets/{name}`: Get basket settings
- `PUT /baskets/{name}`: Update basket settings
- `POST /baskets/{name}`: Create new basket
- `DELETE /baskets/{name}`: Delete basket
- `GET /baskets/{name}/requests`: Get collected requests
- `DELETE /baskets/{name}/requests`: Delete all requests
- `GET /baskets/{name}/responses/{method}`: Get response settings
- `PUT /baskets/{name}/responses/{method}`: Update response settings

## Verify

Run `bun test` inside `packages/apisguru-apis-rbaskets.in-1.0.0-swagger/`.
