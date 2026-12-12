---
name: apisguru-apis-azure-com-servicebus-2015-08-01-swagger
description: Call the ServiceBusManagementClient API (version 2015-08-01, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicebus-2015-08-01-swagger. Use when a task mentions ServiceBusManagementClient or operations such as OperationsList, NamespacesCheckNameAvailability, NamespacesListBySubscription.
---

# ServiceBusManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServiceBusManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicebus-2015-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicebus-2015-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 40 shown)

- `OperationsList` — `GET /providers/Microsoft.ServiceBus/operations`: Lists all of the available ServiceBus REST API operations.
- `NamespacesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameAvailability`: Check the give namespace name availability.
- `NamespacesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces`: Gets all the available namespaces within the subscription, irrespective of the resource groups.
- `NamespacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces`: Gets the available namespaces within a resource group.
- `NamespacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}`: Gets a description for the specified namespace.
- `NamespacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}`: Creates or updates a service namespace.
- `NamespacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}`: Deletes an existing namespace.
- `NamespacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}`: Updates a service namespace.
- `NamespacesListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules`: Gets the authorization rules for a namespace.
- `NamespacesGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Gets an authorization rule for a namespace by rule name.
- `NamespacesCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Creates or updates an authorization rule for a namespace.
- `NamespacesDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Deletes a namespace authorization rule.
- `NamespacesListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys`: Gets the primary and secondary connection strings for the namespace.
- `NamespacesRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`: Regenerates the primary or secondary connection strings for the namespace.
- `QueuesListAll` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues`: Gets the queues within a namespace.
- `QueuesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}`: Returns a description for the specified queue.
- `QueuesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}`: Creates or updates a Service Bus queue.
- `QueuesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}`: Deletes a queue from the specified namespace in a resource group.
- `QueuesListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules`: Gets all authorization rules for a queue.
- `QueuesGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}`: Gets an authorization rule for a queue by rule name.
- `QueuesCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}`: Creates an authorization rule for a queue.
- `QueuesPostAuthorizationRule` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}`: Gets an authorization rule for a queue by rule name.
- `QueuesDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}`: Deletes a queue authorization rule.
- `QueuesListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}/ListKeys`: Primary and secondary connection strings to the queue.
- `QueuesRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}/regenerateKeys`: Regenerates the primary or secondary connection strings to the queue.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicebus-2015-08-01-swagger/`.
