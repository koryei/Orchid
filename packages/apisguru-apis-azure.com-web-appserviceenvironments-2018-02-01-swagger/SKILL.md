---
name: apisguru-apis-azure-com-web-appserviceenvironments-2018-02-3271b
description: Call the AppServiceEnvironments API Client API (version 2018-02-01, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-appserviceenvironments-2018-02-01-swagger. Use when a task mentions AppServiceEnvironments API Client or operations such as AppServiceEnvironmentsList, AppServiceEnvironmentsListByResourceGroup, AppServiceEnvironmentsGet.
---

# AppServiceEnvironments API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AppServiceEnvironments API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-appserviceenvironments-2018-02-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-appserviceenvironments-2018-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 42 shown)

- `AppServiceEnvironmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments`: Get all App Service Environments for a subscription.
- `AppServiceEnvironmentsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments`: Get all App Service Environments in a resource group.
- `AppServiceEnvironmentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`: Get the properties of an App Service Environment.
- `AppServiceEnvironmentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`: Create or update an App Service Environment.
- `AppServiceEnvironmentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`: Delete an App Service Environment.
- `AppServiceEnvironmentsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`: Create or update an App Service Environment.
- `AppServiceEnvironmentsListCapacities` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/capacities/compute`: Get the used, available, and total worker capacity an App Service Environment.
- `AppServiceEnvironmentsListVips` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/capacities/virtualip`: Get IP addresses assigned to an App Service Environment.
- `AppServiceEnvironmentsChangeVnet` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/changeVirtualNetwork`: Move an App Service Environment to a different VNET.
- `AppServiceEnvironmentsListDiagnostics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/diagnostics`: Get diagnostic information for an App Service Environment.
- `AppServiceEnvironmentsGetDiagnosticsItem` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/diagnostics/{diagnosticsName}`: Get a diagnostics item for an App Service Environment.
- `AppServiceEnvironmentsGetInboundNetworkDependenciesEndpoints` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/inboundNetworkDependenciesEndpoints`: Get the network endpoints of all inbound dependencies of an App Service Environment.
- `AppServiceEnvironmentsListMetricDefinitions` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/metricdefinitions`: Get global metric definitions of an App Service Environment.
- `AppServiceEnvironmentsListMetrics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/metrics`: Get global metrics of an App Service Environment.
- `AppServiceEnvironmentsListMultiRolePools` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools`: Get all multi-role pools.
- `AppServiceEnvironmentsGetMultiRolePool` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default`: Get properties of a multi-role pool.
- `AppServiceEnvironmentsCreateOrUpdateMultiRolePool` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default`: Create or update a multi-role pool.
- `AppServiceEnvironmentsUpdateMultiRolePool` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default`: Create or update a multi-role pool.
- `AppServiceEnvironmentsListMultiRolePoolInstanceMetricDefinitions` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/instances/{instance}/metricdefinitions`: Get metric definitions for a specific instance of a multi-role pool of an App Service Environment.
- `AppServiceEnvironmentsListMultiRolePoolInstanceMetrics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/instances/{instance}/metrics`: Get metrics for a specific instance of a multi-role pool of an App Service Environment.
- `AppServiceEnvironmentsListMultiRoleMetricDefinitions` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/metricdefinitions`: Get metric definitions for a multi-role pool of an App Service Environment.
- `AppServiceEnvironmentsListMultiRoleMetrics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/metrics`: Get metrics for a multi-role pool of an App Service Environment.
- `AppServiceEnvironmentsListMultiRolePoolSkus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/skus`: Get available SKUs for scaling a multi-role pool.
- `AppServiceEnvironmentsListMultiRoleUsages` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/usages`: Get usage metrics for a multi-role pool of an App Service Environment.
- `AppServiceEnvironmentsListOperations` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/operations`: List all currently running operations on the App Service Environment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-appserviceenvironments-2018-02-01-swagger/`.
