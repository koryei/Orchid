---
name: apisguru-apis-azure-com-network-ddosprotectionplan-2019-06-2f029
description: Call the NetworkManagementClient API (version 2019-06-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-ddosprotectionplan-2019-06-01-swagger. Use when a task mentions NetworkManagementClient or operations such as DdosProtectionPlansList, DdosProtectionPlansListByResourceGroup, DdosProtectionPlansGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-ddosprotectionplan-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-ddosprotectionplan-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `DdosProtectionPlansList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans`: Gets all DDoS protection plans in a subscription.
- `DdosProtectionPlansListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans`: Gets all the DDoS protection plans in a resource group.
- `DdosProtectionPlansGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`: Gets information about the specified DDoS protection plan.
- `DdosProtectionPlansCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`: Creates or updates a DDoS protection plan.
- `DdosProtectionPlansDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`: Deletes the specified DDoS protection plan.
- `DdosProtectionPlansUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`: Update a DDoS protection plan tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-ddosprotectionplan-2019-06-01-swagger/`.
