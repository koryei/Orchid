---
name: apisguru-apis-googleapis-com-adexchangebuyer-v1-4-openapi
description: Call the Ad Exchange Buyer API API (version v1.4, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-adexchangebuyer-v1.4-openapi. Use when a task mentions Ad Exchange Buyer API or operations such as adexchangebuyer.accounts.list, adexchangebuyer.accounts.get, adexchangebuyer.accounts.update.
---

# Ad Exchange Buyer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ad Exchange Buyer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-adexchangebuyer-v1.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-adexchangebuyer-v1.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/adexchangebuyer/v1.4`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 38 shown)

- `adexchangebuyer.accounts.list` — `GET /accounts`: Retrieves the authenticated user's list of accounts.
- `adexchangebuyer.accounts.get` — `GET /accounts/{id}`: Gets one account by ID.
- `adexchangebuyer.accounts.update` — `PUT /accounts/{id}`: Updates an existing account.
- `adexchangebuyer.accounts.patch` — `PATCH /accounts/{id}`: Updates an existing account.
- `adexchangebuyer.billingInfo.list` — `GET /billinginfo`: Retrieves a list of billing information for all accounts of the authenticated user.
- `adexchangebuyer.billingInfo.get` — `GET /billinginfo/{accountId}`: Returns the billing information for one account specified by account ID.
- `adexchangebuyer.budget.get` — `GET /billinginfo/{accountId}/{billingId}`: Returns the budget information for the adgroup specified by the accountId and billingId.
- `adexchangebuyer.budget.update` — `PUT /billinginfo/{accountId}/{billingId}`: Updates the budget amount for the budget of the adgroup specified by the accountId and billingId…
- `adexchangebuyer.budget.patch` — `PATCH /billinginfo/{accountId}/{billingId}`: Updates the budget amount for the budget of the adgroup specified by the accountId and billingId…
- `adexchangebuyer.creatives.list` — `GET /creatives`: Retrieves a list of the authenticated user's active creatives.
- `adexchangebuyer.creatives.insert` — `POST /creatives`: Submit a new creative.
- `adexchangebuyer.creatives.get` — `GET /creatives/{accountId}/{buyerCreativeId}`: Gets the status for a single creative.
- `adexchangebuyer.creatives.addDeal` — `POST /creatives/{accountId}/{buyerCreativeId}/addDeal/{dealId}`: Add a deal id association for the creative.
- `adexchangebuyer.creatives.listDeals` — `GET /creatives/{accountId}/{buyerCreativeId}/listDeals`: Lists the external deal ids associated with the creative.
- `adexchangebuyer.creatives.removeDeal` — `POST /creatives/{accountId}/{buyerCreativeId}/removeDeal/{dealId}`: Remove a deal id associated with the creative.
- `adexchangebuyer.performanceReport.list` — `GET /performancereport`: Retrieves the authenticated user's list of performance metrics.
- `adexchangebuyer.pretargetingConfig.list` — `GET /pretargetingconfigs/{accountId}`: Retrieves a list of the authenticated user's pretargeting configurations.
- `adexchangebuyer.pretargetingConfig.insert` — `POST /pretargetingconfigs/{accountId}`: Inserts a new pretargeting configuration.
- `adexchangebuyer.pretargetingConfig.get` — `GET /pretargetingconfigs/{accountId}/{configId}`: Gets a specific pretargeting configuration
- `adexchangebuyer.pretargetingConfig.update` — `PUT /pretargetingconfigs/{accountId}/{configId}`: Updates an existing pretargeting config.
- `adexchangebuyer.pretargetingConfig.delete` — `DELETE /pretargetingconfigs/{accountId}/{configId}`: Deletes an existing pretargeting config.
- `adexchangebuyer.pretargetingConfig.patch` — `PATCH /pretargetingconfigs/{accountId}/{configId}`: Updates an existing pretargeting config.
- `adexchangebuyer.marketplaceprivateauction.updateproposal` — `POST /privateauction/{privateAuctionId}/updateproposal`: Update a given private auction proposal
- `adexchangebuyer.products.search` — `GET /products/search`: Gets the requested product.
- `adexchangebuyer.products.get` — `GET /products/{productId}`: Gets the requested product by id.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-adexchangebuyer-v1.4-openapi/`.
