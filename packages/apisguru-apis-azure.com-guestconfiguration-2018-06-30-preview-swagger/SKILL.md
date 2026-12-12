---
name: apisguru-apis-azure-com-guestconfiguration-2018-06-30-prev-15216
description: Call the GuestConfiguration API (version 2018-06-30-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-guestconfiguration-2018-06-30-preview-swagger. Use when a task mentions GuestConfiguration or operations such as OperationsList, GuestConfigurationAssignmentsList, GuestConfigurationAssignmentsGet.
---

# GuestConfiguration

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GuestConfiguration API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-guestconfiguration-2018-06-30-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-guestconfiguration-2018-06-30-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.GuestConfiguration/operations`: Lists all of the available GuestConfiguration REST API operations.
- `GuestConfigurationAssignmentsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments`: List all guest configuration assignments for a virtual machine.
- `GuestConfigurationAssignmentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}`: Get information about a guest configuration assignment
- `GuestConfigurationAssignmentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}`: Creates an association between a VM and guest configuration
- `GuestConfigurationAssignmentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}`: Delete a guest configuration assignment
- `GuestConfigurationAssignmentReportsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports`: List all reports for the guest configuration assignment, latest report first.
- `GuestConfigurationAssignmentReportsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports/{reportId}`: Get a report for the guest configuration assignment, by reportId.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-guestconfiguration-2018-06-30-preview-swagger/`.
