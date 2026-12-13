---
name: apisguru-apis-azure-com-cosmos-db-2015-04-01-swagger
description: Call the Cosmos DB API (version 2015-04-01, 89 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cosmos-db-2015-04-01-swagger. Use when a task mentions Cosmos DB or operations such as DatabaseAccountsCheckNameExists, OperationsList, DatabaseAccountsList.
---

# Cosmos DB

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cosmos DB API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cosmos-db-2015-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cosmos-db-2015-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 89 shown)

- `DatabaseAccountsCheckNameExists` — `HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}`: Checks that the Azure Cosmos DB account name already exists.
- `OperationsList` — `GET /providers/Microsoft.DocumentDB/operations`: Lists all of the available Cosmos DB Resource Provider operations.
- `DatabaseAccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts`: Lists all the Azure Cosmos DB database accounts available under the subscription.
- `DatabaseAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts`: Lists all the Azure Cosmos DB database accounts available under the given resource group.
- `DatabaseAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Retrieves the properties of an existing Azure Cosmos DB database account.
- `DatabaseAccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Creates or updates an Azure Cosmos DB database account.
- `DatabaseAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Deletes an existing Azure Cosmos DB database account.
- `DatabaseAccountsPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Patches the properties of an existing Azure Cosmos DB database account.
- `DatabaseAccountsListCassandraKeyspaces` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces`: Lists the Cassandra keyspaces under an existing Azure Cosmos DB database account.
- `DatabaseAccountsGetCassandraKeyspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}`: Gets the Cassandra keyspaces under an existing Azure Cosmos DB database account with the provided…
- `DatabaseAccountsCreateUpdateCassandraKeyspace` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}`: Create or update an Azure Cosmos DB Cassandra keyspace
- `DatabaseAccountsDeleteCassandraKeyspace` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}`: Deletes an existing Azure Cosmos DB Cassandra keyspace.
- `DatabaseAccountsGetCassandraKeyspaceThroughput` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`: Gets the RUs per second of the Cassandra Keyspace under an existing Azure Cosmos DB database…
- `DatabaseAccountsUpdateCassandraKeyspaceThroughput` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`: Update RUs per second of an Azure Cosmos DB Cassandra Keyspace
- `DatabaseAccountsListCassandraTables` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables`: Lists the Cassandra table under an existing Azure Cosmos DB database account.
- `DatabaseAccountsGetCassandraTable` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`: Gets the Cassandra table under an existing Azure Cosmos DB database account.
- `DatabaseAccountsCreateUpdateCassandraTable` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`: Create or update an Azure Cosmos DB Cassandra Table
- `DatabaseAccountsDeleteCassandraTable` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`: Deletes an existing Azure Cosmos DB Cassandra table.
- `DatabaseAccountsGetCassandraTableThroughput` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`: Gets the RUs per second of the Cassandra table under an existing Azure Cosmos DB database account…
- `DatabaseAccountsUpdateCassandraTableThroughput` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`: Update RUs per second of an Azure Cosmos DB Cassandra table
- `DatabaseAccountsListGremlinDatabases` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases`: Lists the Gremlin databases under an existing Azure Cosmos DB database account.
- `DatabaseAccountsGetGremlinDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases/{databaseName}`: Gets the Gremlin databases under an existing Azure Cosmos DB database account with the provided…
- `DatabaseAccountsCreateUpdateGremlinDatabase` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases/{databaseName}`: Create or update an Azure Cosmos DB Gremlin database
- `DatabaseAccountsDeleteGremlinDatabase` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases/{databaseName}`: Deletes an existing Azure Cosmos DB Gremlin database.
- `DatabaseAccountsListGremlinGraphs` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases/{databaseName}/graphs`: Lists the Gremlin graph under an existing Azure Cosmos DB database account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cosmos-db-2015-04-01-swagger/`.
