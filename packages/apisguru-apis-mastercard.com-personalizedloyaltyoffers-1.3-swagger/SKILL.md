---
name: apisguru-apis-mastercard-com-personalizedloyaltyoffers-1-3-616ec
description: Call the Personalized Offers API (version 1.3, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-personalizedloyaltyoffers-1.3-swagger. Use when a task mentions Personalized Offers or operations such as POST /activatestatementcreditoffer, GET /matchedoffers, GET /offerdetails.
---

# Personalized Offers

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Personalized Offers API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-personalizedloyaltyoffers-1.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-personalizedloyaltyoffers-1.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com/plo/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `POST /activatestatementcreditoffer`: Make Statement Credit Offer Available Redeemable
- `GET /matchedoffers`: Returns Matched Offers
- `GET /offerdetails`: Returns Information on an Offer
- `GET /redeemedoffers`: Returns Redeemed Offers
- `GET /statementcreditactivationdetail`: Returns Information About Redeemable Postpaid Credit Offer
- `POST /userfeedback`: Provide User Feedback on Offer
- `GET /usersavings`: Returns Savings for the User
- `GET /usertoken`: Returns User Session Token

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-personalizedloyaltyoffers-1.3-swagger/`.
