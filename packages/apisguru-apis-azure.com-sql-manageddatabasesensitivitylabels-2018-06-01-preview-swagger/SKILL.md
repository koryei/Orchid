---
name: apisguru-apis-azure-com-sql-manageddatabasesensitivitylabe-42a9c
description: Call the SqlManagementClient API (version 2018-06-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-manageddatabasesensitivitylabels-2018-06-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as ManagedDatabaseSensitivityLabelsListCurrentByDatabase, ManagedDatabaseSensitivityLabelsListRecommendedByDatabase, ManagedDatabaseSensitivityLabelsGet.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-manageddatabasesensitivitylabels-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-manageddatabasesensitivitylabels-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `ManagedDatabaseSensitivityLabelsListCurrentByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/currentSensitivityLabels`: Gets the sensitivity labels of a given database
- `ManagedDatabaseSensitivityLabelsListRecommendedByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/recommendedSensitivityLabels`: Gets the sensitivity labels of a given database
- `ManagedDatabaseSensitivityLabelsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}`: Gets the sensitivity label of a given column
- `ManagedDatabaseSensitivityLabelsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}`: Creates or updates the sensitivity label of a given column
- `ManagedDatabaseSensitivityLabelsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}`: Deletes the sensitivity label of a given column
- `ManagedDatabaseSensitivityLabelsDisableRecommendation` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}/disable`: Disables sensitivity recommendations on a given column
- `ManagedDatabaseSensitivityLabelsEnableRecommendation` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}/enable`: Enables sensitivity recommendations on a given column (recommendations are enabled by default on…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-manageddatabasesensitivitylabels-2018-06-01-preview-swagger/`.
