---
name: apisguru-apis-azure-com-datafactory-2018-06-01-swagger
description: Call the DataFactoryManagementClient API (version 2018-06-01, 76 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datafactory-2018-06-01-swagger. Use when a task mentions DataFactoryManagementClient or operations such as OperationsList, FactoriesList, FactoriesConfigureFactoryRepo.
---

# DataFactoryManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataFactoryManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datafactory-2018-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datafactory-2018-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 76 shown)

- `OperationsList` — `GET /providers/Microsoft.DataFactory/operations`: Lists the available Azure Data Factory API operations.
- `FactoriesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/factories`: Lists factories under the specified subscription.
- `FactoriesConfigureFactoryRepo` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/locations/{locationId}/configureFactoryRepo`: Updates a factory's repo information.
- `ExposureControlGetFeatureValue` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/locations/{locationId}/getFeatureValue`: Get exposure control feature for specific location.
- `FactoriesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories`: Lists factories.
- `FactoriesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}`: Gets a factory.
- `FactoriesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}`: Creates or updates a factory.
- `FactoriesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}`: Deletes a factory.
- `FactoriesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}`: Updates a factory.
- `DataFlowDebugSessionAddDataFlow` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/addDataFlowToDebugSession`: Add a data flow into debug session.
- `DataFlowDebugSessionCreate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/createDataFlowDebugSession`: Creates a data flow debug session.
- `DataFlowsListByFactory` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/dataflows`: Lists data flows.
- `DataFlowsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/dataflows/{dataFlowName}`: Gets a data flow.
- `DataFlowsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/dataflows/{dataFlowName}`: Creates or updates a data flow.
- `DataFlowsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/dataflows/{dataFlowName}`: Deletes a data flow.
- `DatasetsListByFactory` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/datasets`: Lists datasets.
- `DatasetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/datasets/{datasetName}`: Gets a dataset.
- `DatasetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/datasets/{datasetName}`: Creates or updates a dataset.
- `DatasetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/datasets/{datasetName}`: Deletes a dataset.
- `DataFlowDebugSessionDelete` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/deleteDataFlowDebugSession`: Deletes a data flow debug session.
- `DataFlowDebugSessionExecuteCommand` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/executeDataFlowDebugCommand`: Execute a data flow debug command.
- `FactoriesGetDataPlaneAccess` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/getDataPlaneAccess`: Get Data Plane access.
- `ExposureControlGetFeatureValueByFactory` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/getFeatureValue`: Get exposure control feature for specific factory.
- `FactoriesGetGitHubAccessToken` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/getGitHubAccessToken`: Get GitHub Access Token.
- `IntegrationRuntimesListByFactory` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes`: Lists integration runtimes.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datafactory-2018-06-01-swagger/`.
