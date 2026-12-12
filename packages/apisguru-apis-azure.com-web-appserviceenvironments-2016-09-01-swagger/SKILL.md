---
name: apisguru-apis-azure-com-web-appserviceenvironments-2016-09-3eb39
description: Call the AppServiceEnvironments API Client API (version 2016-09-01, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-appserviceenvironments-2016-09-01-swagger. Use when a task mentions AppServiceEnvironments API Client or operations such as AppServiceEnvironments_List, AppServiceEnvironments_ListByResourceGroup, AppServiceEnvironments_Get.
---

# AppServiceEnvironments API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AppServiceEnvironments API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when a request sounds like one of these. Each one maps to a real operation in this API.

- "List every App Service Environment in my subscription" → `AppServiceEnvironments_List` (`ase_list`, SDK `listEnvironments()`).
- "Which App Service Environments are in resource group `rg-name`?" → `AppServiceEnvironments_ListByResourceGroup` (`ase_list_by_resource_group`, `listEnvironmentsByResourceGroup(resourceGroupName)`).
- "Show me the details of one App Service Environment" → `AppServiceEnvironments_Get` (`ase_get`, `getEnvironment(params)`).
- "Create or resize an App Service Environment" / "change its DNS suffix" → `AppServiceEnvironments_CreateOrUpdate` (PUT) or `AppServiceEnvironments_Update` (PATCH) (`ase_create_or_update`, `ase_update`).
- "Delete an App Service Environment, even if it still has resources" → `AppServiceEnvironments_Delete` with `forceDelete` (`ase_delete`, `deleteEnvironment(params, { forceDelete: true })`).
- "How much worker capacity is used or left?" → `AppServiceEnvironments_ListCapacities` (`ase_list_capacities`, `listCapacities`).
- "What IP addresses does the environment use?" → `AppServiceEnvironments_ListVips` (`ase_list_vips`, `listVips`).
- "Why is the environment unhealthy? Show diagnostics" → `AppServiceEnvironments_ListDiagnostics` and `AppServiceEnvironments_GetDiagnosticsItem` (`ase_list_diagnostics`, `ase_get_diagnostics_item`).
- "CPU or memory metrics for the environment, a multi-role pool, a worker pool or one instance" → the `ListMetrics`, `ListMultiRoleMetrics`, `ListWebWorkerMetrics`, `ListMultiRolePoolInstanceMetrics` and `ListWorkerPoolInstanceMetrics` operations (`ase_list_metrics`, `ase_list_multi_role_metrics`, `ase_list_web_worker_metrics`, and so on). These accept `details` and an OData `$filter`.
- "Which SKUs can I scale to?" → `AppServiceEnvironments_ListMultiRolePoolSkus` or `AppServiceEnvironments_ListWorkerPoolSkus` (`ase_list_multi_role_pool_skus`, `ase_list_worker_pool_skus`).
- "Which apps, plans or worker pools live in this environment?" → `AppServiceEnvironments_ListWebApps`, `AppServiceEnvironments_ListAppServicePlans`, `AppServiceEnvironments_ListWorkerPools` (`ase_list_web_apps`, `ase_list_app_service_plans`, `ase_list_worker_pools`).
- "Is anything running on the environment right now?" → `AppServiceEnvironments_ListOperations` (`ase_list_operations`).
- "Reboot every machine in the environment", "suspend it", "resume it" → `AppServiceEnvironments_Reboot`, `AppServiceEnvironments_Suspend`, `AppServiceEnvironments_Resume` (`ase_reboot`, `ase_suspend`, `ase_resume`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-appserviceenvironments-2016-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-appserviceenvironments-2016-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` builds a server over your own client.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0. Send a bearer token as `accessToken`; the security scheme is `azure_auth` with the `user_impersonation` scope.
5. Subscription: pass `subscriptionId` once to the client, or per call in the operation parameters.

## Operations

The README of the package has the full table of all 39 operations. The first few:

- `AppServiceEnvironments_List` - `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments`: Get all App Service Environments for a subscription.
- `AppServiceEnvironments_ListByResourceGroup` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments`: Get all App Service Environments in a resource group.
- `AppServiceEnvironments_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`: Get the properties of an App Service Environment.
- `AppServiceEnvironments_CreateOrUpdate` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`: Create or update an App Service Environment.
- `AppServiceEnvironments_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`: Delete an App Service Environment.
- `AppServiceEnvironments_Update` - `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`: Create or update an App Service Environment.

## Things to watch out for

- `Delete`, `Reboot` and the environment writes are long-running operations (Azure answers `202`). Poll `AppServiceEnvironments_ListOperations` to follow them.
- Path parameters are validated before a request is sent: `..`, `/` and `\` are rejected.
- `429`, `502`, `503` and `504` are retried, honouring `Retry-After`. Client errors such as `404` throw an `ApiError` with `status` and `body`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-appserviceenvironments-2016-09-01-swagger/`.
