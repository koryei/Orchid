---
name: apisguru-apis-azure-com-eventhub-eventhub-preview-2018-01-00519
description: Call the EventHub2018PreviewManagementClient API (version 2018-01-01-preview, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-eventhub-eventhub-preview-2018-01-01-preview-swagger. Use when a task mentions EventHub2018PreviewManagementClient or operations such as OperationsList, ClustersListAvailableClusters, NamespacesList.
---

# EventHub2018PreviewManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EventHub2018PreviewManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-eventhub-eventhub-preview-2018-01-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-eventhub-eventhub-preview-2018-01-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `OperationsList` — `GET /providers/Microsoft.EventHub/operations`: Lists all of the available Event Hub REST API operations.
- `ClustersListAvailableClusters` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/availableClusterRegions`: List the quantity of available pre-provisioned Event Hubs Clusters, indexed by Azure region.
- `NamespacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`: Lists all the available Namespaces within a subscription, irrespective of the resource groups.
- `ClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters`: Lists the available Event Hubs Clusters within an ARM resource group.
- `ClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}`: Gets the resource description of the specified Event Hubs Cluster.
- `ClustersPut` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}`: Creates or updates an instance of an Event Hubs Cluster.
- `ClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}`: Deletes an existing Event Hubs Cluster.
- `ClustersPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}`: Modifies mutable properties on the Event Hubs Cluster.
- `ClustersListNamespaces` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/namespaces`: List all Event Hubs Namespace IDs in an Event Hubs Dedicated Cluster.
- `ConfigurationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default`: Get all Event Hubs Cluster settings - a collection of key/value pairs which represent the quotas…
- `ConfigurationPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default`: Replace all specified Event Hubs Cluster settings with those contained in the request body.
- `NamespacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`: Lists the available Namespaces within a resource group.
- `NamespacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Gets the description of the specified namespace.
- `NamespacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Creates or updates a namespace.
- `NamespacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Deletes an existing namespace.
- `NamespacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`: Creates or updates a namespace.
- `NamespacesListIPFilterRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules`: Gets a list of IP Filter rules for a Namespace.
- `NamespacesGetIpFilterRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}`: Gets an IpFilterRule for a Namespace by rule name.
- `NamespacesCreateOrUpdateIpFilterRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}`: Creates or updates an IpFilterRule for a Namespace.
- `NamespacesDeleteIpFilterRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}`: Deletes an IpFilterRule for a Namespace.
- `NamespacesGetNetworkRuleSet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default`: Gets NetworkRuleSet for a Namespace.
- `NamespacesCreateOrUpdateNetworkRuleSet` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default`: Create or update NetworkRuleSet for a Namespace.
- `NamespacesListVirtualNetworkRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules`: Gets a list of VirtualNetwork rules for a Namespace.
- `NamespacesGetVirtualNetworkRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}`: Gets an VirtualNetworkRule for a Namespace by rule name.
- `NamespacesCreateOrUpdateVirtualNetworkRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}`: Creates or updates an VirtualNetworkRule for a Namespace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-eventhub-eventhub-preview-2018-01-01-preview-swagger/`.
