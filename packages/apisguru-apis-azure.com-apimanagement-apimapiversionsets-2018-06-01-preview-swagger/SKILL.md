---
name: apisguru-apis-azure-com-apimanagement-apimapiversionsets-2-6081d
description: Call the ApiManagementClient API (version 2018-06-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimapiversionsets-2018-06-01-preview-swagger. Use when a task mentions ApiManagementClient or operations such as ApiVersionSetListByService, ApiVersionSetGet, ApiVersionSetCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimapiversionsets-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimapiversionsets-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ApiVersionSetListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets`: Lists a collection of API Version Sets in the specified service instance.
- `ApiVersionSetGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}`: Gets the details of the Api Version Set specified by its identifier.
- `ApiVersionSetCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}`: Creates or Updates a Api Version Set.
- `ApiVersionSetDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}`: Deletes specific Api Version Set.
- `ApiVersionSetUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}`: Updates the details of the Api VersionSet specified by its identifier.
- `ApiVersionSetGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}`: Gets the entity state (Etag) version of the Api Version Set specified by its identifier.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimapiversionsets-2018-06-01-preview-swagger/`.
