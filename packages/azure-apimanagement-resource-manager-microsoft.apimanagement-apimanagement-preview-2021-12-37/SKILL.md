---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-bcecb
description: Call the ApiManagementClient API (version 2021-12-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-37. Use when a task mentions ApiManagementClient or operations such as PolicyListByService, PolicyGet, PolicyCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-37/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-37/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `PolicyListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies`: Lists all the Global Policy definitions of the Api Management service.
- `PolicyGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}`: Get the Global policy definition of the Api Management service.
- `PolicyCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}`: Creates or updates the global policy configuration of the Api Management service.
- `PolicyDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}`: Deletes the global policy configuration of the Api Management Service.
- `PolicyGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}`: Gets the entity state (Etag) version of the Global policy definition in the Api Management service.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-37/`.
