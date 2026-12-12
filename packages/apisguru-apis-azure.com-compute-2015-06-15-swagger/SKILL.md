---
name: apisguru-apis-azure-com-compute-2015-06-15-swagger
description: Call the ComputeManagementClient API (version 2015-06-15, 55 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-compute-2015-06-15-swagger. Use when a task mentions ComputeManagementClient or operations such as VirtualMachineImagesListPublishers, VirtualMachineExtensionImagesListTypes, VirtualMachineExtensionImagesListVersions.
---

# ComputeManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ComputeManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-compute-2015-06-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-compute-2015-06-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 55 shown)

- `VirtualMachineImagesListPublishers` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers`: Gets a list of virtual machine image publishers for the specified Azure location.
- `VirtualMachineExtensionImagesListTypes` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types`: Gets a list of virtual machine extension image types.
- `VirtualMachineExtensionImagesListVersions` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions`: Gets a list of virtual machine extension image versions.
- `VirtualMachineExtensionImagesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}`: Gets a virtual machine extension image.
- `VirtualMachineImagesListOffers` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers`: Gets a list of virtual machine image offers for the specified location and publisher.
- `VirtualMachineImagesListSkus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus`: Gets a list of virtual machine image SKUs for the specified location, publisher, and offer.
- `VirtualMachineImagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions`: Gets a list of all virtual machine image versions for the specified location, publisher, offer…
- `VirtualMachineImagesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}`: Gets a virtual machine image.
- `UsageList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages`: Gets, for the specified location, the current compute resource usage information as well as the…
- `VirtualMachineSizesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes`: Lists all available virtual machine sizes for a subscription in a location.
- `VirtualMachineScaleSetsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets`: Gets a list of all VM Scale Sets in the subscription, regardless of the associated resource group.
- `VirtualMachinesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines`: Lists all of the virtual machines in the specified subscription.
- `AvailabilitySetsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets`: Lists all availability sets in a resource group.
- `AvailabilitySetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}`: Retrieves information about an availability set.
- `AvailabilitySetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}`: Create or update an availability set.
- `AvailabilitySetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}`: Delete an availability set.
- `AvailabilitySetsListAvailableSizes` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}/vmSizes`: Lists all available virtual machine sizes that can be used to create a new virtual machine in an…
- `VirtualMachineScaleSetsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets`: Gets a list of all VM scale sets under a resource group.
- `VirtualMachineScaleSetVMsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines`: Gets a list of all virtual machines in a VM scale sets.
- `VirtualMachineScaleSetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}`: Display information about a virtual machine scale set.
- `VirtualMachineScaleSetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}`: Create or update a VM scale set.
- `VirtualMachineScaleSetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}`: Deletes a VM scale set.
- `VirtualMachineScaleSetsDeallocate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/deallocate`: Deallocates specific virtual machines in a VM scale set.
- `VirtualMachineScaleSetsDeleteInstances` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/delete`: Deletes virtual machines in a VM scale set.
- `VirtualMachineScaleSetsGetInstanceView` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/instanceView`: Gets the status of a VM scale set instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-compute-2015-06-15-swagger/`.
