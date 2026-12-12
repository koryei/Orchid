---
name: apisguru-apis-amazonaws-com-quicksight-2018-04-01-openapi
description: Call the Amazon QuickSight API (version 2018-04-01, 161 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-quicksight-2018-04-01-openapi. Use when a task mentions Amazon QuickSight or operations such as DescribeIngestion, CreateIngestion, CancelIngestion.
---

# Amazon QuickSight

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon QuickSight API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-quicksight-2018-04-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-quicksight-2018-04-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://quicksight.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 161 shown)

- `DescribeIngestion` — `GET /accounts/{AwsAccountId}/data-sets/{DataSetId}/ingestions/{IngestionId}`: Describes a SPICE ingestion.
- `CreateIngestion` — `PUT /accounts/{AwsAccountId}/data-sets/{DataSetId}/ingestions/{IngestionId}`: Creates and starts a new SPICE ingestion for a dataset.
- `CancelIngestion` — `DELETE /accounts/{AwsAccountId}/data-sets/{DataSetId}/ingestions/{IngestionId}`: Cancels an ongoing ingestion of data into SPICE.
- `DescribeAccountCustomization` — `GET /accounts/{AwsAccountId}/customizations`: Describes the customizations associated with the provided Amazon Web Services account and Amazon…
- `UpdateAccountCustomization` — `PUT /accounts/{AwsAccountId}/customizations`: Updates Amazon QuickSight customizations for the current Amazon Web Services Region.
- `CreateAccountCustomization` — `POST /accounts/{AwsAccountId}/customizations`: Creates Amazon QuickSight customizations for the current Amazon Web Services Region.
- `DeleteAccountCustomization` — `DELETE /accounts/{AwsAccountId}/customizations`: Deletes all Amazon QuickSight customizations in this Amazon Web Services Region for the specified…
- `DescribeAccountSubscription` — `GET /account/{AwsAccountId}`: Use the DescribeAccountSubscription operation to receive a description of an Amazon QuickSight…
- `CreateAccountSubscription` — `POST /account/{AwsAccountId}`: Creates an Amazon QuickSight account, or subscribes to Amazon QuickSight Q.
- `DeleteAccountSubscription` — `DELETE /account/{AwsAccountId}`: Use the DeleteAccountSubscription operation to delete an Amazon QuickSight account.
- `DescribeAnalysis` — `GET /accounts/{AwsAccountId}/analyses/{AnalysisId}`: Provides a summary of the metadata for an analysis.
- `UpdateAnalysis` — `PUT /accounts/{AwsAccountId}/analyses/{AnalysisId}`: Updates an analysis in Amazon QuickSight
- `CreateAnalysis` — `POST /accounts/{AwsAccountId}/analyses/{AnalysisId}`: Creates an analysis in Amazon QuickSight.
- `DeleteAnalysis` — `DELETE /accounts/{AwsAccountId}/analyses/{AnalysisId}`: Deletes an analysis from Amazon QuickSight.
- `DescribeDashboard` — `GET /accounts/{AwsAccountId}/dashboards/{DashboardId}`: Provides a summary for a dashboard.
- `UpdateDashboard` — `PUT /accounts/{AwsAccountId}/dashboards/{DashboardId}`: Updates a dashboard in an Amazon Web Services account.
- `CreateDashboard` — `POST /accounts/{AwsAccountId}/dashboards/{DashboardId}`: Creates a dashboard from either a template or directly with a DashboardDefinition .
- `DeleteDashboard` — `DELETE /accounts/{AwsAccountId}/dashboards/{DashboardId}`: Deletes a dashboard.
- `ListDataSets` — `GET /accounts/{AwsAccountId}/data-sets`: Lists all of the datasets belonging to the current Amazon Web Services account in an Amazon Web…
- `CreateDataSet` — `POST /accounts/{AwsAccountId}/data-sets`: Creates a dataset.
- `ListDataSources` — `GET /accounts/{AwsAccountId}/data-sources`: Lists data sources in current Amazon Web Services Region that belong to this Amazon Web Services…
- `CreateDataSource` — `POST /accounts/{AwsAccountId}/data-sources`: Creates a data source.
- `DescribeFolder` — `GET /accounts/{AwsAccountId}/folders/{FolderId}`: Describes a folder.
- `UpdateFolder` — `PUT /accounts/{AwsAccountId}/folders/{FolderId}`: Updates the name of a folder.
- `CreateFolder` — `POST /accounts/{AwsAccountId}/folders/{FolderId}`: Creates an empty shared folder.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-quicksight-2018-04-01-openapi/`.
