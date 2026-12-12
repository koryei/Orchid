---
name: apisguru-apis-azure-com-sql-workloadclassifiers-2019-06-01-43d85
description: Call the SqlManagementClient API (version 2019-06-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-workloadclassifiers-2019-06-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as WorkloadClassifiersListByWorkloadGroup, WorkloadClassifiersGet, WorkloadClassifiersCreateOrUpdate.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-workloadclassifiers-2019-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-workloadclassifiers-2019-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `WorkloadClassifiersListByWorkloadGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers`: Gets the list of workload classifiers for a workload group
- `WorkloadClassifiersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers/{workloadClassifierName}`: Gets a workload classifier
- `WorkloadClassifiersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers/{workloadClassifierName}`: Creates or updates a workload classifier.
- `WorkloadClassifiersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers/{workloadClassifierName}`: Deletes a workload classifier.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-workloadclassifiers-2019-06-01-preview-swagger/`.
