---
name: apisguru-apis-azure-com-maintenance-maintenance-2018-06-01-08a2e
description: Call the MaintenanceManagementClient API (version 2018-06-01-preview, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-maintenance-maintenance-2018-06-01-preview-swagger. Use when a task mentions MaintenanceManagementClient or operations such as OperationsList, MaintenanceConfigurationsList, MaintenanceConfigurationsGet.
---

# MaintenanceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MaintenanceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-maintenance-maintenance-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-maintenance-maintenance-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `OperationsList` — `GET /providers/Microsoft.Maintenance/operations`: List available operations
- `MaintenanceConfigurationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Maintenance/maintenanceConfigurations`: Get Configuration records within a subscription
- `MaintenanceConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Maintenance/maintenanceConfigurations/{resourceName}`: Get Configuration record
- `MaintenanceConfigurationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Maintenance/maintenanceConfigurations/{resourceName}`: Create or Update configuration record
- `MaintenanceConfigurationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Maintenance/maintenanceConfigurations/{resourceName}`: Delete Configuration record
- `MaintenanceConfigurationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Maintenance/maintenanceConfigurations/{resourceName}`: Patch configuration record
- `ApplyUpdatesCreateOrUpdateParent` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/applyUpdates/default`: Apply Updates to resource with parent
- `ApplyUpdatesGetParent` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/applyUpdates/{applyUpdateName}`: Track Updates to resource with parent
- `ConfigurationAssignmentsListParent` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/configurationAssignments`: List configurationAssignments for resource
- `ConfigurationAssignmentsCreateOrUpdateParent` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`: Create configuration assignment
- `ConfigurationAssignmentsDeleteParent` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`: Unregister configuration for resource
- `UpdatesListParent` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/updates`: Get Updates to resource
- `ApplyUpdatesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/applyUpdates/default`: Apply Updates to resource
- `ApplyUpdatesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/applyUpdates/{applyUpdateName}`: Track Updates to resource
- `ConfigurationAssignmentsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/configurationAssignments`: List configurationAssignments for resource
- `ConfigurationAssignmentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`: Create configuration assignment
- `ConfigurationAssignmentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`: Unregister configuration for resource
- `UpdatesList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/updates`: Get Updates to resource

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-maintenance-maintenance-2018-06-01-preview-swagger/`.
