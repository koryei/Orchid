---
name: apisguru-apis-azure-com-windowsiot-windowsiotservices-2018-d3a5c
description: Call the DeviceServices API (version 2018-02-16-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-windowsiot-windowsiotservices-2018-02-16-preview-swagger. Use when a task mentions DeviceServices or operations such as OperationsList, ServicesCheckDeviceServiceNameAvailability, ServicesList.
---

# DeviceServices

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DeviceServices API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-windowsiot-windowsiotservices-2018-02-16-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-windowsiot-windowsiotservices-2018-02-16-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `OperationsList` — `GET /providers/Microsoft.WindowsIoT/operations`: Lists all of the available Windows IoT Services REST API operations.
- `ServicesCheckDeviceServiceNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability`: Check if a Windows IoT Device Service name is available.
- `ServicesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/deviceServices`: Get all the IoT hubs in a subscription.
- `ServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices`: Get all the IoT hubs in a resource group.
- `ServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}`: Get the non-security related metadata of a Windows IoT Device Service.
- `ServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}`: Create or update the metadata of a Windows IoT Device Service.
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}`: Delete a Windows IoT Device Service.
- `ServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}`: Updates the metadata of a Windows IoT Device Service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-windowsiot-windowsiotservices-2018-02-16-preview-swagger/`.
