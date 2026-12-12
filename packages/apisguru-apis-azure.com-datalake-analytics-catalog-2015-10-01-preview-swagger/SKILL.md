---
name: apisguru-apis-azure-com-datalake-analytics-catalog-2015-10-25ae0
description: Call the DataLakeAnalyticsCatalogManagementClient API (version 2015-10-01-preview, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-analytics-catalog-2015-10-01-preview-swagger. Use when a task mentions DataLakeAnalyticsCatalogManagementClient or operations such as CatalogListDatabases, CatalogGetDatabase, CatalogListAssemblies.
---

# DataLakeAnalyticsCatalogManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeAnalyticsCatalogManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-analytics-catalog-2015-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-analytics-catalog-2015-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 30 shown)

- `CatalogListDatabases` — `GET /catalog/usql/databases`: Retrieves the list of databases from the Data Lake Analytics catalog.
- `CatalogGetDatabase` — `GET /catalog/usql/databases/{databaseName}`: Retrieves the specified database from the Data Lake Analytics catalog.
- `CatalogListAssemblies` — `GET /catalog/usql/databases/{databaseName}/assemblies`: Retrieves the list of assemblies from the Data Lake Analytics catalog.
- `CatalogGetAssembly` — `GET /catalog/usql/databases/{databaseName}/assemblies/{assemblyName}`: Retrieves the specified assembly from the Data Lake Analytics catalog.
- `CatalogListCredentials` — `GET /catalog/usql/databases/{databaseName}/credentials`: Retrieves the list of credentials from the Data Lake Analytics catalog.
- `CatalogGetCredential` — `GET /catalog/usql/databases/{databaseName}/credentials/{credentialName}`: Retrieves the specified credential from the Data Lake Analytics catalog.
- `CatalogListExternalDataSources` — `GET /catalog/usql/databases/{databaseName}/externaldatasources`: Retrieves the list of external data sources from the Data Lake Analytics catalog.
- `CatalogGetExternalDataSource` — `GET /catalog/usql/databases/{databaseName}/externaldatasources/{externalDataSourceName}`: Retrieves the specified external data source from the Data Lake Analytics catalog.
- `CatalogListSchemas` — `GET /catalog/usql/databases/{databaseName}/schemas`: Retrieves the list of schemas from the Data Lake Analytics catalog.
- `CatalogGetSchema` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}`: Retrieves the specified schema from the Data Lake Analytics catalog.
- `CatalogListProcedures` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures`: Retrieves the list of procedures from the Data Lake Analytics catalog.
- `CatalogGetProcedure` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures/{procedureName}`: Retrieves the specified procedure from the Data Lake Analytics catalog.
- `CatalogListTables` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables`: Retrieves the list of tables from the Data Lake Analytics catalog.
- `CatalogGetTable` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}`: Retrieves the specified table from the Data Lake Analytics catalog.
- `CatalogListTablePartitions` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions`: Retrieves the list of table partitions from the Data Lake Analytics catalog.
- `CatalogGetTablePartition` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}`: Retrieves the specified table partition from the Data Lake Analytics catalog.
- `CatalogListTableStatistics` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics`: Retrieves the list of table statistics from the Data Lake Analytics catalog.
- `CatalogGetTableStatistic` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics/{statisticsName}`: Retrieves the specified table statistics from the Data Lake Analytics catalog.
- `CatalogListTableTypes` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes`: Retrieves the list of table types from the Data Lake Analytics catalog.
- `CatalogGetTableType` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes/{tableTypeName}`: Retrieves the specified table type from the Data Lake Analytics catalog.
- `CatalogListTableValuedFunctions` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions`: Retrieves the list of table valued functions from the Data Lake Analytics catalog.
- `CatalogGetTableValuedFunction` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions/{tableValuedFunctionName}`: Retrieves the specified table valued function from the Data Lake Analytics catalog.
- `CatalogListTypes` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/types`: Retrieves the list of types within the specified database and schema from the Data Lake Analytics…
- `CatalogListViews` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/views`: Retrieves the list of views from the Data Lake Analytics catalog.
- `CatalogGetView` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/views/{viewName}`: Retrieves the specified view from the Data Lake Analytics catalog.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-analytics-catalog-2015-10-01-preview-swagger/`.
