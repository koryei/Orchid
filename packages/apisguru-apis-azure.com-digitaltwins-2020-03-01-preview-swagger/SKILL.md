---
name: apisguru-apis-azure-com-digitaltwins-2020-03-01-preview-swagger
description: Call the AzureDigitalTwinsManagementClient API (version 2020-03-01-preview, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-digitaltwins-2020-03-01-preview-swagger. Use when a task mentions AzureDigitalTwinsManagementClient or operations such as OperationsList, DigitalTwinsList, DigitalTwinsCheckNameAvailability.
---

# AzureDigitalTwinsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AzureDigitalTwinsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-digitaltwins-2020-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-digitaltwins-2020-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `OperationsList` — `GET /providers/Microsoft.DigitalTwins/operations`: Lists all of the available DigitalTwins service REST API operations.
- `DigitalTwinsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DigitalTwins/digitalTwinsInstances`: Get all the DigitalTwinsInstances in a subscription.
- `DigitalTwinsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DigitalTwins/locations/{location}/checkNameAvailability`: Check if a DigitalTwinsInstance name is available.
- `DigitalTwinsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances`: Get all the DigitalTwinsInstances in a resource group.
- `DigitalTwinsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}`: Get DigitalTwinsInstances resource.
- `DigitalTwinsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}`: Create or update the metadata of a DigitalTwinsInstance.
- `DigitalTwinsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}`: Delete a DigitalTwinsInstance.
- `DigitalTwinsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}`: Update metadata of DigitalTwinsInstance.
- `DigitalTwinsEndpointList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/endpoints`: Get DigitalTwinsInstance Endpoints.
- `DigitalTwinsEndpointGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/endpoints/{endpointName}`: Get DigitalTwinsInstances Endpoint.
- `DigitalTwinsEndpointCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/endpoints/{endpointName}`: Create or update DigitalTwinsInstance endpoint.
- `DigitalTwinsEndpointDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/endpoints/{endpointName}`: Delete a DigitalTwinsInstance endpoint.
- `DigitalTwinsIoTHubsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/integrationResources`: Get DigitalTwinsInstance IoTHubs.
- `IoTHubGet` — `GET /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}`: Gets properties of an IoTHub Integration.
- `IoTHubCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}`: Creates or Updates an IoTHub Integration with DigitalTwinsInstances.
- `IoTHubDelete` — `DELETE /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}`: Deletes a DigitalTwinsInstance link with IoTHub.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-digitaltwins-2020-03-01-preview-swagger/`.
