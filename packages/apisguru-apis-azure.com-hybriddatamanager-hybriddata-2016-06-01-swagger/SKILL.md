---
name: apisguru-apis-azure-com-hybriddatamanager-hybriddata-2016-38a34
description: Call the HybridDataManagementClient API (version 2016-06-01, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hybriddatamanager-hybriddata-2016-06-01-swagger. Use when a task mentions HybridDataManagementClient or operations such as OperationsList, DataManagersList, DataManagersListByResourceGroup.
---

# HybridDataManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HybridDataManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hybriddatamanager-hybriddata-2016-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hybriddatamanager-hybriddata-2016-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 29 shown)

- `OperationsList` — `GET /providers/Microsoft.HybridData/operations`: This method gets all the operations.
- `DataManagersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridData/dataManagers`: Lists all the data manager resources available under the subscription.
- `DataManagersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers`: Lists all the data manager resources available under the given resource group.
- `DataManagersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}`: Gets information about the specified data manager resource.
- `DataManagersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}`: Creates a new data manager resource with the specified parameters.
- `DataManagersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}`: Deletes a data manager resource in Microsoft Azure.
- `DataManagersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}`: Updates the properties of an existing data manager resource.
- `DataServicesListByDataManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices`: This method gets all the data services.
- `DataServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}`: Gets the data service that match the data service name given.
- `JobDefinitionsListByDataService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions`: This method gets all the job definitions of the given data service name.
- `JobDefinitionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}`: This method gets job definition object by name.
- `JobDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}`: Creates or updates a job definition.
- `JobDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}`: This method deletes the given job definition.
- `JobsListByJobDefinition` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}/jobs`: This method gets all the jobs of a given job definition.
- `JobsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}/jobs/{jobId}`: This method gets a data manager job given the jobId.
- `JobsCancel` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}/jobs/{jobId}/cancel`: Cancels the given job.
- `JobsResume` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}/jobs/{jobId}/resume`: Resumes the given job.
- `JobDefinitionsRun` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}/run`: This method runs a job instance of the given job definition.
- `JobsListByDataService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobs`: This method gets all the jobs of a data service type in a given resource.
- `DataStoreTypesListByDataManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataStoreTypes`: Gets all the data store/repository types that the resource supports.
- `DataStoreTypesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataStoreTypes/{dataStoreTypeName}`: Gets the data store/repository type given its name.
- `DataStoresListByDataManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataStores`: Gets all the data stores/repositories in the given resource.
- `DataStoresGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataStores/{dataStoreName}`: This method gets the data store/repository by name.
- `DataStoresCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataStores/{dataStoreName}`: Creates or updates the data store/repository in the data manager.
- `DataStoresDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataStores/{dataStoreName}`: This method deletes the given data store/repository.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hybriddatamanager-hybriddata-2016-06-01-swagger/`.
