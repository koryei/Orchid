---
name: apisguru-apis-azure-com-monitor-metrics-api-2016-09-01-swagger
description: Call the MonitorClient API (version 2016-09-01, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-metricsapi-2016-09-01-swagger. Use when a task mentions MonitorClient or operations such as MetricsList.
---

# MonitorClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-metrics_api-2016-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-metrics_api-2016-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `MetricsList` — `GET /{resourceUri}/providers/microsoft.insights/metrics`: Lists the metric values for a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-metrics_api-2016-09-01-swagger/`.
