---
name: apisguru-apis-azure-com-resources-policyassignments-2019-0-a3f60
description: Call the PolicyClient API (version 2019-09-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-policyassignments-2019-09-01-swagger. Use when a task mentions PolicyClient or operations such as PolicyAssignmentsListForManagementGroup, PolicyAssignmentsList, PolicyAssignmentsListForResourceGroup.
---

# PolicyClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-policyassignments-2019-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-policyassignments-2019-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `PolicyAssignmentsListForManagementGroup` — `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyAssignments`: Retrieves all policy assignments that apply to a management group.
- `PolicyAssignmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments`: Retrieves all policy assignments that apply to a subscription.
- `PolicyAssignmentsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments`: Retrieves all policy assignments that apply to a resource group.
- `PolicyAssignmentsListForResource` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments`: Retrieves all policy assignments that apply to a resource.
- `PolicyAssignmentsGetById` — `GET /{policyAssignmentId}`: Retrieves the policy assignment with the given ID.
- `PolicyAssignmentsCreateById` — `PUT /{policyAssignmentId}`: Creates or updates a policy assignment.
- `PolicyAssignmentsDeleteById` — `DELETE /{policyAssignmentId}`: Deletes a policy assignment.
- `PolicyAssignmentsGet` — `GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`: Retrieves a policy assignment.
- `PolicyAssignmentsCreate` — `PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`: Creates or updates a policy assignment.
- `PolicyAssignmentsDelete` — `DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`: Deletes a policy assignment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-policyassignments-2019-09-01-swagger/`.
