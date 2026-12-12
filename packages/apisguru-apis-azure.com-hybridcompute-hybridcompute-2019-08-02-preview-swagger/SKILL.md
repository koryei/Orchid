---
name: apisguru-apis-azure-com-hybridcompute-hybridcompute-2019-0-b440c
description: Call the HybridComputeManagementClient API (version 2019-08-02-preview, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-08-02-preview-swagger. Use when a task mentions HybridComputeManagementClient or operations such as OperationsList, MachinesListBySubscription, MachinesListByResourceGroup.
---

# HybridComputeManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HybridComputeManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-08-02-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-08-02-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `OperationsList` — `GET /providers/Microsoft.HybridCompute/operations`: Gets a list of hybrid compute operations.
- `MachinesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines`: Lists all the hybrid machines in the specified subscription.
- `MachinesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines`: Lists all the hybrid machines in the specified resource group.
- `MachinesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}`: Retrieves information about the model view or the instance view of a hybrid machine.
- `MachinesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}`: The operation to create or update a hybrid machine resource identity in Azure.
- `MachinesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}`: The operation to remove a hybrid machine identity in Azure.
- `MachinesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}`: The operation to update a hybrid machine.
- `MachineExtensionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions`: The operation to get all extensions of a non-Azure machine
- `MachineExtensionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}`: The operation to get the extension.
- `MachineExtensionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}`: The operation to create or update the extension.
- `MachineExtensionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}`: The operation to delete the extension.
- `MachineExtensionsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/extensions/{extensionName}`: The operation to create or update the extension.
- `MachinesReconnect` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/reconnect`: The operation to reconnect a hybrid machine resource to its identity in Azure.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-08-02-preview-swagger/`.
