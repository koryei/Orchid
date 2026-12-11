/**
 * Compact operation table for the Azure Compute Management API.
 *
 * Every row is `operationId|METHOD|path|flags` where `flags` is a
 * comma separated list of optional query parameters plus `b` (required
 * body) and `o` (optional body). The full metadata is rebuilt from these
 * rows so the SDK and the MCP server share one source of truth.
 */

/** One decoded OpenAPI operation. */
export interface OperationMeta {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly query?: readonly string[];
  readonly body?: "required" | "optional";
}

const ROWS: readonly string[] = [
  "AvailabilitySets_ListBySubscription|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/availabilitySets|",
  "Images_List|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images|",
  "VirtualMachineImages_ListPublishers|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers|",
  "VirtualMachineExtensionImages_ListTypes|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types|",
  "VirtualMachineExtensionImages_ListVersions|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions|$filter,$top,$orderby",
  "VirtualMachineExtensionImages_Get|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}|",
  "VirtualMachineImages_ListOffers|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers|",
  "VirtualMachineImages_ListSkus|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus|",
  "VirtualMachineImages_List|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions|$filter,$top,$orderby",
  "VirtualMachineImages_Get|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}|",
  "Usage_List|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages|",
  "VirtualMachineSizes_List|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes|",
  "VirtualMachineScaleSets_ListAll|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets|",
  "VirtualMachines_ListAll|GET|/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines|",
  "AvailabilitySets_List|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets|",
  "AvailabilitySets_CreateOrUpdate|PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}|b",
  "AvailabilitySets_Delete|DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}|",
  "AvailabilitySets_Get|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}|",
  "AvailabilitySets_ListAvailableSizes|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}/vmSizes|",
  "Images_ListByResourceGroup|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images|",
  "Images_CreateOrUpdate|PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}|b",
  "Images_Delete|DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}|",
  "Images_Get|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}|$expand",
  "VirtualMachineScaleSets_List|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets|",
  "VirtualMachineScaleSetVMs_List|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines|$filter,$select,$expand",
  "VirtualMachineScaleSets_CreateOrUpdate|PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}|b",
  "VirtualMachineScaleSets_Delete|DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}|",
  "VirtualMachineScaleSets_Get|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}|",
  "VirtualMachineScaleSets_Deallocate|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/deallocate|o",
  "VirtualMachineScaleSets_DeleteInstances|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/delete|b",
  "VirtualMachineScaleSets_GetInstanceView|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/instanceView|",
  "VirtualMachineScaleSets_UpdateInstances|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/manualupgrade|b",
  "VirtualMachineScaleSets_PowerOff|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/poweroff|o",
  "VirtualMachineScaleSets_Reimage|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimage|",
  "VirtualMachineScaleSets_ReimageAll|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimageall|",
  "VirtualMachineScaleSets_Restart|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/restart|o",
  "VirtualMachineScaleSets_ListSkus|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/skus|",
  "VirtualMachineScaleSets_Start|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/start|o",
  "VirtualMachineScaleSetVMs_Delete|DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}|",
  "VirtualMachineScaleSetVMs_Get|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}|",
  "VirtualMachineScaleSetVMs_Deallocate|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/deallocate|",
  "VirtualMachineScaleSetVMs_GetInstanceView|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/instanceView|",
  "VirtualMachineScaleSetVMs_PowerOff|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/poweroff|",
  "VirtualMachineScaleSetVMs_Reimage|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimage|",
  "VirtualMachineScaleSetVMs_ReimageAll|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimageall|",
  "VirtualMachineScaleSetVMs_Restart|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/restart|",
  "VirtualMachineScaleSetVMs_Start|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/start|",
  "VirtualMachines_List|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines|",
  "VirtualMachines_CreateOrUpdate|PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}|b",
  "VirtualMachines_Delete|DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}|",
  "VirtualMachines_Get|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}|$expand",
  "VirtualMachines_Capture|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/capture|b",
  "VirtualMachines_ConvertToManagedDisks|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/convertToManagedDisks|",
  "VirtualMachines_Deallocate|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/deallocate|",
  "VirtualMachines_GetExtensions|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions|$expand",
  "VirtualMachineExtensions_Delete|DELETE|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}|",
  "VirtualMachineExtensions_Get|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}|$expand",
  "VirtualMachineExtensions_Update|PATCH|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}|b",
  "VirtualMachineExtensions_CreateOrUpdate|PUT|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}|b",
  "VirtualMachines_Generalize|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/generalize|",
  "VirtualMachines_PowerOff|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/powerOff|",
  "VirtualMachines_Redeploy|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/redeploy|",
  "VirtualMachines_Restart|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/restart|",
  "VirtualMachines_Start|POST|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/start|",
  "VirtualMachines_ListAvailableSizes|GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/vmSizes|",
];

function decode(row: string): OperationMeta {
  const [operationId = "", method = "GET", path = "/", flags = ""] = row.split("|");
  const meta: { operationId: string; method: string; path: string; query?: string[]; body?: "required" | "optional" } = {
    operationId,
    method,
    path,
  };
  const query: string[] = [];
  for (const flag of flags.split(",")) {
    if (flag === "b" || flag === "o") {
      meta.body = flag === "b" ? "required" : "optional";
    } else if (flag.length > 0) {
      query.push(flag);
    }
  }
  if (query.length > 0) {
    meta.query = query;
  }
  return meta;
}

/** Every operation of the Compute OpenAPI document. */
export const OPERATIONS: readonly OperationMeta[] = ROWS.map(decode);

/** Lookup of operation metadata by operationId. */
export const OPERATION_INDEX: ReadonlyMap<string, OperationMeta> = new Map(
  OPERATIONS.map((operation) => [operation.operationId, operation])
);

/** Names of the `{placeholders}` contained in a path template. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Semantic MCP tool name derived from an OpenAPI `operationId`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}
