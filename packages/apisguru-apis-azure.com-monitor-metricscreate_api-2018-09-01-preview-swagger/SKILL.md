---
name: apisguru-apis-azure-com-monitor-metricscreate-api-2018-09-74cd8
description: Call the Azure Metrics API (version 2018-09-01-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-metricscreateapi-2018-09-01-preview-swagger. Use when a task mentions Azure Metrics or operations such as MetricsCreate.
---

# Azure Metrics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Metrics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-metricscreate_api-2018-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-metricscreate_api-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://monitoring.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `MetricsCreate` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProvider}/{resourceTypeName}/{resourceName}/metrics`: Post the metric values for a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-metricscreate_api-2018-09-01-preview-swagger/`.
