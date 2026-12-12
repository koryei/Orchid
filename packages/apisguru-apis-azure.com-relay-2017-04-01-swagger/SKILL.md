---
name: apisguru-apis-azure-com-relay-2017-04-01-swagger
description: Call the Relay API (version 2017-04-01, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-relay-2017-04-01-swagger. Use when a task mentions Relay or operations such as OperationsList, NamespacesCheckNameAvailability, NamespacesList.
---

# Relay

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Relay API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-relay-2017-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-relay-2017-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 34 shown)

- `OperationsList` — `GET /providers/Microsoft.Relay/operations`: Lists all available Relay REST API operations.
- `NamespacesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Relay/checkNameAvailability`: Check the specified namespace name availability.
- `NamespacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Relay/namespaces`: Lists all the available namespaces within the subscription regardless of the resourceGroups.
- `NamespacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces`: Lists all the available namespaces within the ResourceGroup.
- `NamespacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}`: Returns the description for the specified namespace.
- `NamespacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}`: Create Azure Relay namespace.
- `NamespacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}`: Deletes an existing namespace.
- `NamespacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}`: Creates or updates a namespace.
- `NamespacesListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules`: Authorization rules for a namespace.
- `NamespacesGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}`: Authorization rule for a namespace by name.
- `NamespacesCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}`: Creates or updates an authorization rule for a namespace.
- `NamespacesDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}`: Deletes a namespace authorization rule.
- `NamespacesListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}/listKeys`: Primary and secondary connection strings to the namespace.
- `NamespacesRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/authorizationRules/{authorizationRuleName}/regenerateKeys`: Regenerates the primary or secondary connection strings to the namespace.
- `HybridConnectionsListByNamespace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections`: Lists the hybrid connection within the namespace.
- `HybridConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}`: Returns the description for the specified hybrid connection.
- `HybridConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}`: Creates or updates a service hybrid connection.
- `HybridConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}`: Deletes a hybrid connection.
- `HybridConnectionsListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules`: Authorization rules for a hybrid connection.
- `HybridConnectionsGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}`: Hybrid connection authorization rule for a hybrid connection by name.
- `HybridConnectionsCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}`: Creates or updates an authorization rule for a hybrid connection.
- `HybridConnectionsDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}`: Deletes a hybrid connection authorization rule.
- `HybridConnectionsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}/listKeys`: Primary and secondary connection strings to the hybrid connection.
- `HybridConnectionsRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/hybridConnections/{hybridConnectionName}/authorizationRules/{authorizationRuleName}/regenerateKeys`: Regenerates the primary or secondary connection strings to the hybrid connection.
- `WCFRelaysListByNamespace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays`: Lists the WCF relays within the namespace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-relay-2017-04-01-swagger/`.
