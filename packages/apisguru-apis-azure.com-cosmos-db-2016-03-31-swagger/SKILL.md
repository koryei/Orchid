---
name: apisguru-apis-azure-com-cosmos-db-2016-03-31-swagger
description: Call the Azure Cosmos DB resource provider API (version 2016-03-31, 89 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cosmos-db-2016-03-31-swagger. Use when a task mentions Cosmos DB accounts, keys, throughput, metrics, or operations such as DatabaseAccounts_Get, DatabaseAccounts_ListKeys, DatabaseAccounts_ListMetrics.
---

# Cosmos DB

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Cosmos DB API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.
It manages database accounts and their children (Cassandra keyspaces and tables, Gremlin databases and graphs, MongoDB databases and collections, SQL databases and containers, Tables), plus keys, connection strings, regions and metrics.

## Trigger phrases

Use this package when a request sounds like one of these:

- "Check whether the Cosmos DB account name `ddb1` is free" — `checkNameExists` (`DatabaseAccounts_CheckNameExists`).
- "List the Cosmos DB accounts in subscription `subid`" or "in resource group `rg1`" — `listDatabaseAccounts`, `listDatabaseAccountsByResourceGroup`.
- "Show me the properties of account `ddb1`" — `getDatabaseAccount` (`DatabaseAccounts_Get`).
- "Create (or update) a Cosmos DB account", "patch its tags or capabilities", "delete the account" — `createOrUpdateDatabaseAccount`, `patchDatabaseAccount`, `deleteDatabaseAccount`.
- "Return the access keys", "give me the read-only keys", "regenerate the primary key", "list the connection strings" for an account — `listKeys`, `getReadOnlyKeys` / `listReadOnlyKeys`, `regenerateKey`, `listConnectionStrings`.
- "Change the failover priority", "take a region offline", "bring a region back online" — `failoverPriorityChange`, `offlineRegion`, `onlineRegion`.
- "What throughput (RU/s) does this keyspace, table, database, graph, collection, container or Table have, and raise it" — the `get*Throughput` and `update*Throughput` methods.
- "List the Cassandra keyspaces / Gremlin graphs / MongoDB collections / SQL containers / Tables of account `ddb1`" — the matching `list*` methods.
- "Show request metrics or storage usages for this account, database, collection, partition or region" — `listAccountMetrics`, `listCollectionMetrics`, `listDatabaseUsages`, `listRegionMetrics`, `listPercentileMetrics` and the other `list*Metrics` / `list*Usages` methods. These need an OData `$filter` (for example `(name.value eq 'Total Requests')`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cosmos-db-2016-03-31-swagger/src/client.ts`. `new OrchidClient({ accessToken })` (or `createClient(...)`) exposes one method per operation; `SDK_ENDPOINTS` lists every operation as a `(method, path, operationId)` triple.
2. Auth: `src/auth.ts` exports `createTokenProvider` and `oauthFetch` for a bearer token that refreshes once on a 401.
3. MCP: the tools live in `packages/apisguru-apis-azure.com-cosmos-db-2016-03-31-swagger/src/mcp.ts`. `MCP_SERVER` and `MCP_TOOLS` have one strict-schema tool per operation, named in snake case after the operation id (for example `database_accounts_get`).
4. Base URL: `https://management.azure.com`, with `api-version=2016-03-31` added automatically.
5. Authentication: OAuth 2.0 (`azure_auth`, scope `user_impersonation`).

## Operations (25 of 89 shown)

- `DatabaseAccounts_CheckNameExists` — `HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}`: Checks that the Azure Cosmos DB account name already exists.
- `Operations_List` — `GET /providers/Microsoft.DocumentDB/operations`: Lists all of the available Cosmos DB Resource Provider operations.
- `DatabaseAccounts_List` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts`: Lists all the Azure Cosmos DB database accounts available under the subscription.
- `DatabaseAccounts_ListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts`: Lists all the Azure Cosmos DB database accounts available under the given resource group.
- `DatabaseAccounts_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Retrieves the properties of an existing Azure Cosmos DB database account.
- `DatabaseAccounts_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Creates or updates an Azure Cosmos DB database account.
- `DatabaseAccounts_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Deletes an existing Azure Cosmos DB database account.
- `DatabaseAccounts_Patch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`: Patches the properties of an existing Azure Cosmos DB database account.
- `DatabaseAccounts_ListCassandraKeyspaces` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces`: Lists the Cassandra keyspaces under an existing Azure Cosmos DB database account.
- `DatabaseAccounts_GetCassandraKeyspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}`: Gets the Cassandra keyspaces under an existing Azure Cosmos DB database account with the provided…
- `DatabaseAccounts_CreateUpdateCassandraKeyspace` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}`: Create or update an Azure Cosmos DB Cassandra keyspace
- `DatabaseAccounts_DeleteCassandraKeyspace` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}`: Deletes an existing Azure Cosmos DB Cassandra keyspace.
- `DatabaseAccounts_GetCassandraKeyspaceThroughput` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`: Gets the RUs per second of the Cassandra Keyspace under an existing Azure Cosmos DB database…
- `DatabaseAccounts_UpdateCassandraKeyspaceThroughput` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`: Update RUs per second of an Azure Cosmos DB Cassandra Keyspace
- `DatabaseAccounts_ListCassandraTables` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables`: Lists the Cassandra table under an existing Azure Cosmos DB database account.
- `DatabaseAccounts_GetCassandraTable` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`: Gets the Cassandra table under an existing Azure Cosmos DB database account.
- `DatabaseAccounts_CreateUpdateCassandraTable` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`: Create or update an Azure Cosmos DB Cassandra Table
- `DatabaseAccounts_DeleteCassandraTable` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`: Deletes an existing Azure Cosmos DB Cassandra table.
- `DatabaseAccounts_GetCassandraTableThroughput` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`: Gets the RUs per second of the Cassandra table under an existing Azure Cosmos DB database account…
- `DatabaseAccounts_UpdateCassandraTableThroughput` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`: Update RUs per second of an Azure Cosmos DB Cassandra table
- `DatabaseAccounts_ListGremlinDatabases` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases`: Lists the Gremlin databases under an existing Azure Cosmos DB database account.
- `DatabaseAccounts_GetGremlinDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases/{databaseName}`: Gets the Gremlin databases under an existing Azure Cosmos DB database account with the provided…
- `DatabaseAccounts_CreateUpdateGremlinDatabase` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases/{databaseName}`: Create or update an Azure Cosmos DB Gremlin database
- `DatabaseAccounts_DeleteGremlinDatabase` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases/{databaseName}`: Deletes an existing Azure Cosmos DB Gremlin database.
- `DatabaseAccounts_ListGremlinGraphs` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/apis/gremlin/databases/{databaseName}/graphs`: Lists the Gremlin graph under an existing Azure Cosmos DB database account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cosmos-db-2016-03-31-swagger/`.
