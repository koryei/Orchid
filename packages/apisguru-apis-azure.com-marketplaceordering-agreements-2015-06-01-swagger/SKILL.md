---
name: apisguru-apis-azure-com-marketplaceordering-agreements-201-b286a
description: Call the MarketplaceOrdering.Agreements API (version 2015-06-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-marketplaceordering-agreements-2015-06-01-swagger. Use when a task mentions MarketplaceOrdering.Agreements or operations such as OperationsList, MarketplaceAgreementsList, MarketplaceAgreementsGetAgreement.
---

# MarketplaceOrdering.Agreements

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MarketplaceOrdering.Agreements API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-marketplaceordering-agreements-2015-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-marketplaceordering-agreements-2015-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.MarketplaceOrdering/operations`: Lists all of the available Microsoft.MarketplaceOrdering REST API operations.
- `MarketplaceAgreementsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements`: List marketplace agreements in the subscription.
- `MarketplaceAgreementsGetAgreement` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}`: Get marketplace agreement.
- `MarketplaceAgreementsCancel` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}/cancel`: Cancel marketplace terms.
- `MarketplaceAgreementsSign` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}/sign`: Sign marketplace terms.
- `MarketplaceAgreementsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/offerTypes/{offerType}/publishers/{publisherId}/offers/{offerId}/plans/{planId}/agreements/current`: Get marketplace terms.
- `MarketplaceAgreementsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/offerTypes/{offerType}/publishers/{publisherId}/offers/{offerId}/plans/{planId}/agreements/current`: Save marketplace terms.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-marketplaceordering-agreements-2015-06-01-swagger/`.
