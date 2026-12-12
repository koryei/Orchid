---
name: apisguru-apis-amazonaws-com-redshift-data-2019-12-20-openapi
description: Call the Redshift Data API Service API (version 2019-12-20, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-redshift-data-2019-12-20-openapi. Use when a task mentions Redshift Data API Service or operations such as BatchExecuteStatement, CancelStatement, DescribeStatement.
---

# Redshift Data API Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Redshift Data API Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-redshift-data-2019-12-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-redshift-data-2019-12-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://redshift-data.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (10)

- `BatchExecuteStatement` — `POST /#X-Amz-Target=RedshiftData.BatchExecuteStatement`: Runs one or more SQL statements, which can be data manipulation language (DML) or data definition…
- `CancelStatement` — `POST /#X-Amz-Target=RedshiftData.CancelStatement`: Cancels a running query.
- `DescribeStatement` — `POST /#X-Amz-Target=RedshiftData.DescribeStatement`: Describes the details about a specific instance when a query was run by the Amazon Redshift Data…
- `DescribeTable` — `POST /#X-Amz-Target=RedshiftData.DescribeTable`: Describes the detailed information about a table from metadata in the cluster.
- `ExecuteStatement` — `POST /#X-Amz-Target=RedshiftData.ExecuteStatement`: Runs an SQL statement, which can be data manipulation language (DML) or data definition language…
- `GetStatementResult` — `POST /#X-Amz-Target=RedshiftData.GetStatementResult`: Fetches the temporarily cached result of an SQL statement.
- `ListDatabases` — `POST /#X-Amz-Target=RedshiftData.ListDatabases`: List the databases in a cluster.
- `ListSchemas` — `POST /#X-Amz-Target=RedshiftData.ListSchemas`: Lists the schemas in a database.
- `ListStatements` — `POST /#X-Amz-Target=RedshiftData.ListStatements`: List of SQL statements.
- `ListTables` — `POST /#X-Amz-Target=RedshiftData.ListTables`: List the tables in a database.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-redshift-data-2019-12-20-openapi/`.
