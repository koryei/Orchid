---
name: apisguru-apis-azure-com-cosmos-db-2019-12-12-swagger
description: Call the Cosmos DB API (version 2019-12-12, 101 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cosmos-db-2019-12-12-swagger. Use when a task mentions Cosmos DB or operations such as DatabaseAccountsCheckNameExists, OperationsList, DatabaseAccountsList.
---

# Cosmos DB

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cosmos DB API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cosmos-db-2019-12-12-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cosmos-db-2019-12-12-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 101 shown)

- `DatabaseAccountsCheckNameExists` — `HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}`: Checks that the Azure Cosmos DB account name already exists.
- `OperationsList` — `GET /providers/Microsoft.DocumentDB/operations`: Lists all of the available Cosmos DB Resource Provider operations.
- `DatabaseAccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts`: Lists all the Azure Cosmos DB database accounts available under the subscription.
- `DatabaseAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts`: Lists all the Azure Cosmos DB database accounts available under the given resource group.
- `DatabaseAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Retrieves the properties of an existing Azure Cosmos DB database account.
- `DatabaseAccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Creates or updates an Azure Cosmos DB database account.
- `DatabaseAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Deletes an existing Azure Cosmos DB database account.
- `DatabaseAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Updates the properties of an existing Azure Cosmos DB database account.
- `CassandraResourcesListCassandraKeyspaces` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces`: Lists the Cassandra keyspaces under an existing Azure Cosmos DB database account.
- `CassandraResourcesGetCassandraKeyspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}`: Gets the Cassandra keyspaces under an existing Azure Cosmos DB database account with the provided…
- `CassandraResourcesCreateUpdateCassandraKeyspace` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}`: Create or update an Azure Cosmos DB Cassandra keyspace
- `CassandraResourcesDeleteCassandraKeyspace` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}`: Deletes an existing Azure Cosmos DB Cassandra keyspace.
- `CassandraResourcesListCassandraTables` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}/tables`: Lists the Cassandra table under an existing Azure Cosmos DB database account.
- `CassandraResourcesGetCassandraTable` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}`: Gets the Cassandra table under an existing Azure Cosmos DB database account.
- `CassandraResourcesCreateUpdateCassandraTable` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}`: Create or update an Azure Cosmos DB Cassandra Table
- `CassandraResourcesDeleteCassandraTable` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}`: Deletes an existing Azure Cosmos DB Cassandra table.
- `CassandraResourcesGetCassandraTableThroughput` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}/throughputSettings/default`: Gets the RUs per second of the Cassandra table under an existing Azure Cosmos DB database account…
- `CassandraResourcesUpdateCassandraTableThroughput` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}/throughputSettings/default`: Update RUs per second of an Azure Cosmos DB Cassandra table
- `CassandraResourcesGetCassandraKeyspaceThroughput` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}/throughputSettings/default`: Gets the RUs per second of the Cassandra Keyspace under an existing Azure Cosmos DB database…
- `CassandraResourcesUpdateCassandraKeyspaceThroughput` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/cassandraKeyspaces/{keyspaceName}/throughputSettings/default`: Update RUs per second of an Azure Cosmos DB Cassandra Keyspace
- `CollectionListMetricDefinitions` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/databases/{databaseRid}/collections/{collectionRid}/metricDefinitions`: Retrieves metric definitions for the given collection.
- `CollectionListMetrics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/databases/{databaseRid}/collections/{collectionRid}/metrics`: Retrieves the metrics determined by the given filter for the given database account and collection.
- `PartitionKeyRangeIdListMetrics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`: Retrieves the metrics determined by the given filter for the given partition key range id.
- `CollectionPartitionListMetrics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`: Retrieves the metrics determined by the given filter for the given collection, split by partition.
- `CollectionPartitionListUsages` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/databases/{databaseRid}/collections/{collectionRid}/partitions/usages`: Retrieves the usages (most recent storage data) for the given collection, split by partition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cosmos-db-2019-12-12-swagger/`.
