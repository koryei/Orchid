---
name: apisguru-apis-azure-com-operationalinsights-clusters-2019-e5338
description: Call the Azure Log Analytics API (version 2019-08-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-operationalinsights-clusters-2019-08-01-preview-swagger. Use when a task mentions Azure Log Analytics or operations such as ClustersList, ClustersListByResourceGroup, ClustersGet.
---

# Azure Log Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Log Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-operationalinsights-clusters-2019-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-operationalinsights-clusters-2019-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/clusters`: Gets the Log Analytics clusters in a subscription.
- `ClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/clusters`: Gets Log Analytics clusters in a resource group.
- `ClustersGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/clusters/{clusterName}`: Gets a Log Analytics cluster instance.
- `ClustersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/clusters/{clusterName}`: Create or update a Log Analytics cluster.
- `ClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/clusters/{clusterName}`: Deletes a cluster instance.
- `ClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/clusters/{clusterName}`: Updates a Log Analytics cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-operationalinsights-clusters-2019-08-01-preview-swagger/`.
