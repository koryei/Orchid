---
name: apisguru-apis-googleapis-com-shoppingcontent-v2-openapi
description: Call the Content API for Shopping API (version v2, 86 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-shoppingcontent-v2-openapi. Use when a task mentions Content API for Shopping or operations such as content.accounts.authinfo, content.accounts.custombatch, content.accountstatuses.custombatch.
---

# Content API for Shopping

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Content API for Shopping API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-shoppingcontent-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-shoppingcontent-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://shoppingcontent.googleapis.com/content/v2`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 86 shown)

- `content.accounts.authinfo` — `GET /accounts/authinfo`: Returns information about the authenticated user.
- `content.accounts.custombatch` — `POST /accounts/batch`: Retrieves, inserts, updates, and deletes multiple Merchant Center (sub-)accounts in a single…
- `content.accountstatuses.custombatch` — `POST /accountstatuses/batch`: Retrieves multiple Merchant Center account statuses in a single request.
- `content.accounttax.custombatch` — `POST /accounttax/batch`: Retrieves and updates tax settings of multiple accounts in a single request.
- `content.datafeeds.custombatch` — `POST /datafeeds/batch`: Deletes, fetches, gets, inserts and updates multiple datafeeds in a single request.
- `content.datafeedstatuses.custombatch` — `POST /datafeedstatuses/batch`: Gets multiple Merchant Center datafeed statuses in a single request.
- `content.liasettings.custombatch` — `POST /liasettings/batch`: Retrieves and/or updates the LIA settings of multiple accounts in a single request.
- `content.liasettings.listposdataproviders` — `GET /liasettings/posdataproviders`: Retrieves the list of POS data providers that have active settings for the all eiligible countries.
- `content.orders.custombatch` — `POST /orders/batch`: Retrieves or modifies multiple orders in a single request.
- `content.pos.custombatch` — `POST /pos/batch`: Batches multiple POS-related calls in a single request.
- `content.products.custombatch` — `POST /products/batch`: Retrieves, inserts, and deletes multiple products in a single request.
- `content.productstatuses.custombatch` — `POST /productstatuses/batch`: Gets the statuses of multiple products in a single request.
- `content.shippingsettings.custombatch` — `POST /shippingsettings/batch`: Retrieves and updates the shipping settings of multiple accounts in a single request.
- `content.accounts.list` — `GET /{merchantId}/accounts`: Lists the sub-accounts in your Merchant Center account.
- `content.accounts.insert` — `POST /{merchantId}/accounts`: Creates a Merchant Center sub-account.
- `content.accounts.get` — `GET /{merchantId}/accounts/{accountId}`: Retrieves a Merchant Center account.
- `content.accounts.update` — `PUT /{merchantId}/accounts/{accountId}`: Updates a Merchant Center account.
- `content.accounts.delete` — `DELETE /{merchantId}/accounts/{accountId}`: Deletes a Merchant Center sub-account.
- `content.accounts.claimwebsite` — `POST /{merchantId}/accounts/{accountId}/claimwebsite`: Claims the website of a Merchant Center sub-account.
- `content.accounts.link` — `POST /{merchantId}/accounts/{accountId}/link`: Performs an action on a link between two Merchant Center accounts, namely accountId and…
- `content.accountstatuses.list` — `GET /{merchantId}/accountstatuses`: Lists the statuses of the sub-accounts in your Merchant Center account.
- `content.accountstatuses.get` — `GET /{merchantId}/accountstatuses/{accountId}`: Retrieves the status of a Merchant Center account.
- `content.accounttax.list` — `GET /{merchantId}/accounttax`: Lists the tax settings of the sub-accounts in your Merchant Center account.
- `content.accounttax.get` — `GET /{merchantId}/accounttax/{accountId}`: Retrieves the tax settings of the account.
- `content.accounttax.update` — `PUT /{merchantId}/accounttax/{accountId}`: Updates the tax settings of the account.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-shoppingcontent-v2-openapi/`.
