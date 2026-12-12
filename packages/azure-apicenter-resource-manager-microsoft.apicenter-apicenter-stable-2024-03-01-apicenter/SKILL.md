---
name: azure-apicenter-resource-manager-microsoft-apicenter-apice-d459f
description: Call the Azure API Center API (version 2024-03-01, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apicenter-resource-manager-microsoft.apicenter-apicenter-stable-2024-03-01-apicenter. Use when a task mentions Azure API Center or operations such as OperationsList, ServicesListBySubscription, ServicesListByResourceGroup.
---

# Azure API Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure API Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-stable-2024-03-01-apicenter/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-stable-2024-03-01-apicenter/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 45 shown)

- `OperationsList` — `GET /providers/Microsoft.ApiCenter/operations`: List the operations for the provider
- `ServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services`: Lists services within an Azure subscription.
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
- `ApisList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis`: Returns a collection of APIs.
- `ApisGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}`: Returns details of the API.
- `ApisCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}`: Creates new or updates existing API.
- `ApisDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}`: Deletes specified API.
- `ApisHead` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}`: Checks if specified API exists.
- `DeploymentsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments`: Returns a collection of API deployments.
- `DeploymentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}`: Returns details of the API deployment.

## Verify

Run `bun test` inside `packages/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-stable-2024-03-01-apicenter/`.
