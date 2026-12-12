---
name: apisguru-apis-azure-com-guestconfiguration-guestconfigurat-2fcfe
description: Call the GuestConfiguration API (version 2018-06-30-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-guestconfiguration-guestconfigurationnotimplemented-2018-06-30-pr. Use when a task mentions GuestConfiguration or operations such as GuestConfigurationAssignmentsDelete.
---

# GuestConfiguration

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GuestConfiguration API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-guestconfiguration-guestconfiguration_notimplemented-2018-06-30-pr/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-guestconfiguration-guestconfiguration_notimplemented-2018-06-30-pr/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `GuestConfigurationAssignmentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}`: Delete a guest configuration assignment

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-guestconfiguration-guestconfiguration_notimplemented-2018-06-30-pr/`.
