---
name: apisguru-apis-azure-com-web-appserviceplans-2016-09-01-swagger
description: Manage Azure App Service plans (server farms) from TypeScript or through MCP tools, using the zero-dependency Orchid package apisguru-apis-azure.com-web-appserviceplans-2016-09-01-swagger. Use when a task mentions App Service plans or operations such as AppServicePlans_List, AppServicePlans_Get, AppServicePlans_RestartWebApps.
---

# AppServicePlans API client

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task needs to read or change Azure App Service plans
(also called server farms) and their Virtual Network, Hybrid Connection,
metric or worker settings, and you want a typed client or ready-made MCP
tools instead of hand-written HTTP calls.

## Trigger phrases

Reach for it when a request sounds like one of these. The Operation column is
the real OpenAPI operation id, and the SDK method is in `src/client.ts`.

| A request such as | Operation | SDK method |
|---|---|---|
| "list the App Service plans in my subscription" | `AppServicePlans_List` | `list` |
| "show the plans in resource group rg-web" | `AppServicePlans_ListByResourceGroup` | `listByResourceGroup` |
| "get plan my-plan" | `AppServicePlans_Get` | `get` |
| "create or resize a plan" / "update a plan's SKU" | `AppServicePlans_CreateOrUpdate` | `createOrUpdate` |
| "change one setting on a plan" | `AppServicePlans_Update` | `update` |
| "delete plan my-plan" | `AppServicePlans_Delete` | `delete` |
| "what can this plan's SKU do?" | `AppServicePlans_ListCapabilities` | `listCapabilities` |
| "which SKUs can I pick for this plan?" | `AppServicePlans_GetServerFarmSkus` | `getServerFarmSkus` |
| "how much of the plan's quota is used?" | `AppServicePlans_ListUsages` | `listUsages` |
| "which metrics can I query for this plan?" | `AppServicePlans_ListMetricDefintions` | `listMetricDefinitions` |
| "show CPU metrics for this plan" | `AppServicePlans_ListMetrics` | `listMetrics` |
| "which apps run on this plan?" | `AppServicePlans_ListWebApps` | `listWebApps` |
| "restart every app in this plan" | `AppServicePlans_RestartWebApps` | `restartWebApps` |
| "reboot worker RD001" | `AppServicePlans_RebootWorker` | `rebootWorker` |
| "what Hybrid Connections is this plan using?" | `AppServicePlans_ListHybridConnections` | `listHybridConnections` |
| "get the Hybrid Connection send key" | `AppServicePlans_ListHybridConnectionKeys` | `listHybridConnectionKeys` |
| "which apps use this Hybrid Connection?" | `AppServicePlans_ListWebAppsByHybridConnection` | `listWebAppsByHybridConnection` |
| "how many Hybrid Connections can this plan have?" | `AppServicePlans_GetHybridConnectionPlanLimit` | `getHybridConnectionPlanLimit` |
| "list the Virtual Networks of this plan" | `AppServicePlans_ListVnets` | `listVnets` |
| "get the VNet gateway's VPN package" | `AppServicePlans_GetVnetGateway` | `getVnetGateway` |
| "set the gateway's VPN package URI" | `AppServicePlans_UpdateVnetGateway` | `updateVnetGateway` |
| "list the routes of this Virtual Network" | `AppServicePlans_ListRoutesForVnet` | `listRoutesForVnet` |
| "add or change a route" | `AppServicePlans_CreateOrUpdateVnetRoute` / `AppServicePlans_UpdateVnetRoute` | `createOrUpdateVnetRoute` / `updateVnetRoute` |
| "delete a route" | `AppServicePlans_DeleteVnetRoute` | `deleteVnetRoute` |

## How to use it

1. SDK: `src/client.ts` exports `OrchidClient` and `createClient`.
   `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`.
2. MCP: `src/mcp.ts` exports `MCP_TOOLS` and `MCP_SERVER`. There is one tool
   per operation, named with an `app_service_plans_` prefix (for example
   `app_service_plans_list`), each with a strict Zod input schema and a
   handler wired to the SDK.
3. Base URL: `https://management.azure.com`. The `api-version` query
   parameter defaults to `2016-09-01`.
4. Authentication: OAuth 2.0 implicit flow `azure_auth`, scope
   `user_impersonation`. Pass a bearer token as `accessToken`, or a refresh
   callback as `getAccessToken`.

## Operations (29)

- `AppServicePlans_List`: `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms`
- `AppServicePlans_ListByResourceGroup`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms`
- `AppServicePlans_Get`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}`
- `AppServicePlans_CreateOrUpdate`: `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}`
- `AppServicePlans_Update`: `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}`
- `AppServicePlans_Delete`: `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}`
- `AppServicePlans_ListCapabilities`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/capabilities`
- `AppServicePlans_GetHybridConnection`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`
- `AppServicePlans_DeleteHybridConnection`: `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`
- `AppServicePlans_ListHybridConnectionKeys`: `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}/listKeys`
- `AppServicePlans_ListWebAppsByHybridConnection`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}/sites`
- `AppServicePlans_GetHybridConnectionPlanLimit`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionPlanLimits/limit`
- `AppServicePlans_ListHybridConnections`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionRelays`
- `AppServicePlans_ListMetricDefintions`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/metricdefinitions`
- `AppServicePlans_ListMetrics`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/metrics`
- `AppServicePlans_RestartWebApps`: `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/restartSites`
- `AppServicePlans_ListWebApps`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/sites`
- `AppServicePlans_GetServerFarmSkus`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/skus`
- `AppServicePlans_ListUsages`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/usages`
- `AppServicePlans_ListVnets`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections`
- `AppServicePlans_GetVnetFromServerFarm`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}`
- `AppServicePlans_GetVnetGateway`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/gateways/{gatewayName}`
- `AppServicePlans_UpdateVnetGateway`: `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/gateways/{gatewayName}`
- `AppServicePlans_ListRoutesForVnet`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes`
- `AppServicePlans_GetRouteForVnet`: `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}`
- `AppServicePlans_CreateOrUpdateVnetRoute`: `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}`
- `AppServicePlans_UpdateVnetRoute`: `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}`
- `AppServicePlans_DeleteVnetRoute`: `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}`
- `AppServicePlans_RebootWorker`: `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/workers/{workerName}/reboot`

## Tips

- Pass the plan name as `name`, and the subscription id as `subscriptionId`.
- `listMetrics`, `listWebApps` and `listUsages` take OData options: `filter`
  is sent as `$filter`, and `listWebApps` also sends `skipToken` as
  `$skipToken` and `top` as `$top`.
- `createOrUpdate`, `update`, `updateVnetGateway`, `createOrUpdateVnetRoute`
  and `updateVnetRoute` need a `body`.
- Failures throw `ApiError` with `status` and `body`. `429`, `502`, `503` and
  `504` are retried.

## Verify

Run `bun test` inside
`packages/apisguru-apis-azure.com-web-appserviceplans-2016-09-01-swagger/`.
