---
name: apisguru-apis-vtex-local-marketplace-apis-1-0-openapi
description: Call the Marketplace API API (version 1.0, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-marketplace-apis-1.0-openapi. Use when a task mentions Marketplace API or operations such as InventoryNotification, PriceNotification, Getofferslist.
---

# Marketplace API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Marketplace API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-marketplace-apis-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-marketplace-apis-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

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
