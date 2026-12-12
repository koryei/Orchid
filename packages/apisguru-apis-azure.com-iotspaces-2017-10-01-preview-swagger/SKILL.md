---
name: apisguru-apis-azure-com-iotspaces-2017-10-01-preview-swagger
description: Call the IoTSpacesClient API (version 2017-10-01-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-iotspaces-2017-10-01-preview-swagger. Use when a task mentions IoTSpacesClient or operations such as OperationsList, IoTSpacesList, IoTSpacesCheckNameAvailability.
---

# IoTSpacesClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IoTSpacesClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-iotspaces-2017-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-iotspaces-2017-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `OperationsList` — `GET /providers/Microsoft.IoTSpaces/operations`: Lists all of the available IoTSpaces service REST API operations.
- `IoTSpacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.IoTSpaces/Graph`: Get all the IoTSpaces instances in a subscription.
- `IoTSpacesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTSpaces/checkNameAvailability`: Check if an IoTSpaces instance name is available.
- `IoTSpacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph`: Get all the IoTSpaces instances in a resource group.
- `IoTSpacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}`: Get the metadata of a IoTSpaces instance.
- `IoTSpacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}`: Create or update the metadata of an IoTSpaces instance.
- `IoTSpacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}`: Delete an IoTSpaces instance.
- `IoTSpacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}`: Update the metadata of a IoTSpaces instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-iotspaces-2017-10-01-preview-swagger/`.
