---
name: apisguru-apis-apiz-ebay-com-commerce-identity-v1-1-0-openapi
description: Call the Identity API API (version v1.1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apiz.ebay.com-commerce-identity-v1.1.0-openapi. Use when a task mentions Identity API or operations such as getUser.
---

# Identity API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Identity API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apiz.ebay.com-commerce-identity-v1.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apiz.ebay.com-commerce-identity-v1.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apiz.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (1)

- `getUser` — `GET /user/`: This method retrieves the account profile information for an authenticated user, which requires a…

## Verify

Run `bun test` inside `packages/apisguru-apis-apiz.ebay.com-commerce-identity-v1.1.0-openapi/`.
