---
name: apisguru-apis-azure-com-servicebus-servicebus-preview-2018-9c0fe
description: Call the ServiceBusManagementClient API (version 2018-01-01-preview, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicebus-servicebus-preview-2018-01-01-preview-swagger. Use when a task mentions ServiceBusManagementClient or operations such as OperationsList, NamespacesList, NamespacesListByResourceGroup.
---

# ServiceBusManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServiceBusManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicebus-servicebus-preview-2018-01-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicebus-servicebus-preview-2018-01-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `OperationsList` — `GET /providers/Microsoft.ServiceBus/operations`: Lists all of the available ServiceBus REST API operations.
- `NamespacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces`: Gets all the available namespaces within the subscription, irrespective of the resource groups.
- `NamespacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces`: Gets the available namespaces within a resource group.
- `NamespacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}`: Gets a description for the specified namespace.
- `NamespacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}`: Creates or updates a service namespace.
- `NamespacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}`: Deletes an existing namespace.
- `NamespacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}`: Updates a service namespace.
- `NamespacesListIpFilterRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/ipfilterrules`: Gets a list of IP Filter rules for a Namespace.
- `NamespacesGetIpFilterRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}`: Gets an IpFilterRule for a Namespace by rule name.
- `NamespacesCreateOrUpdateIpFilterRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}`: Creates or updates an IpFilterRule for a Namespace.
- `NamespacesDeleteIpFilterRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}`: Deletes an IpFilterRule for a Namespace.
- `NamespacesGetNetworkRuleSet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/networkrulesets/default`: Gets NetworkRuleSet for a Namespace.
- `NamespacesCreateOrUpdateNetworkRuleSet` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/networkrulesets/default`: Gets NetworkRuleSet for a Namespace.
- `NamespacesListVirtualNetworkRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/virtualnetworkrules`: Gets a list of VirtualNetwork rules for a Namespace.
- `NamespacesGetVirtualNetworkRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}`: Gets an VirtualNetworkRule for a Namespace by rule name.
- `NamespacesCreateOrUpdateVirtualNetworkRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}`: Creates or updates an VirtualNetworkRule for a Namespace.
- `NamespacesDeleteVirtualNetworkRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}`: Deletes an VirtualNetworkRule for a Namespace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicebus-servicebus-preview-2018-01-01-preview-swagger/`.
