---
name: apisguru-apis-azure-com-network-applicationgateway-2019-06-5c7e9
description: Call the NetworkManagementClient API (version 2019-06-01, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-applicationgateway-2019-06-01-swagger. Use when a task mentions NetworkManagementClient or operations such as ApplicationGatewaysListAvailableRequestHeaders, ApplicationGatewaysListAvailableResponseHeaders, ApplicationGatewaysListAvailableServerVariables.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-applicationgateway-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-applicationgateway-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `ApplicationGatewaysListAvailableRequestHeaders` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders`: Lists all available request headers.
- `ApplicationGatewaysListAvailableResponseHeaders` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders`: Lists all available response headers.
- `ApplicationGatewaysListAvailableServerVariables` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables`: Lists all available server variables.
- `ApplicationGatewaysListAvailableSslOptions` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`: Lists available Ssl options for configuring Ssl policy.
- `ApplicationGatewaysListAvailableSslPredefinedPolicies` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies`: Lists all SSL predefined policies for configuring Ssl policy.
- `ApplicationGatewaysGetSslPredefinedPolicy` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}`: Gets Ssl predefined policy with the specified policy name.
- `ApplicationGatewaysListAvailableWafRuleSets` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`: Lists all available web application firewall rule sets.
- `ApplicationGatewaysListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways`: Gets all the application gateways in a subscription.
- `ApplicationGatewaysList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`: Lists all application gateways in a resource group.
- `ApplicationGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`: Gets the specified application gateway.
- `ApplicationGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`: Creates or updates the specified application gateway.
- `ApplicationGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`: Deletes the specified application gateway.
- `ApplicationGatewaysUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`: Updates the specified application gateway tags.
- `ApplicationGatewaysBackendHealth` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth`: Gets the backend health of the specified application gateway in a resource group.
- `ApplicationGatewaysBackendHealthOnDemand` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand`: Gets the backend health for given combination of backend pool and http setting of the specified…
- `ApplicationGatewaysStart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start`: Starts the specified application gateway.
- `ApplicationGatewaysStop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop`: Stops the specified application gateway in a resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-applicationgateway-2019-06-01-swagger/`.
