---
name: apisguru-apis-ebay-com-sell-analytics-1-2-0-openapi
description: Call the Seller Service Metrics API API (version 1.2.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-sell-analytics-1.2.0-openapi. Use when a task mentions Seller Service Metrics API or operations such as getCustomerServiceMetric, findSellerStandardsProfiles, getSellerStandardsProfile.
---

# Seller Service Metrics API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Seller Service Metrics API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-sell-analytics-1.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-sell-analytics-1.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (4)

- `getCustomerServiceMetric` — `GET /customer_service_metric/{customer_service_metric_type}/{evaluation_type}`: Use this method to retrieve a seller's performance and rating for the customer service metric.
- `findSellerStandardsProfiles` — `GET /seller_standards_profile`: This call retrieves all the standards profiles for the associated seller.
- `getSellerStandardsProfile` — `GET /seller_standards_profile/{program}/{cycle}`: This call retrieves a single standards profile for the associated seller.
- `getTrafficReport` — `GET /traffic_report`: This method returns a report that details the user traffic received by a seller's listings.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-sell-analytics-1.2.0-openapi/`.
