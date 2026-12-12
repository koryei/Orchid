---
name: azure-apicenter-resource-manager-microsoft-apicenter-apice-466a9
description: Call the Azure API Center API (version 2023-07-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2023-07-01-preview. Use when a task mentions Azure API Center or operations such as OperationsList, ServicesListBySubscription, ServicesListByResourceGroup.
---

# Azure API Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure API Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2023-07-01-preview/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2023-07-01-preview/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.ApiCenter/operations`: List the operations for the provider
- `ServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services`: Lists services within an Azure subscription.
- `ServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services`: Lists services within a resource group
- `ServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}`: Get service
- `ServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}`: Create or update service
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}`: Delete service
- `ServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}`: Update service

## Verify

Run `bun test` inside `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2023-07-01-preview/`.
