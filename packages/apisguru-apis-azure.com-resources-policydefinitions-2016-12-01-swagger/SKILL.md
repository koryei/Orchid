---
name: apisguru-apis-azure-com-resources-policydefinitions-2016-1-5d334
description: Call the PolicyClient API (version 2016-12-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-policydefinitions-2016-12-01-swagger. Use when a task mentions PolicyClient or operations such as PolicyDefinitionsListBuiltIn, PolicyDefinitionsGetBuiltIn, PolicyDefinitionsListByManagementGroup.
---

# PolicyClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-policydefinitions-2016-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-policydefinitions-2016-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `PolicyDefinitionsListBuiltIn` — `GET /providers/Microsoft.Authorization/policyDefinitions`: Gets all the built in policy definitions.
- `PolicyDefinitionsGetBuiltIn` — `GET /providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`: Gets the built in policy definition.
- `PolicyDefinitionsListByManagementGroup` — `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions`: Gets all the policy definitions for a subscription at management group level.
- `PolicyDefinitionsGetAtManagementGroup` — `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`: Gets the policy definition at management group level.
- `PolicyDefinitionsCreateOrUpdateAtManagementGroup` — `PUT /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`: Creates or updates a policy definition at management group level.
- `PolicyDefinitionsDeleteAtManagementGroup` — `DELETE /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`: Deletes a policy definition at management group level.
- `PolicyDefinitionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions`: Gets all the policy definitions for a subscription.
- `PolicyDefinitionsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`: Gets the policy definition.
- `PolicyDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`: Creates or updates a policy definition.
- `PolicyDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`: Deletes a policy definition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-policydefinitions-2016-12-01-swagger/`.
