---
name: apisguru-apis-azure-com-apimanagement-apimdeployment-2016-feeca
description: Call the ApiManagementClient API (version 2016-10-10, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimdeployment-2016-10-10-swagger. Use when a task mentions ApiManagementClient or operations such as ApiManagementOperationsList, ApiManagementServicesCheckNameAvailability, ApiManagementServicesList.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimdeployment-2016-10-10-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimdeployment-2016-10-10-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `ApiManagementOperationsList` — `GET /providers/Microsoft.ApiManagement/operations`: Lists all of the available REST API operations of the Microsoft.ApiManagement provider.
- `ApiManagementServicesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability`: Checks availability and correctness of a name for an API Management service.
- `ApiManagementServicesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service/`: Lists all API Management services within an Azure subscription.
- `ApiManagementServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/`: List all API Management services within a resource group.
- `ApiManagementServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`: Gets an API Management service resource description.
- `ApiManagementServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`: Creates or updates an API Management service.
- `ApiManagementServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`: Deletes an existing API Management service.
- `ApiManagementServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`: Updates an existing API Management service.
- `ApiManagementServicesApplyNetworkConfigurationUpdates` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates`: Updates the Microsoft.ApiManagement resource running in the Virtual network to pick the updated…
- `ApiManagementServicesBackup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup`: Creates a backup of the API Management service to the given Azure Storage Account.
- `ApiManagementServicesGetSsoToken` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken`: Gets the Single-Sign-On token for the API Management Service which is valid for 5 Minutes.
- `ApiManagementServicesManageDeployments` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/managedeployments`: Manages deployments of an API Management service.
- `ApiManagementServicesRestore` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore`: Restores a backup of an API Management service created using the ApiManagementServicesBackup…
- `ApiManagementServicesUpdateHostname` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/updatehostname`: Creates, updates, or deletes the custom hostnames for an API Management service.
- `ApiManagementServicesUploadCertificate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/uploadcertificate`: Upload Custom Domain SSL certificate for an API Management service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimdeployment-2016-10-10-swagger/`.
