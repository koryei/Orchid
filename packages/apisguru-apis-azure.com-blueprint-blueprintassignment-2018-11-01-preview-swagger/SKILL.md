---
name: apisguru-apis-azure-com-blueprint-blueprintassignment-2018-60c30
description: Call the BlueprintClient API (version 2018-11-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-blueprint-blueprintassignment-2018-11-01-preview-swagger. Use when a task mentions BlueprintClient or operations such as AssignmentsList, AssignmentsGet, AssignmentsCreateOrUpdate.
---

# BlueprintClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BlueprintClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-blueprint-blueprintassignment-2018-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-blueprint-blueprintassignment-2018-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `AssignmentsList` — `GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments`: List blueprint assignments within a subscription.
- `AssignmentsGet` — `GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`: Get a blueprint assignment.
- `AssignmentsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`: Create or update a blueprint assignment.
- `AssignmentsDelete` — `DELETE /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`: Delete a blueprint assignment.
- `AssignmentsWhoIsBlueprint` — `POST /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/WhoIsBlueprint`: Get Blueprints service SPN objectId

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-blueprint-blueprintassignment-2018-11-01-preview-swagger/`.
