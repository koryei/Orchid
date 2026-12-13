---
name: apisguru-apis-azure-com-datafactory-2017-09-01-preview-swagger
description: Call the DataFactoryManagementClient API (version 2017-09-01-preview, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger. Use when a task mentions DataFactoryManagementClient or operations such as OperationsList, FactoriesList, FactoriesConfigureFactoryRepo.
---

# DataFactoryManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataFactoryManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 50 shown)

- `OperationsList` — `GET /providers/Microsoft.DataFactory/operations`: Lists the available Azure Data Factory API operations.
- `FactoriesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/factories`: Lists factories under the specified subscription.
- `FactoriesConfigureFactoryRepo` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/locations/{locationId}/configureFactoryRepo`: Updates a factory's repo information.
- `FactoriesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories`: Lists factories.
- `FactoriesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}`: Gets a factory.
- `FactoriesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}`: Creates or updates a factory.
- `FactoriesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}`: Deletes a factory.
- `FactoriesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}`: Updates a factory.
- `FactoriesCancelPipelineRun` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/cancelpipelinerun/{runId}`: Cancel a pipeline run by its run ID.
- `DatasetsListByFactory` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/datasets`: Lists datasets.
- `DatasetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/datasets/{datasetName}`: Gets a dataset.
- `DatasetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/datasets/{datasetName}`: Creates or updates a dataset.
- `DatasetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/datasets/{datasetName}`: Deletes a dataset.
- `IntegrationRuntimesListByFactory` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes`: Lists integration runtimes.
- `IntegrationRuntimesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}`: Gets an integration runtime.
- `IntegrationRuntimesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}`: Creates or updates an integration runtime.
- `IntegrationRuntimesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}`: Deletes an integration runtime.
- `IntegrationRuntimesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}`: Updates an integration runtime.
- `IntegrationRuntimesGetConnectionInfo` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}/getConnectionInfo`: Gets the on-premises integration runtime connection information for encrypting the on-premises…
- `IntegrationRuntimesGetStatus` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}/getStatus`: Gets detailed status information for an integration runtime.
- `IntegrationRuntimesListAuthKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}/listAuthKeys`: Retrieves the authentication keys for an integration runtime.
- `IntegrationRuntimesGetMonitoringData` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}/monitoringData`: Get the integration runtime monitoring data, which includes the monitor data for all the nodes…
- `IntegrationRuntimeNodesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}/nodes/{nodeName}`: Deletes a self-hosted integration runtime node.
- `IntegrationRuntimeNodesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}/nodes/{nodeName}`: Updates a self-hosted integration runtime node.
- `IntegrationRuntimeNodesGetIpAddress` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}/nodes/{nodeName}/ipAddress`: Get the IP address of self-hosted integration runtime node.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/`.
