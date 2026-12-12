---
name: apisguru-apis-ote-godaddy-com-shoppers-1-0-0-openapi
description: Call the API API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ote-godaddy.com-shoppers-1.0.0-openapi. Use when a task mentions API or operations such as createSubaccount, get, update.
---

# API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ote-godaddy.com-shoppers-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ote-godaddy.com-shoppers-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.ote-godaddy.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `createSubaccount` — `POST /v1/shoppers/subaccount`: Create a Subaccount owned by the authenticated Reseller
- `get` — `GET /v1/shoppers/{shopperId}`: Get details for the specified Shopper
- `update` — `POST /v1/shoppers/{shopperId}`: Update details for the specified Shopper
- `delete` — `DELETE /v1/shoppers/{shopperId}`: Request the deletion of a shopper profile
- `changePassword` — `PUT /v1/shoppers/{shopperId}/factors/password`: Set subaccount's password
- `getStatus` — `GET /v1/shoppers/{shopperId}/status`: Get details for the specified Shopper

## Verify

Run `bun test` inside `packages/apisguru-apis-ote-godaddy.com-shoppers-1.0.0-openapi/`.
