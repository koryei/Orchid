---
name: apisguru-apis-adyen-com-payoutservice-52-openapi
description: Call the Adyen Payout API API (version 52, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-payoutservice-52-openapi. Use when a task mentions Adyen Payout API or operations such as post-confirmThirdParty, post-declineThirdParty, post-payout.
---

# Adyen Payout API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Payout API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-payoutservice-52-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-payoutservice-52-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pal-test.adyen.com/pal/servlet/Payout/v52`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (6)

- `post-confirmThirdParty` — `POST /confirmThirdParty`: Confirm a payout
- `post-declineThirdParty` — `POST /declineThirdParty`: Cancel a payout
- `post-payout` — `POST /payout`: Make an instant card payout
- `post-storeDetail` — `POST /storeDetail`: Store payout details
- `post-storeDetailAndSubmitThirdParty` — `POST /storeDetailAndSubmitThirdParty`: Store details and submit a payout
- `post-submitThirdParty` — `POST /submitThirdParty`: Submit a payout

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-payoutservice-52-openapi/`.
