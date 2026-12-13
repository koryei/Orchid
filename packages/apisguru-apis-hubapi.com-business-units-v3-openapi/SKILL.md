---
name: apisguru-apis-hubapi-com-business-units-v3-openapi
description: Call the Business Units API (version v3, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-business-units-v3-openapi. Use when a task mentions Business Units or operations such as get-/business-units/v3/business-units/user/{userId}getByUserID.
---

# Business Units

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Business Units API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-business-units-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-business-units-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com`.
4. Authentication: OAuth 2.0 (`oauth2legacy`), API key (`privateappslegacy`).

## Operations (1)

- `get-/business-units/v3/business-units/user/{userId}getByUserID` — `GET /business-units/v3/business-units/user/{userId}`: Get Business Units for a user

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-business-units-v3-openapi/`.
