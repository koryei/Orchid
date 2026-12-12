---
name: apisguru-apis-azure-com-resources-managedapplications-2016-85261
description: Call the ManagedApplicationClient API (version 2016-09-01-preview, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-managedapplications-2016-09-01-preview-swagger. Use when a task mentions ManagedApplicationClient or operations such as ListOperations, AppliancesListBySubscription, ApplianceDefinitionsListByResourceGroup.
---

# ManagedApplicationClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ManagedApplicationClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-managedapplications-2016-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-managedapplications-2016-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `ListOperations` — `GET /providers/Microsoft.Solutions/operations`: Lists all of the available Microsoft.Solutions REST API operations.
- `AppliancesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/appliances`: Gets all the appliances within a subscription.
- `ApplianceDefinitionsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions`: Lists the appliance definitions in a resource group.
- `ApplianceDefinitionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}`: Gets the appliance definition.
- `ApplianceDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}`: Creates a new appliance definition.
- `ApplianceDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}`: Deletes the appliance definition.
- `AppliancesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances`: Gets all the appliances within a resource group.
- `AppliancesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}`: Gets the appliance.
- `AppliancesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}`: Creates a new appliance.
- `AppliancesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}`: Deletes the appliance.
- `AppliancesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}`: Updates an existing appliance.
- `ApplianceDefinitionsGetById` — `GET /{applianceDefinitionId}`: Gets the appliance definition.
- `ApplianceDefinitionsCreateOrUpdateById` — `PUT /{applianceDefinitionId}`: Creates a new appliance definition.
- `ApplianceDefinitionsDeleteById` — `DELETE /{applianceDefinitionId}`: Deletes the appliance definition.
- `AppliancesGetById` — `GET /{applianceId}`: Gets the appliance.
- `AppliancesCreateOrUpdateById` — `PUT /{applianceId}`: Creates a new appliance.
- `AppliancesDeleteById` — `DELETE /{applianceId}`: Deletes the appliance.
- `AppliancesUpdateById` — `PATCH /{applianceId}`: Updates an existing appliance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-managedapplications-2016-09-01-preview-swagger/`.
