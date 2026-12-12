---
name: apisguru-apis-azure-com-eventhub-eventhub-2017-04-01-swagger
description: Call the EventHubManagementClient API (version 2017-04-01, 43 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger. Use when a task mentions EventHubManagementClient or operations such as OperationsList, NamespacesCheckNameAvailability, NamespacesList.
---

# EventHubManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EventHubManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 43 shown)

- `OperationsList` — `GET /providers/Microsoft.EventHub/operations`: Lists all of the available Event Hub REST API operations.
- `NamespacesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability`: Check the give Namespace name availability.
- `NamespacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`: Lists all the available Namespaces within a subscription, irrespective of the resource groups.
- `RegionsListBySku` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/sku/{sku}/regions`: Gets the available Regions for a given sku
- `NamespacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`: Lists the available Namespaces within a resource group.
- `NamespacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Gets the description of the specified namespace.
- `NamespacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Creates or updates a namespace.
- `NamespacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Deletes an existing namespace.
- `NamespacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Creates or updates a namespace.
- `NamespacesListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules`: Gets a list of authorization rules for a Namespace.
- `NamespacesGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Gets an AuthorizationRule for a Namespace by rule name.
- `NamespacesCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Creates or updates an AuthorizationRule for a Namespace.
- `NamespacesDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Deletes an AuthorizationRule for a Namespace.
- `NamespacesListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys`: Gets the primary and secondary connection strings for the Namespace.
- `NamespacesRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`: Regenerates the primary or secondary connection strings for the specified Namespace.
- `DisasterRecoveryConfigsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs`: Gets all Alias(Disaster Recovery configurations)
- `DisasterRecoveryConfigsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/CheckNameAvailability`: Check the give Namespace name availability.
- `DisasterRecoveryConfigsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}`: Retrieves Alias(Disaster Recovery configuration) for primary or secondary namespace
- `DisasterRecoveryConfigsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}`: Creates or updates a new Alias(Disaster Recovery configuration)
- `DisasterRecoveryConfigsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}`: Deletes an Alias(Disaster Recovery configuration)
- `DisasterRecoveryConfigsListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/AuthorizationRules`: Gets a list of authorization rules for a Namespace.
- `DisasterRecoveryConfigsGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}`: Gets an AuthorizationRule for a Namespace by rule name.
- `DisasterRecoveryConfigsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}/listKeys`: Gets the primary and secondary connection strings for the Namespace.
- `DisasterRecoveryConfigsBreakPairing` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/breakPairing`: This operation disables the Disaster Recovery and stops replicating changes from primary to…
- `DisasterRecoveryConfigsFailOver` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/disasterRecoveryConfigs/{alias}/failover`: Invokes GEO DR failover and reconfigure the alias to point to the secondary namespace

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/`.
