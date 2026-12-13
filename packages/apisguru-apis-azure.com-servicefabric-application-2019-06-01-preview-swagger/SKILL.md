---
name: apisguru-apis-azure-com-servicefabric-application-2019-06-2a63e
description: Call the ServiceFabricManagementClient API (version 2019-06-01-preview, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-application-2019-06-01-preview-swagger. Use when a task mentions ServiceFabricManagementClient or operations such as Operations_List, ApplicationTypes_List, Applications_List.
---

# ServiceFabricManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the ServiceFabricManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

A trigger phrase is a sentence a user might say that means "reach for this package". These are the phrases this package answers, each tied to a real operation:

- "List the operations the Service Fabric resource provider offers" - `Operations_List` (`operationsList` / `operations_list`).
- "Show the application types in my Service Fabric cluster" - `ApplicationTypes_List`.
- "Read one application type, or create, update or delete it" - `ApplicationTypes_Get`, `ApplicationTypes_Create`, `ApplicationTypes_Delete`.
- "Which versions of this application type exist?" - `ApplicationTypeVersions_List`, plus `ApplicationTypeVersions_Get`, `ApplicationTypeVersions_Create` and `ApplicationTypeVersions_Delete`.
- "List the applications deployed in the cluster" - `Applications_List`.
- "Get one application, or create, update or delete it" - `Applications_Get`, `Applications_Create`, `Applications_Update` (PATCH), `Applications_Delete`.
- "List the services of an application" - `Services_List`.
- "Get one service, or create, update or delete it" - `Services_Get`, `Services_Create`, `Services_Update` (PATCH), `Services_Delete`.

Do not use it for other Azure services or for other api-versions of Service Fabric: this package speaks only `2019-06-01-preview` against `https://management.azure.com`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-application-2019-06-01-preview-swagger/src/client.ts`. `OrchidClient` has one method per operation and `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-application-2019-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema, and `MCP_SERVER.callTool(name, input)` runs one.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 bearer token (`azure_auth`, scope `user_impersonation`). Pass it as `accessToken` to `new OrchidClient({ accessToken })`.
5. Every call needs `subscriptionId`, `resourceGroupName` and `clusterName`; deeper calls add `applicationTypeName`, `version`, `applicationName` or `serviceName`.

Minimal SDK call:

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-servicefabric-application-2019-06-01-preview-swagger";

const client = createClient({ accessToken });
const services = await client.servicesList({
  subscriptionId,
  resourceGroupName,
  clusterName,
  applicationName,
});
```

## Operations (19)

- `Operations_List` - `GET /providers/Microsoft.ServiceFabric/operations`: Lists all of the available Service Fabric resource provider API operations.
- `ApplicationTypes_List` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes`: Gets the list of application type name resources created in the specified Service Fabric cluster resource.
- `ApplicationTypes_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}`: Gets a Service Fabric application type name resource.
- `ApplicationTypes_Create` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}`: Creates or updates a Service Fabric application type name resource.
- `ApplicationTypes_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}`: Deletes a Service Fabric application type name resource.
- `ApplicationTypeVersions_List` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}/versions`: Gets the list of application type version resources created in the specified Service Fabric application type name resource.
- `ApplicationTypeVersions_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}/versions/{version}`: Gets a Service Fabric application type version resource.
- `ApplicationTypeVersions_Create` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}/versions/{version}`: Creates or updates a Service Fabric application type version resource.
- `ApplicationTypeVersions_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applicationTypes/{applicationTypeName}/versions/{version}`: Deletes a Service Fabric application type version resource.
- `Applications_List` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications`: Gets the list of application resources created in the specified Service Fabric cluster resource.
- `Applications_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}`: Gets a Service Fabric application resource.
- `Applications_Create` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}`: Creates or updates a Service Fabric application resource.
- `Applications_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}`: Deletes a Service Fabric application resource.
- `Applications_Update` - `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}`: Updates a Service Fabric application resource.
- `Services_List` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services`: Gets the list of service resources created in the specified Service Fabric application resource.
- `Services_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services/{serviceName}`: Gets a Service Fabric service resource.
- `Services_Create` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services/{serviceName}`: Creates or updates a Service Fabric service resource.
- `Services_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services/{serviceName}`: Deletes a Service Fabric service resource.
- `Services_Update` - `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}/applications/{applicationName}/services/{serviceName}`: Updates a Service Fabric service resource.

## Cautions

- Most write and delete operations are long running: the API answers `202 Accepted` and finishes later. The SDK returns the response body and does not poll for you.
- `serviceName` is the full service name in the form `{applicationName}~{serviceName}`.
- Non-2xx responses throw `ApiError` with `status` and `body`. Retries happen only for `429`, `502`, `503` and `504`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-application-2019-06-01-preview-swagger/`.
