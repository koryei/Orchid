---
name: apisguru-apis-vtex-local-marketplace-apis-1-0-openapi
description: Call the Suggestions API (version 1.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-marketplace-apis--1.0-openapi. Use when a task mentions Suggestions or operations such as Getsuggestions, Getaccountconfig, Saveaccountconfig.
---

# Suggestions

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Suggestions API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-marketplace-apis--1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-marketplace-apis--1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (15)

- `Getsuggestions` — `GET /suggestions`: Get all SKU suggestions
- `Getaccountconfig` — `GET /suggestions/configuration`: Get Account's Approval Settings
- `Saveaccountconfig` — `PUT /suggestions/configuration`: Save Account's Approval Settings
- `GetautoApprovevaluefromconfig` — `GET /suggestions/configuration/autoapproval/toggle`: Get autoApprove Status in Account Settings
- `Saveautoapproveforaccount` — `PUT /suggestions/configuration/autoapproval/toggle`: Activate autoApprove in Marketplace's Account
- `Saveautoapproveforaccountseller` — `PUT /suggestions/configuration/autoapproval/toggle/seller/{sellerId}`: Activate autoApprove Setting for a Seller
- `Getselleraccountconfig` — `GET /suggestions/configuration/seller/{sellerId}`: Get Seller's Approval Settings
- `Putselleraccountconfig` — `PUT /suggestions/configuration/seller/{sellerId}`: Save Seller's Approval Settings
- `MatchMultiple` — `PUT /suggestions/matches/action/{actionName}`: Match Multiple Received SKUs
- `GetSuggestion` — `GET /suggestions/{sellerId}/{sellerSkuId}`: Get SKU Suggestion by ID
- `SaveSuggestion` — `PUT /suggestions/{sellerId}/{sellerSkuId}`: Send SKU Suggestion
- `DeleteSuggestion` — `DELETE /suggestions/{sellerId}/{sellerSkuId}`: Delete SKU Suggestion
- `GetVersions` — `GET /suggestions/{sellerId}/{sellerskuid}/versions`: Get all Versions
- `GetSuggestionbyversion` — `GET /suggestions/{sellerId}/{sellerskuid}/versions/{version}`: Get Version by ID
- `Match` — `PUT /suggestions/{sellerId}/{sellerskuid}/versions/{version}/matches/{matchid}`: Match Received SKUs individually

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-marketplace-apis--1.0-openapi/`.
