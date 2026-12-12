---
name: apisguru-apis-azure-com-hdinsight-configurations-2015-03-0-2ff33
description: Call the HDInsightManagementClient API (version 2015-03-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hdinsight-configurations-2015-03-01-preview-swagger. Use when a task mentions HDInsightManagementClient or operations such as ConfigurationsList, ConfigurationsGet, ConfigurationsUpdate.
---

# HDInsightManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HDInsightManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hdinsight-configurations-2015-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hdinsight-configurations-2015-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ConfigurationsList` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/configurations`: Gets all configuration information for an HDI cluster.
- `ConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/configurations/{configurationName}`: The configuration object for the specified cluster.
- `ConfigurationsUpdate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/configurations/{configurationName}`: Configures the HTTP settings on the specified cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hdinsight-configurations-2015-03-01-preview-swagger/`.
