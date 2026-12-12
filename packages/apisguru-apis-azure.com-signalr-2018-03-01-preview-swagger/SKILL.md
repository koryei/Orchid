---
name: apisguru-apis-azure-com-signalr-2018-03-01-preview-swagger
description: Call the SignalRManagementClient API (version 2018-03-01-preview, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-signalr-2018-03-01-preview-swagger. Use when a task mentions SignalRManagementClient or operations such as OperationsList, SignalRListBySubscription, SignalRCheckNameAvailability.
---

# SignalRManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SignalRManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-signalr-2018-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-signalr-2018-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `OperationsList` — `GET /providers/Microsoft.SignalRService/operations`: Lists all of the available REST API operations of the Microsoft.SignalRService provider.
- `SignalRListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR`: Handles requests to list all resources in a subscription.
- `SignalRCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability`: Checks that the SignalR name is valid and is not already in use.
- `UsagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages`: List usage quotas for Azure SignalR service by location.
- `SignalRListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR`: Handles requests to list all resources in a resource group.
- `SignalRGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}`: Get the SignalR service and its properties.
- `SignalRCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}`: Create a new SignalR service and update an exiting SignalR service.
- `SignalRDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}`: Operation to delete a SignalR service.
- `SignalRUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}`: Operation to update an exiting SignalR service.
- `SignalRListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/listKeys`: Get the access keys of the SignalR resource.
- `SignalRRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/regenerateKey`: Regenerate SignalR service access key.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-signalr-2018-03-01-preview-swagger/`.
