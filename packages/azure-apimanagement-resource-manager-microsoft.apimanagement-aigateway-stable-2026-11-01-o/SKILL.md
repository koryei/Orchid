---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-5c40f
description: Call the AIGatewayClient API (version 2026-11-01, 61 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-aigateway-stable-2026-11-01-o. Use when a task mentions AIGatewayClient or operations such as OperationsList, AiGatewayResourcesListBySubscription, AiGatewayNameAvailabilityOperationsCheckNameAvailability.
---

# AIGatewayClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AIGatewayClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-aigateway-stable-2026-11-01-o/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-aigateway-stable-2026-11-01-o/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 61 shown)

- `OperationsList` — `GET /providers/Microsoft.ApiManagement/operations`: Lists all of the available REST API operations of the Microsoft.ApiManagement provider.
- `AiGatewayResourcesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/aigateways`: List AiGatewayResource resources by subscription ID
- `AiGatewayNameAvailabilityOperationsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/checkNameAvailability`: Checks whether an AI Gateway name is valid and available in a location.
- `AiGatewayResourcesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways`: List AiGatewayResource resources by resource group
- `AiGatewayResourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}`: Get a AiGatewayResource
- `AiGatewayResourcesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}`: Create a AiGatewayResource
- `AiGatewayResourcesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}`: Delete a AiGatewayResource
- `AiGatewayResourcesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}`: Update a AiGatewayResource
- `AiGatewayApiKeyResourcesListByAiGateway` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys`: List AiGatewayApiKeyResource resources by AiGatewayResource
- `AiGatewayApiKeyResourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys/{apiKeyName}`: Get a AiGatewayApiKeyResource
- `AiGatewayApiKeyResourcesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys/{apiKeyName}`: Create a AiGatewayApiKeyResource
- `AiGatewayApiKeyResourcesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys/{apiKeyName}`: Delete a AiGatewayApiKeyResource
- `AiGatewayApiKeyResourcesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys/{apiKeyName}`: Update a AiGatewayApiKeyResource
- `AiGatewayApiKeyResourcesCheckExistence` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys/{apiKeyName}`: Check for the existence of a AiGatewayApiKeyResource
- `AiGatewayApiKeyResourcesListSecrets` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys/{apiKeyName}/listSecrets`: Returns primary and secondary key values.
- `AiGatewayApiKeyResourcesRegeneratePrimaryKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys/{apiKeyName}/regeneratePrimaryKey`: Regenerates the primary API key value.
- `AiGatewayApiKeyResourcesRegenerateSecondaryKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/apiKeys/{apiKeyName}/regenerateSecondaryKey`: Regenerates the secondary API key value.
- `AiGatewayPrivateEndpointConnectionsListByAiGateway` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/privateEndpointConnections`: List AiGatewayResource PrivateEndpointConnections
- `AiGatewayPrivateEndpointConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/privateEndpointConnections/{privateEndpointConnectionName}`: Get a AiGatewayResource PrivateEndpointConnection
- `AiGatewayPrivateEndpointConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/privateEndpointConnections/{privateEndpointConnectionName}`: Approves or rejects a private endpoint connection.
- `AiGatewayPrivateEndpointConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/privateEndpointConnections/{privateEndpointConnectionName}`: Deletes a private endpoint connection.
- `AiGatewayPrivateLinkResourcesListByAiGateway` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/privateLinkResources`: List AiGatewayResource PrivateLinks
- `AiGatewayPrivateLinkResourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/privateLinkResources/{privateLinkResourceName}`: Get a AiGatewayResource PrivateLink
- `AiGatewayWorkspaceResourcesListByAiGateway` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/workspaces`: List AiGatewayWorkspaceResource resources by AiGatewayResource
- `AiGatewayWorkspaceResourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}/workspaces/{workspaceName}`: Get a AiGatewayWorkspaceResource

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-aigateway-stable-2026-11-01-o/`.
