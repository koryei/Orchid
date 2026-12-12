---
name: apisguru-apis-azure-com-resources-policysetdefinitions-201-8fda8
description: Call the PolicyClient API (version 2017-06-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-policysetdefinitions-2017-06-01-preview-swagger. Use when a task mentions PolicyClient or operations such as PolicySetDefinitionsListBuiltIn, PolicySetDefinitionsGetBuiltIn, PolicySetDefinitionsListByManagementGroup.
---

# PolicyClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-policysetdefinitions-2017-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-policysetdefinitions-2017-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `PolicySetDefinitionsListBuiltIn` — `GET /providers/Microsoft.Authorization/policySetDefinitions`: Gets all the built in policy set definitions.
- `PolicySetDefinitionsGetBuiltIn` — `GET /providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`: Gets the built in policy set definition.
- `PolicySetDefinitionsListByManagementGroup` — `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions`: Gets all the policy set definitions for a subscription at management group.
- `PolicySetDefinitionsGetAtManagementGroup` — `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`: Gets the policy set definition at management group level.
- `PolicySetDefinitionsCreateOrUpdateAtManagementGroup` — `PUT /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`: Creates or updates a policy set definition at management group level.
- `PolicySetDefinitionsDeleteAtManagementGroup` — `DELETE /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`: Deletes a policy set definition at management group level.
- `PolicySetDefinitionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions`: Gets all the policy set definitions for a subscription.
- `PolicySetDefinitionsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`: Gets the policy set definition.
- `PolicySetDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`: Creates or updates a policy set definition.
- `PolicySetDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`: Deletes a policy set definition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-policysetdefinitions-2017-06-01-preview-swagger/`.
