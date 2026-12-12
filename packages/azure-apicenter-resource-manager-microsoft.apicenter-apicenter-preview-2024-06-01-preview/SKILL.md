---
name: azure-apicenter-resource-manager-microsoft-apicenter-apice-17aa9
description: Call the Azure API Center API (version 2024-06-01-preview, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-06-01-preview. Use when a task mentions Azure API Center or operations such as OperationsList, DeletedServicesListBySubscription, ServicesListBySubscription.
---

# Azure API Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure API Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-06-01-preview/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-06-01-preview/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 54 shown)

- `OperationsList` — `GET /providers/Microsoft.ApiCenter/operations`: List the operations for the provider
- `DeletedServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/deletedServices`: Lists services within an Azure subscription.
- `ServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services`: Lists services within an Azure subscription.
- `DeletedServicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices`: Lists soft-deleted services.
- `DeletedServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices/{deletedServiceName}`: Returns details of the soft-deleted service.
- `DeletedServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices/{deletedServiceName}`: Permanently deletes specified service.
- `ServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services`: Returns a collection of services within the resource group.
- `ServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}`: Returns details of the service.
- `ServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}`: Creates new or updates existing API.
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}`: Deletes specified service.
- `ServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}`: Updates existing service.
- `ServicesExportMetadataSchema` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/exportMetadataSchema`: Exports the effective metadata schema.
- `MetadataSchemasList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas`: Returns a collection of metadata schemas.
- `MetadataSchemasGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}`: Returns details of the metadata schema.
- `MetadataSchemasCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}`: Creates new or updates existing metadata schema.
- `MetadataSchemasDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}`: Deletes specified metadata schema.
- `MetadataSchemasHead` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}`: Checks if specified metadata schema exists.
- `WorkspacesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces`: Returns a collection of workspaces.
- `WorkspacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}`: Returns details of the workspace.
- `WorkspacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}`: Creates new or updates existing workspace.
- `WorkspacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}`: Deletes specified workspace.
- `WorkspacesHead` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}`: Checks if specified workspace exists.
- `ApiSourcesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources`: Returns a collection of API sources.
- `ApiSourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}`: Returns details of the API source.
- `ApiSourcesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}`: Creates new or updates existing API source.

## Verify

Run `bun test` inside `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-06-01-preview/`.
