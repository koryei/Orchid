---
name: apisguru-apis-vtex-local-marketplace-apis-1-0-openapi
description: Call the VTEX Marketplace API (version 1.0, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-marketplace-apis-1.0-openapi. Use when a task mentions the VTEX Marketplace API, seller leads, seller commissions, matched offers, sales channel mapping, or operations such as InventoryNotification, Getofferslist or UpsertSellerRequest.
---

# Marketplace API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs to talk to the VTEX Marketplace API: a marketplace invites sellers, configures their accounts, sets commissions and maps sales channels, while sellers report price and inventory changes. It gives you a typed, dependency-free client or ready-made MCP tools instead of hand-written HTTP calls.

Words you may meet: a *seller* is a store that offers products in the marketplace; a *SKU* is one sellable item; a *sales channel* (or trade policy) is a group of products sold under one set of rules; a *seller lead* is an invited seller that has not finished onboarding.

## Trigger phrases

Use it when a request sounds like one of these:

- "Notify the marketplace that the price of SKU 1234 changed for seller seller123." (`PriceNotification`)
- "Tell the marketplace the inventory level changed for this SKU." (`InventoryNotification`)
- "List the offers that are already matched in the marketplace catalog, 10 rows per page." (`Getofferslist`)
- "Show the matched offers for product 941947, or for one SKU inside it." (`GetProductoffers`, `GetSKUoffers`)
- "Which sellers have been invited but are not connected yet?" (`ListSellerLeads` with `status` and `isConnected`)
- "Invite this seller to the marketplace by email." (`CreateSellerLead`)
- "Accept seller lead L-1 and resend its invitation." (`AcceptSellerLead`, `ResendSellerLeadRequest`)
- "Turn this accepted lead into a seller account, or delete the lead." (`CreateSellerFromSellerLead`, `RemoveSellerLead`)
- "List all active sellers in sales channel 1 of type 2." (`GetListSellers`)
- "Configure the seller account, then rename it." (`UpsertSellerRequest`, `UpdateSeller`)
- "Set a 9.85% product and 2.43% freight commission for category 6, or for many categories at once." (`UpsertSellerCommissions`, `BulkUpsertSellerCommissions`)
- "Remove the commission of this category, or list every commission of the seller." (`RemoveSellerCommissions`, `ListSellerCommissions`)
- "Map marketplace sales channel 1 to the seller affiliate GCB." (`UpsertMapping`, `RetrieveMapping`)

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-marketplace-apis-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `OrchidClient` has one method per operation (for example `listMatchedOffers` or `upsertSellerCommission`).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-marketplace-apis-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names are snake case, such as `get_matched_offers` or `upsert_seller_commission`.
3. Base URL: the OpenAPI document lists `https://vtex.local`, but the SDK defaults to `https://{accountName}.{environment}.com.br/api` (account `apiexamples`, environment `vtexcommercestable`). Pass `accountName` and `environment`, or your own `baseUrl`.
4. Authentication: the app key goes in the `X-VTEX-API-AppKey` header and the app token in `X-VTEX-API-AppToken`. You can also pass a `tokenSource` for short-lived bearer tokens; concurrent requests share one refresh.

## Operations (23)

- `InventoryNotification` — `POST /notificator/{sellerId}/changenotification/{skuId}/inventory`: Notify marketplace of inventory update
- `PriceNotification` — `POST /notificator/{sellerId}/changenotification/{skuId}/price`: Notify marketplace of price update
- `Getofferslist` — `GET /offer-manager/pvt/offers`: Get Matched Offers List
- `GetProductoffers` — `GET /offer-manager/pvt/product/{productId}`: Get Matched Offer's Data by Product ID
- `GetSKUoffers` — `GET /offer-manager/pvt/product/{productId}/sku/{skuId}`: Get Matched Offer's Data by SKU ID
- `ListSellerLeads` — `GET /seller-register/pvt/seller-leads`: List Seller Leads
- `CreateSellerLead` — `POST /seller-register/pvt/seller-leads`: Invite Seller Lead
- `RetrieveSellerLead` — `GET /seller-register/pvt/seller-leads/{sellerLeadId}`: Get Seller Lead's Data by Id
- `AcceptSellerLead` — `PUT /seller-register/pvt/seller-leads/{sellerLeadId}`: Accept Seller Lead
- `RemoveSellerLead` — `DELETE /seller-register/pvt/seller-leads/{sellerLeadId}`: Delete Seller Lead
- `CreateSellerFromSellerLead` — `PUT /seller-register/pvt/seller-leads/{sellerLeadId}/seller`: Create Seller From Lead
- `ResendSellerLeadRequest` — `PUT /seller-register/pvt/seller-leads/{sellerLeadId}/status`: Resend Seller Lead Invite
- `GetListSellers` — `GET /seller-register/pvt/sellers`: List Sellers
- `UpsertSellerRequest` — `POST /seller-register/pvt/sellers`: Configure Seller Account
- `GetRetrieveSeller` — `GET /seller-register/pvt/sellers/{sellerId}`: Get Seller data by ID
- `UpdateSeller` — `PATCH /seller-register/pvt/sellers/{sellerId}`: Update Seller by Seller ID
- `ListSellerCommissions` — `GET /seller-register/pvt/sellers/{sellerId}/commissions`: List Seller Commissions by seller ID
- `BulkUpsertSellerCommissions` — `PUT /seller-register/pvt/sellers/{sellerId}/commissions/categories`: Upsert Seller Commissions in Bulk
- `RetrieveSellerCommissions` — `GET /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}`: Get Seller Commissions by Category ID
- `UpsertSellerCommissions` — `PUT /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}`: Upsert Seller Commissions by Category ID
- `RemoveSellerCommissions` — `DELETE /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}`: Remove Seller Commissions by Category ID
- `RetrieveMapping` — `GET /seller-register/pvt/sellers/{sellerId}/sales-channel/mapping`: Get Sales Channel Mapping Data
- `UpsertMapping` — `PUT /seller-register/pvt/sellers/{sellerId}/sales-channel/mapping`: Upsert Sales Channel Mapping

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-marketplace-apis-1.0-openapi/`.
