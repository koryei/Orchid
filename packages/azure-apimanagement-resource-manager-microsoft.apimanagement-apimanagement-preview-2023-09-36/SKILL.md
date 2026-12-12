---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-aa5c7
description: Call the ApiManagementClient API (version 2023-09-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-36. Use when a task mentions ApiManagementClient or operations such as PolicyRestrictionListByService, PolicyRestrictionGet, PolicyRestrictionCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-36/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-36/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `PolicyRestrictionListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions`: Gets all policy restrictions of API Management services.
- `PolicyRestrictionGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}`: Get the policy restriction of the Api Management service.
- `PolicyRestrictionCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}`: Creates or updates the policy restriction configuration of the Api Management service.
- `PolicyRestrictionDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}`: Deletes the policy restriction configuration of the Api Management Service.
- `PolicyRestrictionUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}`: Updates the policy restriction configuration of the Api Management service.
- `PolicyRestrictionGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}`: Gets the entity state (Etag) version of the policy restriction in the Api Management service.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-36/`.
