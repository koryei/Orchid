---
name: apisguru-apis-amazonaws-com-pricing-2017-10-15-openapi
description: Call the AWS Price List Service API (version 2017-10-15, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-pricing-2017-10-15-openapi. Use when a task mentions AWS Price List Service or operations such as DescribeServices, GetAttributeValues, GetPriceListFileUrl.
---

# AWS Price List Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Price List Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-pricing-2017-10-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-pricing-2017-10-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.pricing.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (5)

- `DescribeServices` — `POST /#X-Amz-Target=AWSPriceListService.DescribeServices`: Returns the metadata for one service or a list of the metadata for all services.
- `GetAttributeValues` — `POST /#X-Amz-Target=AWSPriceListService.GetAttributeValues`: Returns a list of attribute values.
- `GetPriceListFileUrl` — `POST /#X-Amz-Target=AWSPriceListService.GetPriceListFileUrl`: This feature is in preview release and is subject to change.
- `GetProducts` — `POST /#X-Amz-Target=AWSPriceListService.GetProducts`: Returns a list of all products that match the filter criteria.
- `ListPriceLists` — `POST /#X-Amz-Target=AWSPriceListService.ListPriceLists`: This feature is in preview release and is subject to change.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-pricing-2017-10-15-openapi/`.
