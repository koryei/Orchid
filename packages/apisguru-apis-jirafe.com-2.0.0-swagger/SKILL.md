---
name: apisguru-apis-jirafe-com-2-0-0-swagger
description: Call the Jirafe Events API (version 2.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-jirafe.com-2.0.0-swagger. Use when a task mentions Jirafe Events or operations such as postBatch, postCart, postCategory.
---

# Jirafe Events

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Jirafe Events API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-jirafe.com-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-jirafe.com-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://event.jirafe.com/v2`.
4. Authentication: OAuth 2.0 (`oauth2accessCode`), OAuth 2.0 (`oauth2implicit`).

## Operations (6)

- `postBatch` — `POST /{siteId}/batch`: Send a batch for the given site
- `postCart` — `POST /{siteId}/cart`: Send a cart for the given site
- `postCategory` — `POST /{siteId}/category`: Send a category for the given site
- `postCustomer` — `POST /{siteId}/customer`: Send a customer for the given site
- `postOrderCancelled` — `POST /{siteId}/order`: Send a order for the given site
- `postProduct` — `POST /{siteId}/product`: Send a product for the given site

## Verify

Run `bun test` inside `packages/apisguru-apis-jirafe.com-2.0.0-swagger/`.
