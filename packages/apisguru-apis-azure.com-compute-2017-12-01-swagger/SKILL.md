---
name: apisguru-apis-azure-com-compute-2017-12-01-swagger
description: Call the ComputeManagementClient API (version 2017-12-01, 89 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-azure.com-compute-2017-12-01-swagger. Use when a task mentions ComputeManagementClient, Azure virtual machines, VM scale sets, availability sets or images.
---

# ComputeManagementClient

## When to use this

Use it when you need to talk to the Compute Management API and want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.
It covers Azure virtual machines (VMs), VM scale sets (groups of identical VMs), availability sets (groups of VMs kept on separate hardware), images, and the sizes and usage limits of compute resources.

Trigger phrases that should bring you here:

- "list the virtual machines in my subscription" or "in this resource group" → `VirtualMachines_ListAll`, `VirtualMachines_List`, `VirtualMachines_ListByLocation`
- "get / create / update / delete a VM" → `VirtualMachines_Get`, `VirtualMachines_CreateOrUpdate`, `VirtualMachines_Update`, `VirtualMachines_Delete`
- "start, restart, power off, deallocate or redeploy a VM" → `VirtualMachines_Start`, `VirtualMachines_Restart`, `VirtualMachines_PowerOff`, `VirtualMachines_Deallocate`, `VirtualMachines_Redeploy`
- "show the run-time state of a VM" → `VirtualMachines_InstanceView`
- "which sizes can this VM be resized to" → `VirtualMachines_ListAvailableSizes`
- "list VM scale sets" or "scale a VM scale set" → `VirtualMachineScaleSets_ListAll`, `VirtualMachineScaleSets_List`, `VirtualMachineScaleSets_Get`, `VirtualMachineScaleSets_Update`
- "restart or deallocate the VMs in a scale set" → `VirtualMachineScaleSets_Restart`, `VirtualMachineScaleSets_Deallocate`, `VirtualMachineScaleSets_PowerOff`
- "upgrade the OS of a scale set" → `VirtualMachineScaleSetRollingUpgrades_StartOSUpgrade`, `VirtualMachineScaleSets_GetOSUpgradeHistory`
- "list the instances of a scale set" → `VirtualMachineScaleSetVMs_List`, `VirtualMachineScaleSetVMs_Get`
- "manage availability sets" → `AvailabilitySets_List`, `AvailabilitySets_CreateOrUpdate`, `AvailabilitySets_ListAvailableSizes`
- "create or delete a VM image" → `Images_List`, `Images_Get`, `Images_CreateOrUpdate`, `Images_Delete`
- "how many cores or VMs am I using in a region" → `Usage_List`
- "what VM sizes exist in a region" → `VirtualMachineSizes_List`
- "which publishers, offers, SKUs or versions exist for an image" → `VirtualMachineImages_ListPublishers`, `VirtualMachineImages_ListOffers`, `VirtualMachineImages_ListSkus`, `VirtualMachineImages_List`
- "export throttling logs for my subscription" → `LogAnalytics_ExportThrottledRequests`, `LogAnalytics_ExportRequestRateByInterval`
- "what operations does the Compute provider support" → `Operations_List`

## How to use it

1. SDK: the client lives in `src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id); `OrchidClient.call(operationId, params)` runs one, and `listAll` follows every `nextLink` of a pageable operation.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation, named in snake case after the operation id (`VirtualMachines_List` becomes `virtual_machines_list`), each with a strict input schema.
3. Base URL: `https://management.azure.com`. The client adds `api-version=2017-12-01` to every request.
4. Authentication: OAuth 2.0 (`azureauth`). Pass the bearer token as the `token` option and the subscription as `subscriptionId`.

## Operations

All 89 operations are in `SDK_ENDPOINTS`. A few examples:

- `Operations_List` — `GET /providers/Microsoft.Compute/operations`: gets a list of compute operations.
- `VirtualMachines_ListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines`: lists all virtual machines in the subscription.
- `VirtualMachineScaleSets_ListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets`: lists all VM scale sets in the subscription.
- `AvailabilitySets_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets`: lists availability sets in a resource group.
- `Usage_List` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages`: reports current compute usage and limits for a location.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-compute-2017-12-01-swagger/`.
