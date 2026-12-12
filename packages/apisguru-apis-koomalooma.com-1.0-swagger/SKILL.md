---
name: apisguru-apis-koomalooma-com-1-0-swagger
description: Call the koomalooma Partner API API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-koomalooma.com-1.0-swagger. Use when a task mentions koomalooma Partner API or operations such as POST /users, POST /users/{userid}/commitments.
---

# koomalooma Partner API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the koomalooma Partner API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-koomalooma.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-koomalooma.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.koomalooma.com/api`.
4. Authentication: API key (`apikey`).

## Operations (2)

- `POST /users`: Create a User
- `POST /users/{user_id}/commitments`: Assign points to a User

## Verify

Run `bun test` inside `packages/apisguru-apis-koomalooma.com-1.0-swagger/`.
