---
name: apisguru-apis-azure-com-hanaonazure-2017-11-03-preview-swagger
description: Call the HanaManagementClient API (version 2017-11-03-preview, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hanaonazure-2017-11-03-preview-swagger. Use when a task mentions HanaManagementClient or operations such as OperationsList, HanaInstancesList, SapMonitorsList.
---

# HanaManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HanaManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hanaonazure-2017-11-03-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hanaonazure-2017-11-03-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `OperationsList` — `GET /providers/Microsoft.HanaOnAzure/operations`: Gets a list of SAP HANA management operations.
- `HanaInstancesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HanaOnAzure/hanaInstances`: Gets a list of SAP HANA instances in the specified subscription.
- `SapMonitorsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HanaOnAzure/sapMonitors`: Gets a list of SAP monitors in the specified subscription.
- `HanaInstancesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances`: Gets a list of SAP HANA instances in the specified subscription and the resource group.
- `HanaInstancesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}`: Gets properties of a SAP HANA instance.
- `HanaInstancesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}`: Creates a SAP HANA instance.
- `HanaInstancesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}`: Deletes a SAP HANA instance.
- `HanaInstancesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}`: Patches the Tags field of a SAP HANA instance.
- `HanaInstancesRestart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/restart`: The operation to restart a SAP HANA instance.
- `HanaInstancesShutdown` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/shutdown`: The operation to shutdown a SAP HANA instance.
- `HanaInstancesStart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/start`: The operation to start a SAP HANA instance.
- `SapMonitorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}`: Gets properties of a SAP monitor.
- `SapMonitorsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}`: Creates a SAP monitor.
- `SapMonitorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}`: Deletes a SAP monitor.
- `SapMonitorsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}`: Patches the Tags field of a SAP monitor.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hanaonazure-2017-11-03-preview-swagger/`.
