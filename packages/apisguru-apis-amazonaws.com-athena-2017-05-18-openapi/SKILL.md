---
name: apisguru-apis-amazonaws-com-athena-2017-05-18-openapi
description: Call the Amazon Athena API (version 2017-05-18, 68 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-athena-2017-05-18-openapi. Use when a task mentions Amazon Athena or operations such as BatchGetNamedQuery, BatchGetPreparedStatement, BatchGetQueryExecution.
---

# Amazon Athena

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Athena API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-athena-2017-05-18-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-athena-2017-05-18-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://athena.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 68 shown)

- `BatchGetNamedQuery` — `POST /#X-Amz-Target=AmazonAthena.BatchGetNamedQuery`: Returns the details of a single named query or a list of up to 50 queries, which you provide as an…
- `BatchGetPreparedStatement` — `POST /#X-Amz-Target=AmazonAthena.BatchGetPreparedStatement`: Returns the details of a single prepared statement or a list of up to 256 prepared statements for…
- `BatchGetQueryExecution` — `POST /#X-Amz-Target=AmazonAthena.BatchGetQueryExecution`: Returns the details of a single query execution or a list of up to 50 query executions, which you…
- `CancelCapacityReservation` — `POST /#X-Amz-Target=AmazonAthena.CancelCapacityReservation`: Cancels the capacity reservation with the specified name.
- `CreateCapacityReservation` — `POST /#X-Amz-Target=AmazonAthena.CreateCapacityReservation`: Creates a capacity reservation with the specified name and number of requested data processing…
- `CreateDataCatalog` — `POST /#X-Amz-Target=AmazonAthena.CreateDataCatalog`: Creates (registers) a data catalog with the specified name and properties.
- `CreateNamedQuery` — `POST /#X-Amz-Target=AmazonAthena.CreateNamedQuery`: Creates a named query in the specified workgroup.
- `CreateNotebook` — `POST /#X-Amz-Target=AmazonAthena.CreateNotebook`: Creates an empty ipynb file in the specified Apache Spark enabled workgroup.
- `CreatePreparedStatement` — `POST /#X-Amz-Target=AmazonAthena.CreatePreparedStatement`: Creates a prepared statement for use with SQL queries in Athena.
- `CreatePresignedNotebookUrl` — `POST /#X-Amz-Target=AmazonAthena.CreatePresignedNotebookUrl`: Gets an authentication token and the URL at which the notebook can be accessed.
- `CreateWorkGroup` — `POST /#X-Amz-Target=AmazonAthena.CreateWorkGroup`: Creates a workgroup with the specified name.
- `DeleteCapacityReservation` — `POST /#X-Amz-Target=AmazonAthena.DeleteCapacityReservation`: Deletes a cancelled capacity reservation.
- `DeleteDataCatalog` — `POST /#X-Amz-Target=AmazonAthena.DeleteDataCatalog`: Deletes a data catalog.
- `DeleteNamedQuery` — `POST /#X-Amz-Target=AmazonAthena.DeleteNamedQuery`: Deletes the named query if you have access to the workgroup in which the query was saved.
- `DeleteNotebook` — `POST /#X-Amz-Target=AmazonAthena.DeleteNotebook`: Deletes the specified notebook.
- `DeletePreparedStatement` — `POST /#X-Amz-Target=AmazonAthena.DeletePreparedStatement`: Deletes the prepared statement with the specified name from the specified workgroup.
- `DeleteWorkGroup` — `POST /#X-Amz-Target=AmazonAthena.DeleteWorkGroup`: Deletes the workgroup with the specified name.
- `ExportNotebook` — `POST /#X-Amz-Target=AmazonAthena.ExportNotebook`: Exports the specified notebook and its metadata.
- `GetCalculationExecution` — `POST /#X-Amz-Target=AmazonAthena.GetCalculationExecution`: Describes a previously submitted calculation execution.
- `GetCalculationExecutionCode` — `POST /#X-Amz-Target=AmazonAthena.GetCalculationExecutionCode`: Retrieves the unencrypted code that was executed for the calculation.
- `GetCalculationExecutionStatus` — `POST /#X-Amz-Target=AmazonAthena.GetCalculationExecutionStatus`: Gets the status of a current calculation.
- `GetCapacityAssignmentConfiguration` — `POST /#X-Amz-Target=AmazonAthena.GetCapacityAssignmentConfiguration`: Gets the capacity assignment configuration for a capacity reservation, if one exists.
- `GetCapacityReservation` — `POST /#X-Amz-Target=AmazonAthena.GetCapacityReservation`: Returns information about the capacity reservation with the specified name.
- `GetDataCatalog` — `POST /#X-Amz-Target=AmazonAthena.GetDataCatalog`: Returns the specified data catalog.
- `GetDatabase` — `POST /#X-Amz-Target=AmazonAthena.GetDatabase`: Returns a database object for the specified database and data catalog.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-athena-2017-05-18-openapi/`.
