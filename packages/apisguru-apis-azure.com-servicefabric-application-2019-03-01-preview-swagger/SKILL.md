---
name: apisguru-apis-azure-com-servicefabric-application-2019-03-712ee
description: Call the ServiceFabricManagementClient API (version 2019-03-01-preview, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger. Use when a task mentions ServiceFabricManagementClient or operations such as OperationsList, ApplicationTypesList, ApplicationTypesGet.
---

# ServiceFabricManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about managing Service Fabric applications, services or application types through the Azure Resource Manager API. Typical requests, and the operation each one maps to:

- "List the applications in cluster `my-cluster`." → `listApplications` (`Applications_List`, MCP tool `applications_list`).
- "What services does application `my-app` have?" → `listServices` (`Services_List`, `services_list`).
- "Create or update a Service Fabric application." → `createApplication` (`Applications_Create`, `applications_create`).
- "Change the node capacity or upgrade policy of an existing application." → `updateApplication` (`Applications_Update`, `applications_update`).
- "Delete an application, or one of its services." → `deleteApplication` (`Applications_Delete`) or `deleteService` (`Services_Delete`).
- "Register an application type, or a new version of it." → `createApplicationType` (`ApplicationTypes_Create`) or `createApplicationTypeVersion` (`ApplicationTypeVersions_Create`).
- "Which versions of application type `myAppType` are registered?" → `listApplicationTypeVersions` (`ApplicationTypeVersions_List`).
- "Which operations does the Service Fabric resource provider offer?" → `listOperations` (`Operations_List`, `operations_list`).

Do not use it for APIs outside `management.azure.com`, for Service Fabric cluster creation (a different resource provider), or when you cannot obtain an Azure Active Directory token.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and every handler calls the SDK.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`, Azure Active Directory). Pass the bearer token as `accessToken` in the client options.

Paths share one prefix, `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`. Pass the subscription id once to the client and the resource group and cluster name with each call.

## Operations (19)

- `OperationsList` — `GET /providers/Microsoft.ServiceFabric/operations`: Lists all of the available Service Fabric resource provider API operations.
- `ApplicationTypesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes`: Gets the list of application type name resources created in the specified Service Fabric cluster…
- `ApplicationTypesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}`: Gets a Service Fabric application type name resource.
- `ApplicationTypesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}`: Creates or updates a Service Fabric application type name resource.
- `ApplicationTypesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}`: Deletes a Service Fabric application type name resource.
- `ApplicationTypeVersionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}/versions`: Gets the list of application type version resources created in the specified Service Fabric…
- `ApplicationTypeVersionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}/versions/{version}`: Gets a Service Fabric application type version resource.
- `ApplicationTypeVersionsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}/versions/{version}`: Creates or updates a Service Fabric application type version resource.
- `ApplicationTypeVersionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}/versions/{version}`: Deletes a Service Fabric application type version resource.
- `ApplicationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications`: Gets the list of application resources created in the specified Service Fabric cluster resource.
- `ApplicationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}`: Gets a Service Fabric application resource.
- `ApplicationsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}`: Creates or updates a Service Fabric application resource.
- `ApplicationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}`: Deletes a Service Fabric application resource.
- `ApplicationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}`: Updates a Service Fabric application resource.
- `ServicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services`: Gets the list of service resources created in the specified Service Fabric application resource.
- `ServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services/{serviceName}`: Gets a Service Fabric service resource.
- `ServicesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services/{serviceName}`: Creates or updates a Service Fabric service resource.
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services/{serviceName}`: Deletes a Service Fabric service resource.
- `ServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services/{serviceName}`: Updates a Service Fabric service resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger/`.
