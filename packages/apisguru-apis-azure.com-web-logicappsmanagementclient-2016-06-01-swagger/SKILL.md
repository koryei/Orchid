---
name: apisguru-apis-azure-com-web-logicappsmanagementclient-2016-a3ef2
description: Call the LogicAppsManagementClient API (version 2016-06-01, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-logicappsmanagementclient-2016-06-01-swagger. Use when a task mentions LogicAppsManagementClient or operations such as ConnectionGatewaysList, CustomApisList, ConnectionGatewayInstallationsList.
---

# LogicAppsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LogicAppsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-logicappsmanagementclient-2016-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-logicappsmanagementclient-2016-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `ConnectionGatewaysList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/connectionGateways`: Lists all of the connection gateways
- `CustomApisList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/customApis`: List of custom APIs
- `ConnectionGatewayInstallationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/connectionGatewayInstallations`: Gets a list of installed gateways that the user is an admin of
- `ConnectionGatewayInstallationsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/connectionGatewayInstallations/{gatewayId}`: Gets an installed gateway that the user is an admin of
- `CustomApisExtractApiDefinitionFromWsdl` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/extractApiDefinitionFromWsdl`: Returns API definition from WSDL
- `CustomApisListWsdlInterfaces` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/listWsdlInterfaces`: Lists WSDL interfaces
- `ManagedApisList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis`: Lists managed APIs
- `ManagedApisGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis/{apiName}`: Gets managed API
- `ConnectionGatewaysListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways`: Lists all of the connection gateways
- `ConnectionGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}`: Gets a specific gateway
- `ConnectionGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}`: Replaces a specific gateway
- `ConnectionGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}`: Deletes a specific gateway
- `ConnectionGatewaysUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}`: Updates a specific gateway
- `ConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections`: Get all connections
- `ConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}`: Get a connection
- `ConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}`: Replace an existing connection
- `ConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}`: Delete an existing connection
- `ConnectionsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}`: Update an existing connection
- `ConnectionsConfirmConsentCode` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/confirmConsentCode`: Confirms the consent code for a connection
- `ConnectionsListConsentLinks` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConsentLinks`: Lists consent links for a connection
- `CustomApisListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis`: List of custom APIs
- `CustomApisGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}`: Get a custom API
- `CustomApisCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}`: Replaces an existing custom API
- `CustomApisDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}`: Delete a custom API
- `CustomApisUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}`: Update an existing custom API

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-logicappsmanagementclient-2016-06-01-swagger/`.
