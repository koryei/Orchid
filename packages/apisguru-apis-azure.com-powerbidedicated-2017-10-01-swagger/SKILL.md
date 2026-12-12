---
name: apisguru-apis-azure-com-powerbidedicated-2017-10-01-swagger
description: Call the PowerBIDedicated API (version 2017-10-01, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-powerbidedicated-2017-10-01-swagger. Use when a task mentions PowerBIDedicated or operations such as OperationsList, CapacitiesList, CapacitiesCheckNameAvailability.
---

# PowerBIDedicated

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PowerBIDedicated API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-powerbidedicated-2017-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-powerbidedicated-2017-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (12)

- `OperationsList` — `GET /providers/Microsoft.PowerBIDedicated/operations`: Lists all of the available PowerBIDedicated REST API operations.
- `CapacitiesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated/capacities`: Lists all the Dedicated capacities for the given subscription.
- `CapacitiesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated/locations/{location}/checkNameAvailability`: Check the name availability in the target location.
- `CapacitiesListSkus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated/skus`: Lists eligible SKUs for PowerBI Dedicated resource provider.
- `CapacitiesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities`: Gets all the Dedicated capacities for the given resource group.
- `CapacitiesGetDetails` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}`: Gets details about the specified dedicated capacity.
- `CapacitiesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}`: Provisions the specified Dedicated capacity based on the configuration specified in the request.
- `CapacitiesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}`: Deletes the specified Dedicated capacity.
- `CapacitiesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}`: Updates the current state of the specified Dedicated capacity.
- `CapacitiesResume` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}/resume`: Resumes operation of the specified Dedicated capacity instance.
- `CapacitiesListSkusForCapacity` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}/skus`: Lists eligible SKUs for a PowerBI Dedicated resource.
- `CapacitiesSuspend` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}/suspend`: Suspends operation of the specified dedicated capacity instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-powerbidedicated-2017-10-01-swagger/`.
