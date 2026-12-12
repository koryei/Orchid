---
name: apisguru-apis-azure-com-resources-policy-2015-10-01-previe-4364d
description: Call the PolicyClient API (version 2015-10-01-preview, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-policy-2015-10-01-preview-swagger. Use when a task mentions PolicyClient or operations such as PolicyAssignmentsList, PolicyDefinitionsList, PolicyDefinitionsGet.
---

# PolicyClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-policy-2015-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-policy-2015-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `PolicyAssignmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyassignments`: Gets all the policy assignments for a subscription.
- `PolicyDefinitionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions`: Gets all the policy definitions for a subscription.
- `PolicyDefinitionsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`: Gets the policy definition.
- `PolicyDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`: Creates or updates a policy definition.
- `PolicyDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`: Deletes a policy definition.
- `PolicyAssignmentsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments`: Gets policy assignments for the resource group.
- `PolicyAssignmentsListForResource` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyassignments`: Gets policy assignments for a resource.
- `PolicyAssignmentsGetById` — `GET /{policyAssignmentId}`: Gets a policy assignment by ID.
- `PolicyAssignmentsCreateById` — `PUT /{policyAssignmentId}`: Creates a policy assignment by ID.
- `PolicyAssignmentsDeleteById` — `DELETE /{policyAssignmentId}`: Deletes a policy assignment by ID.
- `PolicyAssignmentsGet` — `GET /{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}`: Gets a policy assignment.
- `PolicyAssignmentsCreate` — `PUT /{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}`: Creates a policy assignment.
- `PolicyAssignmentsDelete` — `DELETE /{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}`: Deletes a policy assignment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-policy-2015-10-01-preview-swagger/`.
