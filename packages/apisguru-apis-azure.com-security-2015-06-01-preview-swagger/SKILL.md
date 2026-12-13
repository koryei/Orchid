---
name: apisguru-apis-azure-com-security-2015-06-01-preview-swagger
description: Call the Security Center API (version 2015-06-01-preview, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-2015-06-01-preview-swagger. Use when a task mentions Security Center or operations such as OperationsList, AlertsList, AllowedConnectionsList.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 38 shown)

- `OperationsList` — `GET /providers/Microsoft.Security/operations`: Exposes all available operations for discovery purposes.
- `AlertsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts`: List all the alerts that are associated with the subscription
- `AllowedConnectionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/allowedConnections`: Gets the list of all possible traffic between resources for the subscription
- `DiscoveredSecuritySolutionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions`: Gets a list of discovered Security Solutions for the subscription.
- `ExternalSecuritySolutionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions`: Gets a list of external security solutions for the subscription.
- `JitNetworkAccessPoliciesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies`: Policies for protecting resources using Just-in-Time access control.
- `LocationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations`: The location of the responsible ASC of the specific subscription (home region).
- `LocationsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}`: Details of a specific location
- `ExternalSecuritySolutionsListByHomeRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions`: Gets a list of external Security Solutions for the subscription and location.
- `AlertsListSubscriptionLevelAlertsByRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts`: List all the alerts that are associated with the subscription that are stored in a specific location
- `AlertsGetSubscriptionLevelAlert` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}`: Get an alert that is associated with a subscription
- `AlertsUpdateSubscriptionLevelAlertState` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}`: Update the alert's state
- `AllowedConnectionsListByHomeRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections`: Gets the list of all possible traffic between resources for the subscription and location.
- `DiscoveredSecuritySolutionsListByHomeRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions`: Gets a list of discovered Security Solutions for the subscription and location.
- `JitNetworkAccessPoliciesListByRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies`: Policies for protecting resources using Just-in-Time access control for the subscription, location
- `TasksListByHomeRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks`: Recommended tasks that will help improve the security of the subscription proactively
- `TasksGetSubscriptionLevelTask` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}`: Recommended tasks that will help improve the security of the subscription proactively
- `TasksUpdateSubscriptionLevelTaskState` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}`: Recommended tasks that will help improve the security of the subscription proactively
- `TopologyListByHomeRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/topologies`: Gets a list that allows to build a topology view of a subscription and location.
- `TasksList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks`: Recommended tasks that will help improve the security of the subscription proactively
- `TopologyList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/topologies`: Gets a list that allows to build a topology view of a subscription.
- `AlertsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts`: List all the alerts that are associated with the resource group
- `JitNetworkAccessPoliciesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies`: Policies for protecting resources using Just-in-Time access control for the subscription, location
- `ExternalSecuritySolutionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}`: Gets a specific external Security Solution.
- `AlertsListResourceGroupLevelAlertsByRegion` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts`: List all the alerts that are associated with the resource group that are stored in a specific…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-2015-06-01-preview-swagger/`.
