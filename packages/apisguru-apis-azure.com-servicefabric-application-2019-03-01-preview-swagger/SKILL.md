---
name: apisguru-apis-azure-com-servicefabric-application-2019-03-712ee
description: Call the ServiceFabricManagementClient API (version 2019-03-01-preview, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger. Use when a task mentions ServiceFabricManagementClient or operations such as OperationsList, ApplicationTypesList, ApplicationTypesGet.
---

# ServiceFabricManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServiceFabricManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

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
