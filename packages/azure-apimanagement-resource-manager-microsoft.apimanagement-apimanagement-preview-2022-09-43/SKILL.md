---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-eda06
description: Call the ApiManagementClient API (version 2022-09-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-43. Use when a task mentions ApiManagementClient or operations such as GlobalSchemaListByService, GlobalSchemaGet, GlobalSchemaCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-43/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-43/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `GlobalSchemaListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas`: Lists a collection of schemas registered with service instance.
- `GlobalSchemaGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}`: Gets the details of the Schema specified by its identifier.
- `GlobalSchemaCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}`: Creates new or updates existing specified Schema of the API Management service instance.
- `GlobalSchemaDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}`: Deletes specific Schema.
- `GlobalSchemaGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}`: Gets the entity state (Etag) version of the Schema specified by its identifier.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-43/`.
