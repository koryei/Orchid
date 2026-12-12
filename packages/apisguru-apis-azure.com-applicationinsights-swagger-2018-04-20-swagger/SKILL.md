---
name: apisguru-apis-azure-com-applicationinsights-swagger-2018-0-d862b
description: Call the Application Insights Data Plane API (version 2018-04-20, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-swagger-2018-04-20-swagger. Use when a task mentions Application Insights Data Plane or operations such as EventsGetOdataMetadata, EventsGetByType, EventsGet.
---

# Application Insights Data Plane

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Application Insights Data Plane API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-swagger-2018-04-20-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-swagger-2018-04-20-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `EventsGetOdataMetadata` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}/events/$metadata`: Get OData metadata
- `EventsGetByType` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}/events/{eventType}`: Execute OData query
- `EventsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}/events/{eventType}/{eventId}`: Get an event
- `MetricsGetMetadata` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}/metrics/metadata`: Retrieve metric metadata
- `MetricsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}/metrics/{metricId}`: Retrieve metric data
- `QueryGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}/query`: Execute an Analytics query
- `QueryExecute` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}/query`: Execute an Analytics query

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-swagger-2018-04-20-swagger/`.
