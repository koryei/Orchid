---
name: apisguru-apis-googleapis-com-androidpublisher-v1-1-openapi
description: Call the Google Play Developer API (version v1.1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-androidpublisher-v1.1-openapi. Use when a task mentions Google Play Developer or operations such as androidpublisher.inapppurchases.get, androidpublisher.purchases.get, androidpublisher.purchases.cancel.
---

# Google Play Developer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play Developer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-androidpublisher-v1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-androidpublisher-v1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/androidpublisher/v1.1/applications`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `androidpublisher.inapppurchases.get` — `GET /{packageName}/inapp/{productId}/purchases/{token}`: Checks the purchase and consumption status of an inapp item.
- `androidpublisher.purchases.get` — `GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}`: Checks whether a user's subscription purchase is valid and returns its expiry time.
- `androidpublisher.purchases.cancel` — `POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel`: Cancels a user's subscription purchase.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-androidpublisher-v1.1-openapi/`.
