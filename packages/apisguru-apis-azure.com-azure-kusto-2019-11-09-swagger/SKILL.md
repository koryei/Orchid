---
name: apisguru-apis-azure-com-azure-kusto-2019-11-09-swagger
description: Call the KustoManagementClient API (version 2019-11-09, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azure-kusto-2019-11-09-swagger. Use when a task mentions KustoManagementClient or operations such as OperationsList, ClustersList, ClustersCheckNameAvailability.
---

# KustoManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KustoManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azure-kusto-2019-11-09-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azure-kusto-2019-11-09-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 45 shown)

- `OperationsList` — `GET /providers/Microsoft.Kusto/operations`: Lists available operations for the Microsoft.Kusto provider.
- `ClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters`: Lists all Kusto clusters within a subscription.
- `ClustersCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`: Checks that the cluster name is valid and is not already in use.
- `ClustersListSkus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus`: Lists eligible SKUs for Kusto resource provider.
- `ClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters`: Lists all Kusto clusters within a resource group.
- `ClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`: Gets a Kusto cluster.
- `ClustersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`: Create or update a Kusto cluster.
- `ClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`: Deletes a Kusto cluster.
- `ClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}`: Update a Kusto cluster.
- `AttachedDatabaseConfigurationsListByCluster` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/attachedDatabaseConfigurations`: Returns the list of attached database configurations of the given Kusto cluster.
- `AttachedDatabaseConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}`: Returns an attached database configuration.
- `AttachedDatabaseConfigurationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}`: Creates or updates an attached database configuration.
- `AttachedDatabaseConfigurationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}`: Deletes the attached database configuration with the given name.
- `DatabasesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/checkNameAvailability`: Checks that the database name is valid and is not already in use.
- `ClusterPrincipalAssignmentsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/checkPrincipalAssignmentNameAvailability`: Checks that the principal assignment name is valid and is not already in use.
- `DatabasesListByCluster` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases`: Returns the list of databases of the given Kusto cluster.
- `DatabasesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`: Returns a database.
- `DatabasesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`: Creates or updates a database.
- `DatabasesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`: Deletes the database with the given name.
- `DatabasesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}`: Updates a database.
- `DatabasesAddPrincipals` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/addPrincipals`: Add Database principals permissions.
- `DataConnectionsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/checkNameAvailability`: Checks that the data connection name is valid and is not already in use.
- `DatabasePrincipalAssignmentsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/checkPrincipalAssignmentNameAvailability`: Checks that the database principal assignment is valid and is not already in use.
- `DataConnectionsdataConnectionValidation` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnectionValidation`: Checks that the data connection parameters are valid.
- `DataConnectionsListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections`: Returns the list of data connections of the given Kusto database.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azure-kusto-2019-11-09-swagger/`.
