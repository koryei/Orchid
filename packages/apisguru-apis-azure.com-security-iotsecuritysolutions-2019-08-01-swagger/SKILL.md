---
name: apisguru-apis-azure-com-security-iotsecuritysolutions-2019-9b959
description: Call the Security Center API (version 2019-08-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-iotsecuritysolutions-2019-08-01-swagger. Use when a task mentions Security Center or operations such as IotSecuritySolutionListBySubscription, IotSecuritySolutionListByResourceGroup, IotSecuritySolutionGet.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-iotsecuritysolutions-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-iotsecuritysolutions-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `IotSecuritySolutionListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions`: Use this method to get the list of IoT Security solutions by subscription.
- `IotSecuritySolutionListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions`: Use this method to get the list IoT Security solutions organized by resource group.
- `IotSecuritySolutionGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}`: User this method to get details of a specific IoT Security solution based on solution name
- `IotSecuritySolutionCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}`: Use this method to create or update yours IoT Security solution
- `IotSecuritySolutionDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}`: Use this method to delete yours IoT Security solution
- `IotSecuritySolutionUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}`: Use this method to update existing IoT Security solution tags or user defined resources.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-iotsecuritysolutions-2019-08-01-swagger/`.
