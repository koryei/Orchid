---
name: apisguru-apis-azure-com-hdinsight-scriptactions-2015-03-01-55fcb
description: Call the HDInsightManagementClient API (version 2015-03-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hdinsight-scriptactions-2015-03-01-preview-swagger. Use when a task mentions HDInsightManagementClient or operations such as ClustersExecuteScriptActions, ScriptActionsListPersistedScripts, ScriptActionsDelete.
---

# HDInsightManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HDInsightManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hdinsight-scriptactions-2015-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hdinsight-scriptactions-2015-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ClustersExecuteScriptActions` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/executeScriptActions`: Executes script actions on the specified HDInsight cluster.
- `ScriptActionsListPersistedScripts` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/scriptActions`: Lists all the persisted script actions for the specified cluster.
- `ScriptActionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/scriptActions/{scriptName}`: Deletes a specified persisted script action of the cluster.
- `ScriptExecutionHistoryList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/scriptExecutionHistory`: Lists all scripts' execution history for the specified cluster.
- `ScriptActionsGetExecutionDetail` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/scriptExecutionHistory/{scriptExecutionId}`: Gets the script execution detail for the given script execution ID.
- `ScriptExecutionHistoryPromote` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/scriptExecutionHistory/{scriptExecutionId}/promote`: Promotes the specified ad-hoc script execution to a persisted script.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hdinsight-scriptactions-2015-03-01-preview-swagger/`.
