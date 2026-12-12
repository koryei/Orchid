---
name: apisguru-apis-azure-com-hardwaresecuritymodules-dedicatedh-64de9
description: Call the Azure Dedicated HSM Resource Provider API (version 2018-10-31-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hardwaresecuritymodules-dedicatedhsm-2018-10-31-preview-swagger. Use when a task mentions Azure Dedicated HSM Resource Provider or operations such as DedicatedHsmListBySubscription, DedicatedHsmListByResourceGroup, DedicatedHsmGet.
---

# Azure Dedicated HSM Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Dedicated HSM Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hardwaresecuritymodules-dedicatedhsm-2018-10-31-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hardwaresecuritymodules-dedicatedhsm-2018-10-31-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `DedicatedHsmListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs`: The List operation gets information about the dedicated HSMs associated with the subscription.
- `DedicatedHsmListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs`: The List operation gets information about the dedicated hsms associated with the subscription and…
- `DedicatedHsmGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}`: Gets the specified Azure dedicated HSM.
- `DedicatedHsmCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}`: Create or Update a dedicated HSM in the specified subscription.
- `DedicatedHsmDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}`: Deletes the specified Azure Dedicated HSM.
- `DedicatedHsmUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}`: Update a dedicated HSM in the specified subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hardwaresecuritymodules-dedicatedhsm-2018-10-31-preview-swagger/`.
