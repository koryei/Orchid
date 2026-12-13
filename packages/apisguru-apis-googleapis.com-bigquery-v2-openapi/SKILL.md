---
name: apisguru-apis-googleapis-com-bigquery-v2-openapi
description: Call the BigQuery API (version v2, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-bigquery-v2-openapi. Use when a task mentions BigQuery, projects, datasets, tables, jobs, or operations such as bigquery.jobs.query, bigquery.tables.list, bigquery.tabledata.insertAll.
---

# BigQuery API

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task needs to talk to the BigQuery API - Google's hosted data warehouse (a service that stores large tables and runs SQL over them) - and you want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical trigger phrases:

- "List the datasets in BigQuery project X" - `bigquery.datasets.list`.
- "Create a dataset / table / model / routine in BigQuery" - `bigquery.datasets.insert`, `bigquery.tables.insert`, `bigquery.models` and `bigquery.routines.insert`.
- "Run this SQL against BigQuery and give me the rows" - `bigquery.jobs.query`, then `bigquery.jobs.getQueryResults`.
- "Show the tables in dataset D" or "read the rows of table T" - `bigquery.tables.list`, `bigquery.tabledata.list`.
- "Stream rows into a BigQuery table" - `bigquery.tabledata.insertAll`.
- "What jobs are running in project X?" / "Cancel job J" - `bigquery.jobs.list`, `bigquery.jobs.get`, `bigquery.jobs.cancel`.
- "Who has access to this BigQuery resource?" - `bigquery.tables.getIamPolicy`, `bigquery.tables.setIamPolicy`, `bigquery.tables.testIamPermissions`.
- "Undelete a dataset I removed by mistake" - `bigquery.datasets.undelete`.
- "Which service account does project X use for Cloud KMS?" - `bigquery.projects.getServiceAccount`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-bigquery-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `BigQueryApi` has one typed method per operation. `createClient({ accessToken })` builds one.
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-bigquery-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `callTool(name, args, client)` runs one.
3. Base URL: `https://bigquery.googleapis.com/bigquery/v2`.
4. Authentication: OAuth 2.0. Pass an access token as `accessToken`, or a token provider as `getAccessToken` so it is refreshed before each request.

## Operations (25 of 37 shown)

- `bigquery.projects.list` - `GET /projects`: RPC to list projects to which the user has been granted any project role.
- `bigquery.datasets.list` - `GET /projects/{projectId}/datasets`: Lists all datasets in the specified project to which the user has been granted the READER dataset role.
- `bigquery.datasets.insert` - `POST /projects/{projectId}/datasets`: Creates a new empty dataset.
- `bigquery.datasets.get` - `GET /projects/{projectId}/datasets/{datasetId}`: Returns the dataset specified by datasetID.
- `bigquery.datasets.update` - `PUT /projects/{projectId}/datasets/{datasetId}`: Updates information in an existing dataset.
- `bigquery.datasets.delete` - `DELETE /projects/{projectId}/datasets/{datasetId}`: Deletes the dataset specified by the datasetId value.
- `bigquery.datasets.patch` - `PATCH /projects/{projectId}/datasets/{datasetId}`: Updates information in an existing dataset.
- `bigquery.models.list` - `GET /projects/{projectId}/datasets/{datasetId}/models`: Lists all models in the specified dataset.
- `bigquery.models.get` - `GET /projects/{projectId}/datasets/{datasetId}/models/{modelId}`: Gets the specified model resource by model ID.
- `bigquery.models.delete` - `DELETE /projects/{projectId}/datasets/{datasetId}/models/{modelId}`: Deletes the model specified by modelId from the dataset.
- `bigquery.models.patch` - `PATCH /projects/{projectId}/datasets/{datasetId}/models/{modelId}`: Patch specific fields in the specified model.
- `bigquery.routines.list` - `GET /projects/{projectId}/datasets/{datasetId}/routines`: Lists all routines in the specified dataset.
- `bigquery.routines.insert` - `POST /projects/{projectId}/datasets/{datasetId}/routines`: Creates a new routine in the dataset.
- `bigquery.routines.get` - `GET /projects/{projectId}/datasets/{datasetId}/routines/{routineId}`: Gets the specified routine resource by routine ID.
- `bigquery.routines.update` - `PUT /projects/{projectId}/datasets/{datasetId}/routines/{routineId}`: Updates information in an existing routine.
- `bigquery.routines.delete` - `DELETE /projects/{projectId}/datasets/{datasetId}/routines/{routineId}`: Deletes the routine specified by routineId from the dataset.
- `bigquery.tables.list` - `GET /projects/{projectId}/datasets/{datasetId}/tables`: Lists all tables in the specified dataset.
- `bigquery.tables.insert` - `POST /projects/{projectId}/datasets/{datasetId}/tables`: Creates a new, empty table in the dataset.
- `bigquery.tables.get` - `GET /projects/{projectId}/datasets/{datasetId}/tables/{tableId}`: Gets the specified table resource by table ID.
- `bigquery.tables.update` - `PUT /projects/{projectId}/datasets/{datasetId}/tables/{tableId}`: Updates information in an existing table.
- `bigquery.tables.delete` - `DELETE /projects/{projectId}/datasets/{datasetId}/tables/{tableId}`: Deletes the table specified by tableId from the dataset.
- `bigquery.tables.patch` - `PATCH /projects/{projectId}/datasets/{datasetId}/tables/{tableId}`: Updates information in an existing table.
- `bigquery.tabledata.list` - `GET /projects/{projectId}/datasets/{datasetId}/tables/{tableId}/data`: List the content of a table in rows.
- `bigquery.tabledata.insertAll` - `POST /projects/{projectId}/datasets/{datasetId}/tables/{tableId}/insertAll`: Streams data into BigQuery one record at a time without needing to run a load job.
- `bigquery.rowAccessPolicies.list` - `GET /projects/{projectId}/datasets/{datasetId}/tables/{tableId}/rowAccessPolicies`: Lists all row access policies on the specified table.

The full list of 37 operations is in `README.md`, and `SDK_ENDPOINTS` in `src/client.ts` is the source of truth.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-bigquery-v2-openapi/`.
