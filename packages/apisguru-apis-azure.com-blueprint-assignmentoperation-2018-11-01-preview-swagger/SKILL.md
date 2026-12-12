---
name: apisguru-apis-azure-com-blueprint-assignmentoperation-2018-1bf4c
description: Call the BlueprintClient API (version 2018-11-01-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-blueprint-assignmentoperation-2018-11-01-preview-swagger. Use when a task mentions BlueprintClient or operations such as AssignmentOperationsList, AssignmentOperationsGet.
---

# BlueprintClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BlueprintClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-blueprint-assignmentoperation-2018-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-blueprint-assignmentoperation-2018-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `AssignmentOperationsList` — `GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/assignmentOperations`: List operations for given blueprint assignment within a subscription.
- `AssignmentOperationsGet` — `GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/assignmentOperations/{assignmentOperationName}`: Get a blueprint assignment operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-blueprint-assignmentoperation-2018-11-01-preview-swagger/`.
