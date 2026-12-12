---
name: apisguru-apis-vtex-local-promotions-1-0-openapi
description: Call the Promotions & Taxes API API (version 1.0, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-promotions--1.0-openapi. Use when a task mentions Promotions & Taxes API or operations such as Usagenotification, GetArchivedPromotions, ArchivePromotion.
---

# Promotions & Taxes API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Promotions & Taxes API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-promotions--1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-promotions--1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 31 shown)

- `Usagenotification` — `POST /api/rnb/pub/notifications`: Usage notification
- `GetArchivedPromotions` — `GET /api/rnb/pvt/archive/benefits/calculatorConfiguration`: List Archived Promotions
- `ArchivePromotion` — `POST /api/rnb/pvt/archive/calculatorConfiguration/{idCalculatorConfiguration}`: Archive Promotion or Tax
- `Getarchivedbycouponcode` — `GET /api/rnb/pvt/archive/coupon/{couponCode}`: Get archived coupon by coupon code
- `Archivebycouponcode` — `POST /api/rnb/pvt/archive/coupon/{couponCode}`: Archive coupon by coupon code
- `GetArchivedTaxes` — `GET /api/rnb/pvt/archive/taxes/calculatorConfiguration`: List Archived Taxes
- `GetAllBenefits` — `GET /api/rnb/pvt/benefits/calculatorconfiguration`: Get All Promotions
- `CreateOrUpdateCalculatorConfiguration` — `POST /api/rnb/pvt/calculatorconfiguration`: Create or Update Promotion or Tax
- `GetCalculatorConfigurationById` — `GET /api/rnb/pvt/calculatorconfiguration/{idCalculatorConfiguration}`: Get Promotion or Tax by ID
- `Getcampaignaudiences` — `GET /api/rnb/pvt/campaignConfiguration`: Get all campaign audiences
- `Setcampaignconfiguration` — `POST /api/rnb/pvt/campaignConfiguration`: Create campaign audience
- `Getcampaignconfiguration` — `GET /api/rnb/pvt/campaignConfiguration/{campaignId}`: Get campaign audience configuration
- `Getall` — `GET /api/rnb/pvt/coupon`: Get all coupons
- `Update` — `POST /api/rnb/pvt/coupon`: Update coupon
- `POST /api/rnb/pvt/coupon/`: Create coupon
- `Getusage` — `GET /api/rnb/pvt/coupon/usage/{couponCode}`: Get coupon usage
- `Getbycouponcode` — `GET /api/rnb/pvt/coupon/{couponCode}`: Get coupon by coupon code
- `MassiveGeneration` — `POST /api/rnb/pvt/coupons`: Coupon Massive Generation
- `POST /api/rnb/pvt/import/calculatorConfiguration`: Create Multiple SKU Promotion
- `PUT /api/rnb/pvt/import/calculatorConfiguration/{promotionId}`: Update Multiple SKU Promotion
- `POST /api/rnb/pvt/multiple-coupons`: Create multiple coupons
- `GetAllTaxes` — `GET /api/rnb/pvt/taxes/calculatorconfiguration`: Get All Taxes
- `UnarchivePromotion` — `POST /api/rnb/pvt/unarchive/calculatorConfiguration/{idCalculatorConfiguration}`: Unarchive Promotion or Tax
- `Unarchivebycouponcode` — `POST /api/rnb/pvt/unarchive/coupon/{couponCode}`: Unarchive coupon by coupon code
- `Saveprice` — `POST /price-sheet`: Save Price

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-promotions--1.0-openapi/`.
