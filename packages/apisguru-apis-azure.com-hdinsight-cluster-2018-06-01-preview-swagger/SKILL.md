---
name: apisguru-apis-azure-com-hdinsight-cluster-2018-06-01-previ-ce99d
description: Call the HDInsightManagementClient API (version 2018-06-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hdinsight-cluster-2018-06-01-preview-swagger. Use when a task mentions HDInsightManagementClient or operations such as ClustersList, ClustersListByResourceGroup, ClustersGet.
---

# HDInsightManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HDInsightManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hdinsight-cluster-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hdinsight-cluster-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `ClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/clusters`: Lists all the HDInsight clusters under the subscription.
- `ClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters`: Lists the HDInsight clusters in a resource group.
- `ClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}`: Gets the specified cluster.
- `ClustersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}`: Creates a new HDInsight cluster with the specified parameters.
- `ClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}`: Deletes the specified HDInsight cluster.
- `ClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}`: Patch HDInsight cluster with the specified parameters.
- `ClustersGetGatewaySettings` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/getGatewaySettings`: Gets the gateway settings for the specified cluster.
- `ClustersResize` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/roles/{roleName}/resize`: Resizes the specified HDInsight cluster to the specified size.
- `ClustersRotateDiskEncryptionKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/rotatediskencryptionkey`: Rotate disk encryption key of the specified HDInsight cluster.
- `ClustersUpdateGatewaySettings` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/updateGatewaySettings`: Configures the gateway settings on the specified cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hdinsight-cluster-2018-06-01-preview-swagger/`.
