---
name: apisguru-apis-azure-com-customer-insights-2017-04-26-swagger
description: Call the CustomerInsightsManagementClient API (version 2017-04-26, 66 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-customer-insights-2017-04-26-swagger. Use when a task mentions CustomerInsightsManagementClient or operations such as OperationsList, HubsList, HubsListByResourceGroup.
---

# CustomerInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CustomerInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-customer-insights-2017-04-26-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-customer-insights-2017-04-26-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 66 shown)

- `OperationsList` — `GET /providers/Microsoft.CustomerInsights/operations`: Lists all of the available Customer Insights REST API operations.
- `HubsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerInsights/hubs`: Gets all hubs in the specified subscription.
- `HubsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs`: Gets all the hubs in a resource group.
- `HubsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}`: Gets information about the specified hub.
- `HubsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}`: Creates a hub, or updates an existing hub.
- `HubsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}`: Deletes the specified hub.
- `HubsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}`: Updates a Hub.
- `AuthorizationPoliciesListByHub` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies`: Gets all the authorization policies in a specified hub.
- `AuthorizationPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}`: Gets an authorization policy in the hub.
- `AuthorizationPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}`: Creates an authorization policy or updates an existing authorization policy.
- `AuthorizationPoliciesRegeneratePrimaryKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}/regeneratePrimaryKey`: Regenerates the primary policy key of the specified authorization policy.
- `AuthorizationPoliciesRegenerateSecondaryKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}/regenerateSecondaryKey`: Regenerates the secondary policy key of the specified authorization policy.
- `ConnectorsListByHub` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors`: Gets all the connectors in the specified hub.
- `ConnectorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}`: Gets a connector in the hub.
- `ConnectorsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}`: Creates a connector or updates an existing connector in the hub.
- `ConnectorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}`: Deletes a connector in the hub.
- `ConnectorMappingsListByConnector` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}/mappings`: Gets all the connector mappings in the specified connector.
- `ConnectorMappingsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}/mappings/{mappingName}`: Gets a connector mapping in the connector.
- `ConnectorMappingsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}/mappings/{mappingName}`: Creates a connector mapping or updates an existing connector mapping in the connector.
- `ConnectorMappingsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}/mappings/{mappingName}`: Deletes a connector mapping in the connector.
- `ImagesGetUploadUrlForData` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/images/getDataImageUploadUrl`: Gets data image upload URL.
- `ImagesGetUploadUrlForEntityType` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/images/getEntityTypeImageUploadUrl`: Gets entity type (profile or interaction) image upload URL.
- `InteractionsListByHub` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/interactions`: Gets all interactions in the hub.
- `InteractionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/interactions/{interactionName}`: Gets information about the specified interaction.
- `InteractionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/interactions/{interactionName}`: Creates an interaction or updates an existing interaction within a hub.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-customer-insights-2017-04-26-swagger/`.
