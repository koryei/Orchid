---
name: apisguru-apis-azure-com-monitor-baseline-api-2018-09-01-swagger
description: Call the MonitorManagementClient API (version 2018-09-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-baselineapi-2018-09-01-swagger. Use when a task mentions MonitorManagementClient or operations such as BaselineGet, MetricBaselineGet.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-baseline_api-2018-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-baseline_api-2018-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `BaselineGet` — `GET /{resourceUri}/providers/microsoft.insights/baseline`: Gets the baseline values for a resource.
- `MetricBaselineGet` — `GET /{resourceUri}/providers/microsoft.insights/baseline/{metricName}`: Gets the baseline values for a specific metric.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-baseline_api-2018-09-01-swagger/`.
