---
name: apisguru-apis-azure-com-monitor-calculatebaseline-api-2017-1fb47
description: Call the MonitorManagementClient API (version 2017-11-01-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-calculatebaselineapi-2017-11-01-preview-swagger. Use when a task mentions MonitorManagementClient or operations such as MetricBaselineCalculateBaseline.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-calculatebaseline_api-2017-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-calculatebaseline_api-2017-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `MetricBaselineCalculateBaseline` — `POST /{resourceUri}/providers/microsoft.insights/calculatebaseline`: Lists the baseline values for a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-calculatebaseline_api-2017-11-01-preview-swagger/`.
