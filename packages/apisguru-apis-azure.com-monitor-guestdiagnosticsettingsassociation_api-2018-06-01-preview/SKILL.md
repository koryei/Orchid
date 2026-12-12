---
name: apisguru-apis-azure-com-monitor-guestdiagnosticsettingsass-8f9c2
description: Call the Guest Diagnostic Settings Association API (version 2018-06-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-guestdiagnosticsettingsassociationapi-2018-06-01-preview. Use when a task mentions Guest Diagnostic Settings Association or operations such as GuestDiagnosticsSettingsAssociationList, GuestDiagnosticsSettingsAssociationListByResourceGroup, GuestDiagnosticsSettingsAssociationGet.
---

# Guest Diagnostic Settings Association

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Guest Diagnostic Settings Association API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-guestdiagnosticsettingsassociation_api-2018-06-01-preview/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-guestdiagnosticsettingsassociation_api-2018-06-01-preview/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `GuestDiagnosticsSettingsAssociationList` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/guestDiagnosticSettingsAssociations`: Get a list of all guest diagnostic settings association in a subscription.
- `GuestDiagnosticsSettingsAssociationListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettingsAssociations`: Get a list of all guest diagnostic settings association in a resource group.
- `GuestDiagnosticsSettingsAssociationGet` — `GET /{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}`: Gets guest diagnostics association settings.
- `GuestDiagnosticsSettingsAssociationCreateOrUpdate` — `PUT /{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}`: Creates or updates guest diagnostics settings association.
- `GuestDiagnosticsSettingsAssociationDelete` — `DELETE /{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}`: Delete guest diagnostics association settings.
- `GuestDiagnosticsSettingsAssociationUpdate` — `PATCH /{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}`: Updates an existing guestDiagnosticsSettingsAssociation Resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-guestdiagnosticsettingsassociation_api-2018-06-01-preview/`.
