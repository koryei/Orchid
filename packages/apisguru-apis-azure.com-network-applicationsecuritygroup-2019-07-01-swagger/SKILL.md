---
name: apisguru-apis-azure-com-network-applicationsecuritygroup-2-94fcf
description: Call the NetworkManagementClient API (version 2019-07-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-applicationsecuritygroup-2019-07-01-swagger. Use when a task mentions NetworkManagementClient or operations such as ApplicationSecurityGroupsListAll, ApplicationSecurityGroupsList, ApplicationSecurityGroupsGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-applicationsecuritygroup-2019-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-applicationsecuritygroup-2019-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ApplicationSecurityGroupsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups`: Gets all application security groups in a subscription.
- `ApplicationSecurityGroupsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups`: Gets all the application security groups in a resource group.
- `ApplicationSecurityGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}`: Gets information about the specified application security group.
- `ApplicationSecurityGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}`: Creates or updates an application security group.
- `ApplicationSecurityGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}`: Deletes the specified application security group.
- `ApplicationSecurityGroupsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}`: Updates an application security group's tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-applicationsecuritygroup-2019-07-01-swagger/`.
