---
name: apisguru-apis-googleapis-com-paymentsresellersubscription-a5d5f
description: Call the Payments Reseller Subscription API API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-paymentsresellersubscription-v1-openapi. Use when a task mentions Payments Reseller Subscription API or operations such as paymentsresellersubscription.partners.subscriptions.get, paymentsresellersubscription.partners.subscriptions.cancel, paymentsresellersubscription.partners.subscriptions.entitle.
---

# Payments Reseller Subscription API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Payments Reseller Subscription API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-paymentsresellersubscription-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-paymentsresellersubscription-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://paymentsresellersubscription.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (10)

- `paymentsresellersubscription.partners.subscriptions.get` — `GET /v1/{name}`: Used by partners to get a subscription by id.
- `paymentsresellersubscription.partners.subscriptions.cancel` — `POST /v1/{name}:cancel`: Used by partners to cancel a subscription service either immediately or by the end of the current…
- `paymentsresellersubscription.partners.subscriptions.entitle` — `POST /v1/{name}:entitle`: Used by partners to entitle a previously provisioned subscription to the current end user.
- `paymentsresellersubscription.partners.subscriptions.extend` — `POST /v1/{name}:extend`: Opt-in only Most partners should be on auto-extend by default.
- `paymentsresellersubscription.partners.subscriptions.undoCancel` — `POST /v1/{name}:undoCancel`: Used by partners to revoke the pending cancellation of a subscription, which is currently in…
- `paymentsresellersubscription.partners.products.list` — `GET /v1/{parent}/products`: To retrieve the products that can be resold by the partner.
- `paymentsresellersubscription.partners.promotions.list` — `GET /v1/{parent}/promotions`: To retrieve the promotions, such as free trial, that can be used by the partner.
- `paymentsresellersubscription.partners.promotions.findEligible` — `POST /v1/{parent}/promotions:findEligible`: To find eligible promotions for the current user.
- `paymentsresellersubscription.partners.subscriptions.create` — `POST /v1/{parent}/subscriptions`: Used by partners to create a subscription for their customers.
- `paymentsresellersubscription.partners.subscriptions.provision` — `POST /v1/{parent}/subscriptions:provision`: Used by partners to provision a subscription for their customers.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-paymentsresellersubscription-v1-openapi/`.
