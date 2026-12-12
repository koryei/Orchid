---
name: apisguru-apis-googleapis-com-licensing-v1-openapi
description: Call the Enterprise License Manager API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-licensing-v1-openapi. Use when a task mentions Enterprise License Manager API or operations such as licensing.licenseAssignments.insert, licensing.licenseAssignments.get, licensing.licenseAssignments.update.
---

# Enterprise License Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Enterprise License Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-licensing-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-licensing-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://licensing.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `licensing.licenseAssignments.insert` — `POST /apps/licensing/v1/product/{productId}/sku/{skuId}/user`: Assign a license.
- `licensing.licenseAssignments.get` — `GET /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}`: Get a specific user's license by product SKU.
- `licensing.licenseAssignments.update` — `PUT /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}`: Reassign a user's product SKU with a different SKU in the same product.
- `licensing.licenseAssignments.delete` — `DELETE /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}`: Revoke a license.
- `licensing.licenseAssignments.patch` — `PATCH /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}`: Reassign a user's product SKU with a different SKU in the same product.
- `licensing.licenseAssignments.listForProductAndSku` — `GET /apps/licensing/v1/product/{productId}/sku/{skuId}/users`: List all users assigned licenses for a specific product SKU.
- `licensing.licenseAssignments.listForProduct` — `GET /apps/licensing/v1/product/{productId}/users`: List all users assigned licenses for a specific product SKU.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-licensing-v1-openapi/`.
