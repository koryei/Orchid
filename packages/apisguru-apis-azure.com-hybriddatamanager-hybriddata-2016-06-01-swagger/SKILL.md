---
name: apisguru-azure-com-hybriddatamanager-hybriddata-2016-06-01
description: Use the Azure Hybrid Data Manager API (version 2016-06-01, 29 operations) from TypeScript or through MCP tools with the zero-dependency Orchid package apisguru-apis-azure.com-hybriddatamanager-hybriddata-2016-06-01-swagger. Use when a task mentions data managers, data services, data stores, job definitions or jobs in Microsoft.HybridData.
---

# Azure Hybrid Data Manager

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task involves Microsoft.HybridData in Azure and you want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete triggers:

- "List the data managers in my subscription" or "in resource group X" → `DataManagers_List`, `DataManagers_ListByResourceGroup` (tools `data_managers_list`, `data_managers_list_by_resource_group`).
- "Create / update / delete a data manager" → `DataManagers_Create`, `DataManagers_Update`, `DataManagers_Delete`.
- "Show the data services of a data manager" or "get the DataTransformation service" → `DataServices_ListByDataManager`, `DataServices_Get`.
- "List the data stores", "register a data store", "remove a data store" → `DataStores_ListByDataManager`, `DataStores_CreateOrUpdate`, `DataStores_Delete`, `DataStores_Get`.
- "Which data store types are supported?" → `DataStoreTypes_ListByDataManager`, `DataStoreTypes_Get`.
- "List, create or delete job definitions" → `JobDefinitions_ListByDataManager`, `JobDefinitions_ListByDataService`, `JobDefinitions_CreateOrUpdate`, `JobDefinitions_Delete`, `JobDefinitions_Get`.
- "Run a job definition" → `JobDefinitions_Run` (tool `job_definitions_run`).
- "List jobs", "check a job", "cancel a job", "resume a job" → `Jobs_ListByDataManager`, `Jobs_ListByJobDefinition`, `Jobs_ListByDataService`, `Jobs_Get`, `Jobs_Cancel`, `Jobs_Resume`.
- "Get the encryption public keys" → `PublicKeys_ListByDataManager`, `PublicKeys_Get`.
- "What operations does the provider expose?" → `Operations_List`.

## How to use it

1. SDK: the client lives in `src/client.ts`. `OrchidClient` (also available as `createClient()`) takes the base URL, an access token, a subscription id and fetch options. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema; `createMcpServer(client)` wires them to a client.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`, Azure Active Directory, `user_impersonation` scope). Pass the bearer token as `accessToken`.

## Operations (29)

- `Operations_List` — `GET /providers/Microsoft.HybridData/operations`: lists the operations the provider exposes.
- `DataManagers_List` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridData/dataManagers`: lists the data managers in the subscription.
- `DataManagers_ListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers`: lists the data managers in one resource group.
- `DataManagers_Get` — `GET .../dataManagers/{dataManagerName}`: gets one data manager.
- `DataManagers_Create` — `PUT .../dataManagers/{dataManagerName}`: creates a data manager.
- `DataManagers_Delete` — `DELETE .../dataManagers/{dataManagerName}`: deletes a data manager.
- `DataManagers_Update` — `PATCH .../dataManagers/{dataManagerName}`: updates a data manager (optional `If-Match`).
- `DataServices_ListByDataManager` — `GET .../dataServices`: lists the data services of a data manager.
- `DataServices_Get` — `GET .../dataServices/{dataServiceName}`: gets one data service.
- `JobDefinitions_ListByDataService` — `GET .../dataServices/{dataServiceName}/jobDefinitions`: lists job definitions, optional `$filter`.
- `JobDefinitions_Get` — `GET .../jobDefinitions/{jobDefinitionName}`: gets one job definition.
- `JobDefinitions_CreateOrUpdate` — `PUT .../jobDefinitions/{jobDefinitionName}`: creates or updates a job definition.
- `JobDefinitions_Delete` — `DELETE .../jobDefinitions/{jobDefinitionName}`: deletes a job definition.
- `Jobs_ListByJobDefinition` — `GET .../jobDefinitions/{jobDefinitionName}/jobs`: lists jobs, optional `$filter`.
- `Jobs_Get` — `GET .../jobs/{jobId}`: gets one job, optional `$expand`.
- `Jobs_Cancel` — `POST .../jobs/{jobId}/cancel`: cancels a job.
- `Jobs_Resume` — `POST .../jobs/{jobId}/resume`: resumes a job.
- `JobDefinitions_Run` — `POST .../jobDefinitions/{jobDefinitionName}/run`: runs a job instance.
- `Jobs_ListByDataService` — `GET .../dataServices/{dataServiceName}/jobs`: lists jobs of a data service, optional `$filter`.
- `DataStoreTypes_ListByDataManager` — `GET .../dataStoreTypes`: lists supported data store types.
- `DataStoreTypes_Get` — `GET .../dataStoreTypes/{dataStoreTypeName}`: gets one data store type.
- `DataStores_ListByDataManager` — `GET .../dataStores`: lists data stores, optional `$filter`.
- `DataStores_Get` — `GET .../dataStores/{dataStoreName}`: gets one data store.
- `DataStores_CreateOrUpdate` — `PUT .../dataStores/{dataStoreName}`: creates or updates a data store.
- `DataStores_Delete` — `DELETE .../dataStores/{dataStoreName}`: deletes a data store.
- `JobDefinitions_ListByDataManager` — `GET .../dataManagers/{dataManagerName}/jobDefinitions`: lists job definitions, optional `$filter`.
- `Jobs_ListByDataManager` — `GET .../dataManagers/{dataManagerName}/jobs`: lists jobs, optional `$filter`.
- `PublicKeys_ListByDataManager` — `GET .../publicKeys`: lists the public keys (one key set).
- `PublicKeys_Get` — `GET .../publicKeys/{publicKeyName}`: gets one public key.

`...` stands for `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hybriddatamanager-hybriddata-2016-06-01-swagger/`.
