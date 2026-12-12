---
name: apisguru-apis-azure-com-frontdoor-2020-01-01-swagger
description: Call the FrontDoorManagementClient API (version 2020-01-01, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-frontdoor-2020-01-01-swagger. Use when a task mentions FrontDoorManagementClient or operations such as CheckFrontDoorNameAvailability, CheckFrontDoorNameAvailabilityWithSubscription, FrontDoorsList.
---

# FrontDoorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FrontDoorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-frontdoor-2020-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-frontdoor-2020-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `CheckFrontDoorNameAvailability` — `POST /providers/Microsoft.Network/checkFrontDoorNameAvailability`: Check the availability of a Front Door resource name.
- `CheckFrontDoorNameAvailabilityWithSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability`: Check the availability of a Front Door subdomain.
- `FrontDoorsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors`: Lists all of the Front Doors within an Azure subscription.
- `FrontDoorsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors`: Lists all of the Front Doors within a resource group under a subscription.
- `FrontDoorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}`: Gets a Front Door with the specified Front Door name under the specified subscription and resource…
- `FrontDoorsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}`: Creates a new Front Door with a Front Door name under the specified subscription and resource group.
- `FrontDoorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}`: Deletes an existing Front Door with the specified parameters.
- `FrontendEndpointsListByFrontDoor` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints`: Lists all of the frontend endpoints within a Front Door.
- `FrontendEndpointsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}`: Gets a Frontend endpoint with the specified name within the specified Front Door.
- `FrontendEndpointsDisableHttps` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/disableHttps`: Disables a frontendEndpoint for HTTPS traffic
- `FrontendEndpointsEnableHttps` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps`: Enables a frontendEndpoint for HTTPS traffic
- `EndpointsPurgeContent` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge`: Removes a content from Front Door.
- `RulesEnginesListByFrontDoor` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines`: Lists all of the Rules Engine Configurations within a Front Door.
- `RulesEnginesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}`: Gets a Rules Engine Configuration with the specified name within the specified Front Door.
- `RulesEnginesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}`: Creates a new Rules Engine Configuration with the specified name within the specified Front Door.
- `RulesEnginesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}`: Deletes an existing Rules Engine Configuration with the specified parameters.
- `FrontDoorsValidateCustomDomain` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain`: Validates the custom domain mapping to ensure it maps to the correct Front Door endpoint in DNS.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-frontdoor-2020-01-01-swagger/`.
