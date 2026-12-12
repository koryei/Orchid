---
name: apisguru-apis-azure-com-blueprint-blueprintassignment-2017-6bd6c
description: Call the BlueprintClient API (version 2017-11-11-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-blueprint-blueprintassignment-2017-11-11-preview-swagger. Use when a task mentions BlueprintClient or operations such as AssignmentsList, AssignmentsGet, AssignmentsCreateOrUpdate.
---

# BlueprintClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BlueprintClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-blueprint-blueprintassignment-2017-11-11-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-blueprint-blueprintassignment-2017-11-11-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `AssignmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments`: List Blueprint assignments within a subscription.
- `AssignmentsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`: Get a Blueprint assignment.
- `AssignmentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`: Create or update a Blueprint assignment.
- `AssignmentsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`: Delete a Blueprint assignment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-blueprint-blueprintassignment-2017-11-11-preview-swagger/`.
