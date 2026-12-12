---
name: apisguru-apis-azure-com-web-appserviceplans-2019-08-01-swagger
description: Call the AppServicePlans API Client API (version 2019-08-01, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-appserviceplans-2019-08-01-swagger. Use when a task mentions AppServicePlans API Client or operations such as AppServicePlansList, AppServicePlansListByResourceGroup, AppServicePlansGet.
---

# AppServicePlans API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AppServicePlans API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-appserviceplans-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-appserviceplans-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 27 shown)

- `AppServicePlansList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms`: Get all App Service plans for a subscription.
- `AppServicePlansListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms`: Get all App Service plans in a resource group.
- `AppServicePlansGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}`: Get an App Service plan.
- `AppServicePlansCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}`: Creates or updates an App Service Plan.
- `AppServicePlansDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}`: Delete an App Service plan.
- `AppServicePlansUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}`: Creates or updates an App Service Plan.
- `AppServicePlansListCapabilities` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/capabilities`: List all capabilities of an App Service plan.
- `AppServicePlansGetHybridConnection` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`: Retrieve a Hybrid Connection in use in an App Service plan.
- `AppServicePlansDeleteHybridConnection` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`: Delete a Hybrid Connection in use in an App Service plan.
- `AppServicePlansListHybridConnectionKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}/listKeys`: Get the send key name and value of a Hybrid Connection.
- `AppServicePlansListWebAppsByHybridConnection` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}/sites`: Get all apps that use a Hybrid Connection in an App Service Plan.
- `AppServicePlansGetHybridConnectionPlanLimit` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionPlanLimits/limit`: Get the maximum number of Hybrid Connections allowed in an App Service plan.
- `AppServicePlansListHybridConnections` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionRelays`: Retrieve all Hybrid Connections in use in an App Service plan.
- `AppServicePlansRestartWebApps` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/restartSites`: Restart all apps in an App Service plan.
- `AppServicePlansListWebApps` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/sites`: Get all apps associated with an App Service plan.
- `AppServicePlansGetServerFarmSkus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/skus`: Gets all selectable SKUs for a given App Service Plan
- `AppServicePlansListUsages` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/usages`: Gets server farm usage information
- `AppServicePlansListVnets` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections`: Get all Virtual Networks associated with an App Service plan.
- `AppServicePlansGetVnetFromServerFarm` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}`: Get a Virtual Network associated with an App Service plan.
- `AppServicePlansGetVnetGateway` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/gateways/{gatewayName}`: Get a Virtual Network gateway.
- `AppServicePlansUpdateVnetGateway` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/gateways/{gatewayName}`: Update a Virtual Network gateway.
- `AppServicePlansListRoutesForVnet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes`: Get all routes that are associated with a Virtual Network in an App Service plan.
- `AppServicePlansGetRouteForVnet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}`: Get a Virtual Network route in an App Service plan.
- `AppServicePlansCreateOrUpdateVnetRoute` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}`: Create or update a Virtual Network route in an App Service plan.
- `AppServicePlansDeleteVnetRoute` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}`: Delete a Virtual Network route in an App Service plan.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-appserviceplans-2019-08-01-swagger/`.
