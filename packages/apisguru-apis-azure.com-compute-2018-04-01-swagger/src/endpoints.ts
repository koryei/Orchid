/**
 * Table-driven route catalogue for the Azure Compute Management API.
 *
 * Every OpenAPI operation is one short row, so 100% endpoint parity costs a
 * single line per operation instead of a hand-written method.
 */
import type { OperationId } from "./operations";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: OperationId;
}

/** Path prefixes shared by many Azure Compute operations (keeps the table small). */
const TOKENS: Record<string, string> = {
  $: "/subscriptions/{subscriptionId}",
  "@:": "/resourceGroups/{resourceGroupName}",
  "#": "/providers/Microsoft.Compute",
  "^": "/locations/{location}",
  "%": "/virtualMachineScaleSets/{vmScaleSetName}",
  "&": "/virtualMachines/{vmName}",
};
TOKENS["@"] = "/resourceGroups/{resourceGroupName}";

const expand = (template: string): string =>
  template.replace(/[$@#^%&]/g, (token) => TOKENS[token] ?? token);

/** One row per OpenAPI operation: `METHOD path-template operationId`. */
const TABLE = `GET #/operations Operations_List
GET $#/availabilitySets AvailabilitySets_ListBySubscription
GET $#/images Images_List
POST $#^/logAnalytics/apiAccess/getRequestRateByInterval LogAnalytics_ExportRequestRateByInterval
POST $#^/logAnalytics/apiAccess/getThrottledRequests LogAnalytics_ExportThrottledRequests
GET $#^/publishers VirtualMachineImages_ListPublishers
GET $#^/publishers/{publisherName}/artifacttypes/vmextension/types VirtualMachineExtensionImages_ListTypes
GET $#^/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions VirtualMachineExtensionImages_ListVersions
GET $#^/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version} VirtualMachineExtensionImages_Get
GET $#^/publishers/{publisherName}/artifacttypes/vmimage/offers VirtualMachineImages_ListOffers
GET $#^/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus VirtualMachineImages_ListSkus
GET $#^/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions VirtualMachineImages_List
GET $#^/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version} VirtualMachineImages_Get
GET $#^/usages Usage_List
GET $#^/virtualMachines VirtualMachines_ListByLocation
GET $#^/vmSizes VirtualMachineSizes_List
GET $#/proximityPlacementGroups ProximityPlacementGroups_ListBySubscription
GET $#/virtualMachineScaleSets VirtualMachineScaleSets_ListAll
GET $#/virtualMachines VirtualMachines_ListAll
GET $@#/availabilitySets AvailabilitySets_List
DELETE $@#/availabilitySets/{availabilitySetName} AvailabilitySets_Delete
GET $@#/availabilitySets/{availabilitySetName} AvailabilitySets_Get
PATCH $@#/availabilitySets/{availabilitySetName} AvailabilitySets_Update
PUT $@#/availabilitySets/{availabilitySetName} AvailabilitySets_CreateOrUpdate
GET $@#/availabilitySets/{availabilitySetName}/vmSizes AvailabilitySets_ListAvailableSizes
GET $@#/images Images_ListByResourceGroup
DELETE $@#/images/{imageName} Images_Delete
GET $@#/images/{imageName} Images_Get
PATCH $@#/images/{imageName} Images_Update
PUT $@#/images/{imageName} Images_CreateOrUpdate
GET $@#/proximityPlacementGroups ProximityPlacementGroups_ListByResourceGroup
DELETE $@#/proximityPlacementGroups/{proximityPlacementGroupName} ProximityPlacementGroups_Delete
GET $@#/proximityPlacementGroups/{proximityPlacementGroupName} ProximityPlacementGroups_Get
PATCH $@#/proximityPlacementGroups/{proximityPlacementGroupName} ProximityPlacementGroups_Update
PUT $@#/proximityPlacementGroups/{proximityPlacementGroupName} ProximityPlacementGroups_CreateOrUpdate
GET $@#/virtualMachineScaleSets VirtualMachineScaleSets_List
GET $@#/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines VirtualMachineScaleSetVMs_List
DELETE $@#% VirtualMachineScaleSets_Delete
GET $@#% VirtualMachineScaleSets_Get
PATCH $@#% VirtualMachineScaleSets_Update
PUT $@#% VirtualMachineScaleSets_CreateOrUpdate
POST $@#%/deallocate VirtualMachineScaleSets_Deallocate
POST $@#%/delete VirtualMachineScaleSets_DeleteInstances
GET $@#%/extensions VirtualMachineScaleSetExtensions_List
DELETE $@#%/extensions/{vmssExtensionName} VirtualMachineScaleSetExtensions_Delete
GET $@#%/extensions/{vmssExtensionName} VirtualMachineScaleSetExtensions_Get
PUT $@#%/extensions/{vmssExtensionName} VirtualMachineScaleSetExtensions_CreateOrUpdate
POST $@#%/forceRecoveryServiceFabricPlatformUpdateDomainWalk VirtualMachineScaleSets_ForceRecoveryServiceFabricPlatformUpdateDomainWalk
GET $@#%/instanceView VirtualMachineScaleSets_GetInstanceView
POST $@#%/manualupgrade VirtualMachineScaleSets_UpdateInstances
POST $@#%/osRollingUpgrade VirtualMachineScaleSetRollingUpgrades_StartOSUpgrade
GET $@#%/osUpgradeHistory VirtualMachineScaleSets_GetOSUpgradeHistory
POST $@#%/performMaintenance VirtualMachineScaleSets_PerformMaintenance
POST $@#%/poweroff VirtualMachineScaleSets_PowerOff
POST $@#%/redeploy VirtualMachineScaleSets_Redeploy
POST $@#%/reimage VirtualMachineScaleSets_Reimage
POST $@#%/reimageall VirtualMachineScaleSets_ReimageAll
POST $@#%/restart VirtualMachineScaleSets_Restart
POST $@#%/rollingUpgrades/cancel VirtualMachineScaleSetRollingUpgrades_Cancel
GET $@#%/rollingUpgrades/latest VirtualMachineScaleSetRollingUpgrades_GetLatest
GET $@#%/skus VirtualMachineScaleSets_ListSkus
POST $@#%/start VirtualMachineScaleSets_Start
DELETE $@#%/virtualmachines/{instanceId} VirtualMachineScaleSetVMs_Delete
GET $@#%/virtualmachines/{instanceId} VirtualMachineScaleSetVMs_Get
PUT $@#%/virtualmachines/{instanceId} VirtualMachineScaleSetVMs_Update
POST $@#%/virtualmachines/{instanceId}/deallocate VirtualMachineScaleSetVMs_Deallocate
GET $@#%/virtualmachines/{instanceId}/instanceView VirtualMachineScaleSetVMs_GetInstanceView
POST $@#%/virtualmachines/{instanceId}/performMaintenance VirtualMachineScaleSetVMs_PerformMaintenance
POST $@#%/virtualmachines/{instanceId}/poweroff VirtualMachineScaleSetVMs_PowerOff
POST $@#%/virtualmachines/{instanceId}/redeploy VirtualMachineScaleSetVMs_Redeploy
POST $@#%/virtualmachines/{instanceId}/reimage VirtualMachineScaleSetVMs_Reimage
POST $@#%/virtualmachines/{instanceId}/reimageall VirtualMachineScaleSetVMs_ReimageAll
POST $@#%/virtualmachines/{instanceId}/restart VirtualMachineScaleSetVMs_Restart
POST $@#%/virtualmachines/{instanceId}/start VirtualMachineScaleSetVMs_Start
GET $@#/virtualMachines VirtualMachines_List
DELETE $@#& VirtualMachines_Delete
GET $@#& VirtualMachines_Get
PATCH $@#& VirtualMachines_Update
PUT $@#& VirtualMachines_CreateOrUpdate
POST $@#&/capture VirtualMachines_Capture
POST $@#&/convertToManagedDisks VirtualMachines_ConvertToManagedDisks
POST $@#&/deallocate VirtualMachines_Deallocate
GET $@#&/extensions VirtualMachineExtensions_List
DELETE $@#&/extensions/{vmExtensionName} VirtualMachineExtensions_Delete
GET $@#&/extensions/{vmExtensionName} VirtualMachineExtensions_Get
PATCH $@#&/extensions/{vmExtensionName} VirtualMachineExtensions_Update
PUT $@#&/extensions/{vmExtensionName} VirtualMachineExtensions_CreateOrUpdate
POST $@#&/generalize VirtualMachines_Generalize
GET $@#&/instanceView VirtualMachines_InstanceView
POST $@#&/performMaintenance VirtualMachines_PerformMaintenance
POST $@#&/powerOff VirtualMachines_PowerOff
POST $@#&/redeploy VirtualMachines_Redeploy
POST $@#&/restart VirtualMachines_Restart
POST $@#&/start VirtualMachines_Start
GET $@#&/vmSizes VirtualMachines_ListAvailableSizes`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.split("\n").map((line) => {
  const [method = "GET", template = "", operationId = ""] = line.split(" ");
  return { method, path: expand(template), operationId: operationId as OperationId };
});

/** Look up one operation by its OpenAPI `operationId`. */
export const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint] as const)
);
