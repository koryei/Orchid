---
name: apisguru-apis-amazonaws-com-pi-2018-02-27-openapi
description: Call the AWS Performance Insights API (version 2018-02-27, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-pi-2018-02-27-openapi. Use when a task mentions AWS Performance Insights or operations such as DescribeDimensionKeys, GetDimensionKeyDetails, GetResourceMetadata.
---

# AWS Performance Insights

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Performance Insights API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-pi-2018-02-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-pi-2018-02-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://pi.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `DescribeDimensionKeys` — `POST /#X-Amz-Target=PerformanceInsightsv20180227.DescribeDimensionKeys`: For a specific time period, retrieve the top N dimension keys for a metric.
- `GetDimensionKeyDetails` — `POST /#X-Amz-Target=PerformanceInsightsv20180227.GetDimensionKeyDetails`: Get the attributes of the specified dimension group for a DB instance or data source.
- `GetResourceMetadata` — `POST /#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetadata`: Retrieve the metadata for different features.
- `GetResourceMetrics` — `POST /#X-Amz-Target=PerformanceInsightsv20180227.GetResourceMetrics`: Retrieve Performance Insights metrics for a set of data sources over a time period.
- `ListAvailableResourceDimensions` — `POST /#X-Amz-Target=PerformanceInsightsv20180227.ListAvailableResourceDimensions`: Retrieve the dimensions that can be queried for each specified metric type on a specified DB…
- `ListAvailableResourceMetrics` — `POST /#X-Amz-Target=PerformanceInsightsv20180227.ListAvailableResourceMetrics`: Retrieve metrics of the specified types that can be queried for a specified DB instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-pi-2018-02-27-openapi/`.
