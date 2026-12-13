---
name: apisguru-apis-azure-com-managednetwork-managednetwork-2019-93e9f
description: Call the ManagedNetworkManagementClient API (version 2019-06-01-preview, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-managednetwork-managednetwork-2019-06-01-preview-swagger. Use when a task mentions ManagedNetworkManagementClient or operations such as OperationsList, ManagedNetworksListBySubscription, ManagedNetworksListByResourceGroup.
---

# ManagedNetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ManagedNetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-managednetwork-managednetwork-2019-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-managednetwork-managednetwork-2019-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (19)

- `OperationsList` — `GET /providers/Microsoft.ManagedNetwork/operations`: Lists all of the available MNC operations.
- `ManagedNetworksListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ManagedNetwork/managedNetworks`: The ListBySubscription ManagedNetwork operation retrieves all the Managed Network Resources in the…
- `ManagedNetworksListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks`: The ListByResourceGroup ManagedNetwork operation retrieves all the Managed Network resources in a…
- `ManagedNetworksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}`: The Get ManagedNetworks operation gets a Managed Network Resource, specified by the resource group…
- `ManagedNetworksCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}`: The Put ManagedNetworks operation creates/updates a Managed Network Resource, specified by…
- `ManagedNetworksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}`: The Delete ManagedNetworks operation deletes a Managed Network Resource, specified by the resource…
- `ManagedNetworksUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}`: Updates the specified Managed Network resource tags.
- `ManagedNetworkGroupsListByManagedNetwork` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkGroups`: The ListByManagedNetwork ManagedNetworkGroup operation retrieves all the Managed Network Groups in…
- `ManagedNetworkGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkGroups/{managedNetworkGroupName}`: The Get ManagedNetworkGroups operation gets a Managed Network Group specified by the resource…
- `ManagedNetworkGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkGroups/{managedNetworkGroupName}`: The Put ManagedNetworkGroups operation creates or updates a Managed Network Group resource
- `ManagedNetworkGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkGroups/{managedNetworkGroupName}`: The Delete ManagedNetworkGroups operation deletes a Managed Network Group specified by the…
- `ManagedNetworkPeeringPoliciesListByManagedNetwork` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkPeeringPolicies`: The ListByManagedNetwork PeeringPolicies operation retrieves all the Managed Network Peering…
- `ManagedNetworkPeeringPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkPeeringPolicies/{managedNetworkPeeringPolicyName}`: The Get ManagedNetworkPeeringPolicies operation gets a Managed Network Peering Policy resource…
- `ManagedNetworkPeeringPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkPeeringPolicies/{managedNetworkPeeringPolicyName}`: The Put ManagedNetworkPeeringPolicies operation creates/updates a new Managed Network Peering Policy
- `ManagedNetworkPeeringPoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkPeeringPolicies/{managedNetworkPeeringPolicyName}`: The Delete ManagedNetworkPeeringPolicies operation deletes a Managed Network Peering Policy…
- `ScopeAssignmentsList` — `GET /{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments`: Get the specified scope assignment.
- `ScopeAssignmentsGet` — `GET /{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments/{scopeAssignmentName}`: Get the specified scope assignment.
- `ScopeAssignmentsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments/{scopeAssignmentName}`: Creates a scope assignment.
- `ScopeAssignmentsDelete` — `DELETE /{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments/{scopeAssignmentName}`: Deletes a scope assignment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-managednetwork-managednetwork-2019-06-01-preview-swagger/`.
