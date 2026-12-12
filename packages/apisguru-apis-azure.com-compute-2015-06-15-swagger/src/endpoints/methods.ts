export type {
  AvailabilitySet,
  CallOptions,
  CallParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  JsonObject,
  JsonValue,
  ListResult,
  OperationStatusResponse,
  QueryValue,
  RequestOptions,
  Resource,
  Usage,
  VirtualMachine,
  VirtualMachineExtension,
  VirtualMachineExtensionImage,
  VirtualMachineImage,
  VirtualMachineImageResource,
  VirtualMachineScaleSet,
  VirtualMachineScaleSetVM,
  VirtualMachineSize,
} from "../client";

import type {
  AvailabilitySet,
  JsonObject,
  ListResult,
  OperationStatusResponse,
  RequestOptions,
  Usage,
  VirtualMachine,
  VirtualMachineExtension,
  VirtualMachineExtensionImage,
  VirtualMachineImage,
  VirtualMachineImageResource,
  VirtualMachineScaleSet,
  VirtualMachineScaleSetVM,
  VirtualMachineSize,
} from "../client";

/**
 * Type-only surface of the SDK: one typed method per OpenAPI operation, named
 * after its SDK method name. The runtime methods are generated from the
 * endpoint table, so this interface is erased at build time and costs no
 * bundle bytes.
 */
export interface OrchidMethods {
  listPublishers(location: string, options?: RequestOptions): Promise<VirtualMachineImageResource[]>;
  listExtensionTypes(location: string, publisherName: string, options?: RequestOptions): Promise<VirtualMachineExtensionImage[]>;
  listExtensionVersions(
    location: string,
    publisherName: string,
    type: string,
    query?: { filter?: string; top?: number; orderby?: string },
    options?: RequestOptions
  ): Promise<VirtualMachineExtensionImage[]>;
  getExtensionImage(
    location: string,
    publisherName: string,
    type: string,
    version: string,
    options?: RequestOptions
  ): Promise<VirtualMachineExtensionImage>;
  listOffers(location: string, publisherName: string, options?: RequestOptions): Promise<VirtualMachineImageResource[]>;
  listSkus(location: string, publisherName: string, offer: string, options?: RequestOptions): Promise<VirtualMachineImageResource[]>;
  listImageVersions(
    location: string,
    publisherName: string,
    offer: string,
    skus: string,
    query?: { filter?: string; top?: number; orderby?: string },
    options?: RequestOptions
  ): Promise<VirtualMachineImageResource[]>;
  getImage(
    location: string,
    publisherName: string,
    offer: string,
    skus: string,
    version: string,
    options?: RequestOptions
  ): Promise<VirtualMachineImage>;
  listUsages(location: string, options?: RequestOptions): Promise<ListResult<Usage>>;
  listVmSizes(location: string, options?: RequestOptions): Promise<ListResult<VirtualMachineSize>>;
  listAllScaleSets(options?: RequestOptions): Promise<ListResult<VirtualMachineScaleSet>>;
  listAllVirtualMachines(options?: RequestOptions): Promise<ListResult<VirtualMachine>>;
  listAvailabilitySets(resourceGroupName: string, options?: RequestOptions): Promise<ListResult<AvailabilitySet>>;
  deleteAvailabilitySet(
    resourceGroupName: string,
    availabilitySetName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  getAvailabilitySet(resourceGroupName: string, availabilitySetName: string, options?: RequestOptions): Promise<AvailabilitySet>;
  createOrUpdateAvailabilitySet(
    resourceGroupName: string,
    availabilitySetName: string,
    body: AvailabilitySet,
    options?: RequestOptions
  ): Promise<AvailabilitySet>;
  listAvailabilitySetSizes(
    resourceGroupName: string,
    availabilitySetName: string,
    options?: RequestOptions
  ): Promise<ListResult<VirtualMachineSize>>;
  listScaleSets(resourceGroupName: string, options?: RequestOptions): Promise<ListResult<VirtualMachineScaleSet>>;
  listScaleSetVMs(
    resourceGroupName: string,
    virtualMachineScaleSetName: string,
    query?: { filter?: string; select?: string; expand?: string },
    options?: RequestOptions
  ): Promise<ListResult<VirtualMachineScaleSetVM>>;
  deleteScaleSet(resourceGroupName: string, vmScaleSetName: string, options?: RequestOptions): Promise<OperationStatusResponse>;
  getScaleSet(resourceGroupName: string, vmScaleSetName: string, options?: RequestOptions): Promise<VirtualMachineScaleSet>;
  createOrUpdateScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: VirtualMachineScaleSet,
    options?: RequestOptions
  ): Promise<VirtualMachineScaleSet>;
  deallocateScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  deleteScaleSetInstances(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  getScaleSetInstanceView(resourceGroupName: string, vmScaleSetName: string, options?: RequestOptions): Promise<JsonObject>;
  updateScaleSetInstances(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  powerOffScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  reimageScaleSet(resourceGroupName: string, vmScaleSetName: string, options?: RequestOptions): Promise<OperationStatusResponse>;
  restartScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  listScaleSetSkus(resourceGroupName: string, vmScaleSetName: string, options?: RequestOptions): Promise<ListResult<JsonObject>>;
  startScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  deleteScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  getScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<VirtualMachineScaleSetVM>;
  deallocateScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  getScaleSetVMInstanceView(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<JsonObject>;
  powerOffScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  reimageScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  restartScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  startScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  listVirtualMachines(resourceGroupName: string, options?: RequestOptions): Promise<ListResult<VirtualMachine>>;
  deleteVirtualMachine(resourceGroupName: string, vmName: string, options?: RequestOptions): Promise<OperationStatusResponse>;
  getVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    expand?: string,
    options?: RequestOptions
  ): Promise<VirtualMachine>;
  createOrUpdateVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    body: VirtualMachine,
    options?: RequestOptions
  ): Promise<VirtualMachine>;
  captureVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  deallocateVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  deleteVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  getVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    expand?: string,
    options?: RequestOptions
  ): Promise<VirtualMachineExtension>;
  updateVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    body: VirtualMachineExtension,
    options?: RequestOptions
  ): Promise<VirtualMachineExtension>;
  createOrUpdateVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    body: VirtualMachineExtension,
    options?: RequestOptions
  ): Promise<VirtualMachineExtension>;
  generalizeVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  powerOffVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  redeployVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  restartVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  startVirtualMachine(resourceGroupName: string, vmName: string, options?: RequestOptions): Promise<OperationStatusResponse>;
  listVirtualMachineSizes(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<ListResult<VirtualMachineSize>>;
}
