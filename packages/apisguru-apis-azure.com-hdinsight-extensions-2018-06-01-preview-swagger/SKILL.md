---
name: apisguru-apis-azure-com-hdinsight-extensions-2018-06-01-pr-29051
description: Call the HDInsightManagementClient API (version 2018-06-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hdinsight-extensions-2018-06-01-preview-swagger. Use when a task mentions HDInsightManagementClient or operations such as ExtensionsGetMonitoringStatus, ExtensionsEnableMonitoring, ExtensionsDisableMonitoring.
---

# HDInsightManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HDInsightManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hdinsight-extensions-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hdinsight-extensions-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ExtensionsGetMonitoringStatus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/clustermonitoring`: Gets the status of Operations Management Suite (OMS) on the HDInsight cluster.
- `ExtensionsEnableMonitoring` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/clustermonitoring`: Enables the Operations Management Suite (OMS) on the HDInsight cluster.
- `ExtensionsDisableMonitoring` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/clustermonitoring`: Disables the Operations Management Suite (OMS) on the HDInsight cluster.
- `ExtensionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/{extensionName}`: Gets the extension properties for the specified HDInsight cluster extension.
- `ExtensionsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/{extensionName}`: Creates an HDInsight cluster extension.
- `ExtensionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/{extensionName}`: Deletes the specified extension for HDInsight cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hdinsight-extensions-2018-06-01-preview-swagger/`.
