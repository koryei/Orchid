---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-5c1ca
description: Call the ApiManagementClient API (version 2022-09-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-4. Use when a task mentions ApiManagementClient or operations such as DeletedServicesListBySubscription, DeletedServicesGetByName, DeletedServicesPurge.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-4/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-4/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `DeletedServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices`: Lists all soft-deleted services available for undelete for the given subscription.
- `DeletedServicesGetByName` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}`: Get soft-deleted Api Management Service by name.
- `DeletedServicesPurge` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}`: Purges Api Management Service (deletes it with no option to undelete).

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-4/`.
