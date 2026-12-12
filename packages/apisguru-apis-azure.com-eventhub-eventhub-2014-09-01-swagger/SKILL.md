---
name: apisguru-apis-azure-com-eventhub-eventhub-2014-09-01-swagger
description: Call the EventHubManagementClient API (version 2014-09-01, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-eventhub-eventhub-2014-09-01-swagger. Use when a task mentions EventHubManagementClient or operations such as OperationsList, NamespacesCheckNameAvailability, NamespacesCheckNameSpaceAvailability.
---

# EventHubManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EventHubManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-eventhub-eventhub-2014-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-eventhub-eventhub-2014-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 28 shown)

- `OperationsList` — `GET /providers/Microsoft.EventHub/operations`: Lists all of the available Event Hub REST API operations.
- `NamespacesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability`: Check the give Namespace name availability.
- `NamespacesCheckNameSpaceAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNamespaceAvailability`: Check the give Namespace name availability.
- `NamespacesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`: Lists all the available Namespaces within a subscription, irrespective of the resource groups.
- `NamespacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`: Lists the available Namespaces within a resource group.
- `NamespacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Gets the description of the specified namespace.
- `NamespacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Creates or updates a namespace.
- `NamespacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Deletes an existing namespace.
- `NamespacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Creates or updates a namespace.
- `NamespacesListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules`: Gets a list of authorization rules for a Namespace.
- `NamespacesListPostAuthorizationRules` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules`: Gets a list of authorization rules for a Namespace.
- `NamespacesGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Gets an AuthorizationRule for a Namespace by rule name.
- `NamespacesCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Creates or updates an AuthorizationRule for a Namespace.
- `NamespacesPostAuthorizationRule` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Gets an AuthorizationRule for a Namespace by rule name.
- `NamespacesDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Deletes an AuthorizationRule for a Namespace.
- `EventHubsListAll` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs`: Gets all the Event Hubs in a Namespace.
- `EventHubsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}`: Gets an Event Hubs description for the specified Event Hub.
- `EventHubsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}`: Creates or updates a new Event Hub as a nested resource within a Namespace.
- `EventHubsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}`: Deletes an Event Hub from the specified Namespace and resource group.
- `EventHubsListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules`: Gets the authorization rules for an Event Hub.
- `EventHubsGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`: Gets an AuthorizationRule for an Event Hub by rule name.
- `EventHubsCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`: Creates or updates an AuthorizationRule for the specified Event Hub.
- `EventHubsPostAuthorizationRule` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`: Gets an AuthorizationRule for an Event Hub by rule name.
- `EventHubsDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`: Deletes an Event Hub AuthorizationRule.
- `ConsumerGroupsListAll` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups`: Gets all the consumer groups in a Namespace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-eventhub-eventhub-2014-09-01-swagger/`.
