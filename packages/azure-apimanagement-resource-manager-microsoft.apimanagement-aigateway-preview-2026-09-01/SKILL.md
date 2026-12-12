---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-bdc37
description: Call the AIGatewayClient API (version 2026-09-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-aigateway-preview-2026-09-01. Use when a task mentions AIGatewayClient or operations such as OperationsList, AiGatewayResourcesListBySubscription, AiGatewayResourcesListByResourceGroup.
---

# AIGatewayClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AIGatewayClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-aigateway-preview-2026-09-01/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-aigateway-preview-2026-09-01/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.ApiManagement/operations`: Lists all of the available REST API operations of the Microsoft.ApiManagement provider.
- `AiGatewayResourcesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/aigateways`: List AiGatewayResource resources by subscription ID
- `AiGatewayResourcesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways`: List AiGatewayResource resources by resource group
- `AiGatewayResourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}`: Get a AiGatewayResource
- `AiGatewayResourcesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}`: Create a AiGatewayResource
- `AiGatewayResourcesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}`: Delete a AiGatewayResource
- `AiGatewayResourcesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}`: Update a AiGatewayResource

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-aigateway-preview-2026-09-01/`.
