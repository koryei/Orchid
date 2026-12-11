/** One OpenAPI operation exposed by the SDK and the MCP server. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Subscription-scoped and resource-group-scoped Compute operations (part 1). */
export const ENDPOINTS_PART_1: readonly EndpointRow[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/availabilitySets", operationId: "AvailabilitySets_ListBySubscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images", operationId: "Images_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers", operationId: "VirtualMachineImages_ListPublishers" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types", operationId: "VirtualMachineExtensionImages_ListTypes" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions", operationId: "VirtualMachineExtensionImages_ListVersions" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}", operationId: "VirtualMachineExtensionImages_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers", operationId: "VirtualMachineImages_ListOffers" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus", operationId: "VirtualMachineImages_ListSkus" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions", operationId: "VirtualMachineImages_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}", operationId: "VirtualMachineImages_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages", operationId: "Usage_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/virtualMachines", operationId: "VirtualMachines_ListByLocation" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes", operationId: "VirtualMachineSizes_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus", operationId: "ResourceSkus_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets", operationId: "VirtualMachineScaleSets_ListAll" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines", operationId: "VirtualMachines_ListAll" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets", operationId: "AvailabilitySets_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}/vmSizes", operationId: "AvailabilitySets_ListAvailableSizes" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images", operationId: "Images_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", operationId: "Images_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", operationId: "Images_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", operationId: "Images_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets", operationId: "VirtualMachineScaleSets_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines", operationId: "VirtualMachineScaleSetVMs_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/deallocate", operationId: "VirtualMachineScaleSets_Deallocate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/delete", operationId: "VirtualMachineScaleSets_DeleteInstances" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions", operationId: "VirtualMachineScaleSetExtensions_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}", operationId: "VirtualMachineScaleSetExtensions_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}", operationId: "VirtualMachineScaleSetExtensions_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}", operationId: "VirtualMachineScaleSetExtensions_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/instanceView", operationId: "VirtualMachineScaleSets_GetInstanceView" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/manualupgrade", operationId: "VirtualMachineScaleSets_UpdateInstances" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/osRollingUpgrade", operationId: "VirtualMachineScaleSetRollingUpgrades_StartOSUpgrade" },
];
