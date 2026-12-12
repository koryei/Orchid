---
name: apisguru-apis-azure-com-compute-2018-04-01-swagger
description: Call the ComputeManagementClient API (version 2018-04-01, 95 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-compute-2018-04-01-swagger. Use when a task mentions ComputeManagementClient or operations such as OperationsList, AvailabilitySetsListBySubscription, ImagesList.
---

# ComputeManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ComputeManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-compute-2018-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-compute-2018-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 95 shown)

- `OperationsList` — `GET /providers/Microsoft.Compute/operations`: Gets a list of compute operations.
- `AvailabilitySetsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/availabilitySets`: Lists all availability sets in a subscription.
- `ImagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/images`: Gets the list of Images in the subscription.
- `LogAnalyticsExportRequestRateByInterval` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/logAnalytics/apiAccess/getRequestRateByInterval`: Export logs that show Api requests made by this subscription in the given time window to show…
- `LogAnalyticsExportThrottledRequests` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/logAnalytics/apiAccess/getThrottledRequests`: Export logs that show total throttled Api requests for this subscription in the given time window.
- `VirtualMachineImagesListPublishers` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers`: Gets a list of virtual machine image publishers for the specified Azure location.
- `VirtualMachineExtensionImagesListTypes` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types`: Gets a list of virtual machine extension image types.
- `VirtualMachineExtensionImagesListVersions` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions`: Gets a list of virtual machine extension image versions.
- `VirtualMachineExtensionImagesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}`: Gets a virtual machine extension image.
- `VirtualMachineImagesListOffers` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers`: Gets a list of virtual machine image offers for the specified location and publisher.
- `VirtualMachineImagesListSkus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus`: Gets a list of virtual machine image SKUs for the specified location, publisher, and offer.
- `VirtualMachineImagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions`: Gets a list of all virtual machine image versions for the specified location, publisher, offer…
- `VirtualMachineImagesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}`: Gets a virtual machine image.
- `UsageList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages`: Gets, for the specified location, the current compute resource usage information as well as the…
- `VirtualMachinesListByLocation` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/virtualMachines`: Gets all the virtual machines under the specified subscription for the specified location.
- `VirtualMachineSizesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes`: Lists all available virtual machine sizes for a subscription in a location.
- `ProximityPlacementGroupsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/proximityPlacementGroups`: Lists all proximity placement groups in a subscription.
- `VirtualMachineScaleSetsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets`: Gets a list of all VM Scale Sets in the subscription, regardless of the associated resource group.
- `VirtualMachinesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines`: Lists all of the virtual machines in the specified subscription.
- `AvailabilitySetsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets`: Lists all availability sets in a resource group.
- `AvailabilitySetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}`: Retrieves information about an availability set.
- `AvailabilitySetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}`: Create or update an availability set.
- `AvailabilitySetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}`: Delete an availability set.
- `AvailabilitySetsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}`: Update an availability set.
- `AvailabilitySetsListAvailableSizes` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}/vmSizes`: Lists all available virtual machine sizes that can be used to create a new virtual machine in an…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-compute-2018-04-01-swagger/`.
