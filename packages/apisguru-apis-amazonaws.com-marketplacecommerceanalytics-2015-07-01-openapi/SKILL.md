---
name: apisguru-apis-amazonaws-com-marketplacecommerceanalytics-2-e7cfb
description: Call the AWS Marketplace Commerce Analytics API (version 2015-07-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-marketplacecommerceanalytics-2015-07-01-openapi. Use when a task mentions AWS Marketplace Commerce Analytics or operations such as GenerateDataSet, StartSupportDataExport.
---

# AWS Marketplace Commerce Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Marketplace Commerce Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-marketplacecommerceanalytics-2015-07-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-marketplacecommerceanalytics-2015-07-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://marketplacecommerceanalytics.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (2)

- `GenerateDataSet` — `POST /#X-Amz-Target=MarketplaceCommerceAnalytics20150701.GenerateDataSet`: Given a data set type and data set publication date, asynchronously publishes the requested data…
- `StartSupportDataExport` — `POST /#X-Amz-Target=MarketplaceCommerceAnalytics20150701.StartSupportDataExport`: Given a data set type and a from date, asynchronously publishes the requested customer support…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-marketplacecommerceanalytics-2015-07-01-openapi/`.
