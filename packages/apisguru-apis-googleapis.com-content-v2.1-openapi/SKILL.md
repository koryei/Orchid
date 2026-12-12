---
name: apisguru-apis-googleapis-com-content-v2-1-openapi
description: Call the Content API for Shopping API (version v2.1, 175 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-content-v2.1-openapi. Use when a task mentions Content API for Shopping or operations such as content.accounts.authinfo, content.accounts.custombatch, content.accounts.credentials.create.
---

# Content API for Shopping

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Content API for Shopping API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-content-v2.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-content-v2.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://shoppingcontent.googleapis.com/content/v2.1`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 175 shown)

- `content.accounts.authinfo` — `GET /accounts/authinfo`: Returns information about the authenticated user.
- `content.accounts.custombatch` — `POST /accounts/batch`: Retrieves, inserts, updates, and deletes multiple Merchant Center (sub-)accounts in a single…
- `content.accounts.credentials.create` — `POST /accounts/{accountId}/credentials`: Uploads credentials for the Merchant Center account.
- `content.accounts.labels.list` — `GET /accounts/{accountId}/labels`: Lists the labels assigned to an account.
- `content.accounts.labels.create` — `POST /accounts/{accountId}/labels`: Creates a new label, not assigned to any account.
- `content.accounts.labels.delete` — `DELETE /accounts/{accountId}/labels/{labelId}`: Deletes a label and removes it from all accounts to which it was assigned.
- `content.accounts.labels.patch` — `PATCH /accounts/{accountId}/labels/{labelId}`: Updates a label.
- `content.accounts.returncarrier.list` — `GET /accounts/{accountId}/returncarrier`: Lists available return carriers in the merchant account.
- `content.accounts.returncarrier.create` — `POST /accounts/{accountId}/returncarrier`: Links return carrier to a merchant account.
- `content.accounts.returncarrier.delete` — `DELETE /accounts/{accountId}/returncarrier/{carrierAccountId}`: Delete a return carrier in the merchant account.
- `content.accounts.returncarrier.patch` — `PATCH /accounts/{accountId}/returncarrier/{carrierAccountId}`: Updates a return carrier in the merchant account.
- `content.accountstatuses.custombatch` — `POST /accountstatuses/batch`: Retrieves multiple Merchant Center account statuses in a single request.
- `content.accounttax.custombatch` — `POST /accounttax/batch`: Retrieves and updates tax settings of multiple accounts in a single request.
- `content.datafeeds.custombatch` — `POST /datafeeds/batch`: Deletes, fetches, gets, inserts and updates multiple datafeeds in a single request.
- `content.datafeedstatuses.custombatch` — `POST /datafeedstatuses/batch`: Gets multiple Merchant Center datafeed statuses in a single request.
- `content.liasettings.custombatch` — `POST /liasettings/batch`: Retrieves and/or updates the LIA settings of multiple accounts in a single request.
- `content.liasettings.listposdataproviders` — `GET /liasettings/posdataproviders`: Retrieves the list of POS data providers that have active settings for the all eiligible countries.
- `content.localinventory.custombatch` — `POST /localinventory/batch`: Updates local inventory for multiple products or stores in a single request.
- `content.pos.custombatch` — `POST /pos/batch`: Batches multiple POS-related calls in a single request.
- `content.products.custombatch` — `POST /products/batch`: Retrieves, inserts, and deletes multiple products in a single request.
- `content.productstatuses.custombatch` — `POST /productstatuses/batch`: Gets the statuses of multiple products in a single request.
- `content.regionalinventory.custombatch` — `POST /regionalinventory/batch`: Updates regional inventory for multiple products or regions in a single request.
- `content.returnaddress.custombatch` — `POST /returnaddress/batch`: Batches multiple return address related calls in a single request.
- `content.returnpolicy.custombatch` — `POST /returnpolicy/batch`: Batches multiple return policy related calls in a single request.
- `content.shippingsettings.custombatch` — `POST /shippingsettings/batch`: Retrieves and updates the shipping settings of multiple accounts in a single request.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-content-v2.1-openapi/`.
