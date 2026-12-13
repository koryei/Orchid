---
name: apisguru-apis-azure-com-databoxedge-2019-07-01-swagger
description: Call the DataBoxEdgeManagementClient API (version 2019-07-01, 49 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-databoxedge-2019-07-01-swagger. Use when a task mentions DataBoxEdgeManagementClient or operations such as OperationsList, DevicesListBySubscription, DevicesListByResourceGroup.
---

# DataBoxEdgeManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataBoxEdgeManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-databoxedge-2019-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-databoxedge-2019-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 49 shown)

- `OperationsList` — `GET /providers/Microsoft.DataBoxEdge/operations`: List all the supported operations.
- `DevicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`: Gets all the Data Box Edge/Data Box Gateway devices in a subscription.
- `DevicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`: Gets all the Data Box Edge/Data Box Gateway devices in a resource group.
- `DevicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}`: Gets the properties of the Data Box Edge/Data Box Gateway device.
- `DevicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}`: Creates or updates a Data Box Edge/Data Box Gateway resource.
- `DevicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}`: Deletes the Data Box Edge/Data Box Gateway device.
- `DevicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}`: Modifies a Data Box Edge/Data Box Gateway resource.
- `AlertsListByDataBoxEdgeDevice` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/alerts`: Gets all the alerts for a Data Box Edge/Data Box Gateway device.
- `AlertsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/alerts/{name}`: Gets an alert by name.
- `BandwidthSchedulesListByDataBoxEdgeDevice` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/bandwidthSchedules`: Gets all the bandwidth schedules for a Data Box Edge/Data Box Gateway device.
- `BandwidthSchedulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}`: Gets the properties of the specified bandwidth schedule.
- `BandwidthSchedulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}`: Creates or updates a bandwidth schedule.
- `BandwidthSchedulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}`: Deletes the specified bandwidth schedule.
- `DevicesDownloadUpdates` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/downloadUpdates`: Downloads the updates on a Data Box Edge/Data Box Gateway device.
- `DevicesGetExtendedInformation` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/getExtendedInformation`: Gets additional information for the specified Data Box Edge/Data Box Gateway device.
- `DevicesInstallUpdates` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/installUpdates`: Installs the updates on the Data Box Edge/Data Box Gateway device.
- `JobsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/jobs/{name}`: Gets the details of a specified job on a Data Box Edge/Data Box Gateway device.
- `DevicesGetNetworkSettings` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/networkSettings/default`: Gets the network settings of the specified Data Box Edge/Data Box Gateway device.
- `NodesListByDataBoxEdgeDevice` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/nodes`: Gets all the nodes currently configured under this Data Box Edge device
- `OperationsStatusGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/operationsStatus/{name}`: Gets the details of a specified job on a Data Box Edge/Data Box Gateway device.
- `OrdersListByDataBoxEdgeDevice` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/orders`: Lists all the orders related to a Data Box Edge/Data Box Gateway device.
- `OrdersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/orders/default`: Gets a specific order by name.
- `OrdersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/orders/default`: Creates or updates an order.
- `OrdersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/orders/default`: Deletes the order related to the device.
- `RolesListByDataBoxEdgeDevice` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/roles`: Lists all the roles configured in a Data Box Edge/Data Box Gateway device.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-databoxedge-2019-07-01-swagger/`.
