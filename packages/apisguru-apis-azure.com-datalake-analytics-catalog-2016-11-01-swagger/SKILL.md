---
name: apisguru-apis-azure-com-datalake-analytics-catalog-2016-11-4485a
description: Call the DataLakeAnalyticsCatalogManagementClient API (version 2016-11-01, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger. Use when a task mentions DataLakeAnalyticsCatalogManagementClient or operations such as CatalogListAcls, CatalogListDatabases, CatalogGetDatabase.
---

# DataLakeAnalyticsCatalogManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeAnalyticsCatalogManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 45 shown)

- `CatalogListAcls` — `GET /catalog/usql/acl`: Retrieves the list of access control list (ACL) entries for the Data Lake Analytics catalog.
- `CatalogListDatabases` — `GET /catalog/usql/databases`: Retrieves the list of databases from the Data Lake Analytics catalog.
- `CatalogGetDatabase` — `GET /catalog/usql/databases/{databaseName}`: Retrieves the specified database from the Data Lake Analytics catalog.
- `CatalogListAclsByDatabase` — `GET /catalog/usql/databases/{databaseName}/acl`: Retrieves the list of access control list (ACL) entries for the database from the Data Lake…
- `CatalogListAssemblies` — `GET /catalog/usql/databases/{databaseName}/assemblies`: Retrieves the list of assemblies from the Data Lake Analytics catalog.
- `CatalogGetAssembly` — `GET /catalog/usql/databases/{databaseName}/assemblies/{assemblyName}`: Retrieves the specified assembly from the Data Lake Analytics catalog.
- `CatalogListCredentials` — `GET /catalog/usql/databases/{databaseName}/credentials`: Retrieves the list of credentials from the Data Lake Analytics catalog.
- `CatalogGetCredential` — `GET /catalog/usql/databases/{databaseName}/credentials/{credentialName}`: Retrieves the specified credential from the Data Lake Analytics catalog.
- `CatalogCreateCredential` — `PUT /catalog/usql/databases/{databaseName}/credentials/{credentialName}`: Creates the specified credential for use with external data sources in the specified database.
- `CatalogDeleteCredential` — `POST /catalog/usql/databases/{databaseName}/credentials/{credentialName}`: Deletes the specified credential in the specified database
- `CatalogUpdateCredential` — `PATCH /catalog/usql/databases/{databaseName}/credentials/{credentialName}`: Modifies the specified credential for use with external data sources in the specified database
- `CatalogListExternalDataSources` — `GET /catalog/usql/databases/{databaseName}/externaldatasources`: Retrieves the list of external data sources from the Data Lake Analytics catalog.
- `CatalogGetExternalDataSource` — `GET /catalog/usql/databases/{databaseName}/externaldatasources/{externalDataSourceName}`: Retrieves the specified external data source from the Data Lake Analytics catalog.
- `CatalogListSchemas` — `GET /catalog/usql/databases/{databaseName}/schemas`: Retrieves the list of schemas from the Data Lake Analytics catalog.
- `CatalogGetSchema` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}`: Retrieves the specified schema from the Data Lake Analytics catalog.
- `CatalogListPackages` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/packages`: Retrieves the list of packages from the Data Lake Analytics catalog.
- `CatalogGetPackage` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/packages/{packageName}`: Retrieves the specified package from the Data Lake Analytics catalog.
- `CatalogListProcedures` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures`: Retrieves the list of procedures from the Data Lake Analytics catalog.
- `CatalogGetProcedure` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures/{procedureName}`: Retrieves the specified procedure from the Data Lake Analytics catalog.
- `CatalogListTableStatisticsByDatabaseAndSchema` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/statistics`: Retrieves the list of all table statistics within the specified schema from the Data Lake…
- `CatalogListTables` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables`: Retrieves the list of tables from the Data Lake Analytics catalog.
- `CatalogGetTable` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}`: Retrieves the specified table from the Data Lake Analytics catalog.
- `CatalogListTablePartitions` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions`: Retrieves the list of table partitions from the Data Lake Analytics catalog.
- `CatalogGetTablePartition` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}`: Retrieves the specified table partition from the Data Lake Analytics catalog.
- `CatalogPreviewTablePartition` — `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}/previewrows`: Retrieves a preview set of rows in given partition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/`.
