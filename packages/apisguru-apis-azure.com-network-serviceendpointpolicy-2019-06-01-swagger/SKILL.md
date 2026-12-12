---
name: apisguru-apis-azure-com-network-serviceendpointpolicy-2019-043d2
description: Call the NetworkManagementClient API (version 2019-06-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-serviceendpointpolicy-2019-06-01-swagger. Use when a task mentions NetworkManagementClient or operations such as ServiceEndpointPoliciesList, ServiceEndpointPoliciesListByResourceGroup, ServiceEndpointPoliciesGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-serviceendpointpolicy-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-serviceendpointpolicy-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `ServiceEndpointPoliciesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies`: Gets all the service endpoint policies in a subscription.
- `ServiceEndpointPoliciesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies`: Gets all service endpoint Policies in a resource group.
- `ServiceEndpointPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}`: Gets the specified service Endpoint Policies in a specified resource group.
- `ServiceEndpointPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}`: Creates or updates a service Endpoint Policies.
- `ServiceEndpointPoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}`: Deletes the specified service endpoint policy.
- `ServiceEndpointPoliciesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}`: Updates service Endpoint Policies.
- `ServiceEndpointPolicyDefinitionsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions`: Gets all service endpoint policy definitions in a service end point policy.
- `ServiceEndpointPolicyDefinitionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`: Get the specified service endpoint policy definitions from service endpoint policy.
- `ServiceEndpointPolicyDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`: Creates or updates a service endpoint policy definition in the specified service endpoint policy.
- `ServiceEndpointPolicyDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`: Deletes the specified ServiceEndpoint policy definitions.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-serviceendpointpolicy-2019-06-01-swagger/`.
