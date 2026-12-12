---
name: apisguru-apis-azure-com-iotcentral-2017-07-01-privateprevi-bea44
description: Call the IotCentralClient API (version 2017-07-01-privatepreview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-iotcentral-2017-07-01-privatepreview-swagger. Use when a task mentions IotCentralClient or operations such as OperationsList, AppsListBySubscription, AppsCheckNameAvailability.
---

# IotCentralClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IotCentralClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-iotcentral-2017-07-01-privatepreview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-iotcentral-2017-07-01-privatepreview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `OperationsList` — `GET /providers/Microsoft.IoTCentral/operations`: Lists all of the available IoT Central application REST API operations.
- `AppsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/IoTApps`: Get all IoT Central Applications in a subscription.
- `AppsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability`: Check if an IoT Central application name is available.
- `AppsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps`: Get all the IoT Central Applications in a resource group.
- `AppsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}`: Get the metadata of an IoT Central application.
- `AppsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}`: Create or update the metadata of an IoT Central application.
- `AppsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}`: Delete an IoT Central application.
- `AppsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}`: Update the metadata of an IoT Central application.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-iotcentral-2017-07-01-privatepreview-swagger/`.
