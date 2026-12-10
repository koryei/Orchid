/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type OpRow = readonly [method: string, path: string, operationId: string];

const OPS: readonly OpRow[] = [
  ["GET", "/providers/Microsoft.Compute/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/availabilitySets", "AvailabilitySets_ListBySubscription"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images", "Images_List"],
  ["POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/logAnalytics/apiAccess/getRequestRateByInterval", "LogAnalytics_ExportRequestRateByInterval"],
  ["POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/logAnalytics/apiAccess/getThrottledRequests", "LogAnalytics_ExportThrottledRequests"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers", "VirtualMachineImages_ListPublishers"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types", "VirtualMachineExtensionImages_ListTypes"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions", "VirtualMachineExtensionImages_ListVersions"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}", "VirtualMachineExtensionImages_Get"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers", "VirtualMachineImages_ListOffers"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus", "VirtualMachineImages_ListSkus"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions", "VirtualMachineImages_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}", "VirtualMachineImages_Get"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages", "Usage_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/virtualMachines", "VirtualMachines_ListByLocation"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes", "VirtualMachineSizes_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/proximityPlacementGroups", "ProximityPlacementGroups_ListBySubscription"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets", "VirtualMachineScaleSets_ListAll"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines", "VirtualMachines_ListAll"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets", "AvailabilitySets_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", "AvailabilitySets_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", "AvailabilitySets_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", "AvailabilitySets_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", "AvailabilitySets_CreateOrUpdate"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}/vmSizes", "AvailabilitySets_ListAvailableSizes"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images", "Images_ListByResourceGroup"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", "Images_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", "Images_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", "Images_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", "Images_CreateOrUpdate"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/proximityPlacementGroups", "ProximityPlacementGroups_ListByResourceGroup"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/proximityPlacementGroups/{proximityPlacementGroupName}", "ProximityPlacementGroups_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/proximityPlacementGroups/{proximityPlacementGroupName}", "ProximityPlacementGroups_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/proximityPlacementGroups/{proximityPlacementGroupName}", "ProximityPlacementGroups_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/proximityPlacementGroups/{proximityPlacementGroupName}", "ProximityPlacementGroups_CreateOrUpdate"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets", "VirtualMachineScaleSets_List"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines", "VirtualMachineScaleSetVMs_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", "VirtualMachineScaleSets_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", "VirtualMachineScaleSets_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", "VirtualMachineScaleSets_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", "VirtualMachineScaleSets_CreateOrUpdate"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/deallocate", "VirtualMachineScaleSets_Deallocate"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/delete", "VirtualMachineScaleSets_DeleteInstances"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions", "VirtualMachineScaleSetExtensions_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}", "VirtualMachineScaleSetExtensions_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}", "VirtualMachineScaleSetExtensions_Get"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}", "VirtualMachineScaleSetExtensions_CreateOrUpdate"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/forceRecoveryServiceFabricPlatformUpdateDomainWalk", "VirtualMachineScaleSets_ForceRecoveryServiceFabricPlatformUpdateDomainWalk"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/instanceView", "VirtualMachineScaleSets_GetInstanceView"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/manualupgrade", "VirtualMachineScaleSets_UpdateInstances"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/osRollingUpgrade", "VirtualMachineScaleSetRollingUpgrades_StartOSUpgrade"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/osUpgradeHistory", "VirtualMachineScaleSets_GetOSUpgradeHistory"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/performMaintenance", "VirtualMachineScaleSets_PerformMaintenance"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/poweroff", "VirtualMachineScaleSets_PowerOff"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/redeploy", "VirtualMachineScaleSets_Redeploy"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimage", "VirtualMachineScaleSets_Reimage"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimageall", "VirtualMachineScaleSets_ReimageAll"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/restart", "VirtualMachineScaleSets_Restart"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/rollingUpgrades/cancel", "VirtualMachineScaleSetRollingUpgrades_Cancel"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/rollingUpgrades/latest", "VirtualMachineScaleSetRollingUpgrades_GetLatest"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/skus", "VirtualMachineScaleSets_ListSkus"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/start", "VirtualMachineScaleSets_Start"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}", "VirtualMachineScaleSetVMs_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}", "VirtualMachineScaleSetVMs_Get"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}", "VirtualMachineScaleSetVMs_Update"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/deallocate", "VirtualMachineScaleSetVMs_Deallocate"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/instanceView", "VirtualMachineScaleSetVMs_GetInstanceView"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/performMaintenance", "VirtualMachineScaleSetVMs_PerformMaintenance"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/poweroff", "VirtualMachineScaleSetVMs_PowerOff"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/redeploy", "VirtualMachineScaleSetVMs_Redeploy"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimage", "VirtualMachineScaleSetVMs_Reimage"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimageall", "VirtualMachineScaleSetVMs_ReimageAll"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/restart", "VirtualMachineScaleSetVMs_Restart"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/start", "VirtualMachineScaleSetVMs_Start"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines", "VirtualMachines_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", "VirtualMachines_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", "VirtualMachines_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", "VirtualMachines_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", "VirtualMachines_CreateOrUpdate"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/capture", "VirtualMachines_Capture"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/convertToManagedDisks", "VirtualMachines_ConvertToManagedDisks"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/deallocate", "VirtualMachines_Deallocate"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions", "VirtualMachineExtensions_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", "VirtualMachineExtensions_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", "VirtualMachineExtensions_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", "VirtualMachineExtensions_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", "VirtualMachineExtensions_CreateOrUpdate"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/generalize", "VirtualMachines_Generalize"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/instanceView", "VirtualMachines_InstanceView"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/performMaintenance", "VirtualMachines_PerformMaintenance"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/powerOff", "VirtualMachines_PowerOff"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/redeploy", "VirtualMachines_Redeploy"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/restart", "VirtualMachines_Restart"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/start", "VirtualMachines_Start"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/vmSizes", "VirtualMachines_ListAvailableSizes"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Every operation id exposed by this SDK. */
export type OperationId =
  | "Operations_List"
  | "AvailabilitySets_ListBySubscription"
  | "Images_List"
  | "LogAnalytics_ExportRequestRateByInterval"
  | "LogAnalytics_ExportThrottledRequests"
  | "VirtualMachineImages_ListPublishers"
  | "VirtualMachineExtensionImages_ListTypes"
  | "VirtualMachineExtensionImages_ListVersions"
  | "VirtualMachineExtensionImages_Get"
  | "VirtualMachineImages_ListOffers"
  | "VirtualMachineImages_ListSkus"
  | "VirtualMachineImages_List"
  | "VirtualMachineImages_Get"
  | "Usage_List"
  | "VirtualMachines_ListByLocation"
  | "VirtualMachineSizes_List"
  | "ProximityPlacementGroups_ListBySubscription"
  | "VirtualMachineScaleSets_ListAll"
  | "VirtualMachines_ListAll"
  | "AvailabilitySets_List"
  | "AvailabilitySets_Delete"
  | "AvailabilitySets_Get"
  | "AvailabilitySets_Update"
  | "AvailabilitySets_CreateOrUpdate"
  | "AvailabilitySets_ListAvailableSizes"
  | "Images_ListByResourceGroup"
  | "Images_Delete"
  | "Images_Get"
  | "Images_Update"
  | "Images_CreateOrUpdate"
  | "ProximityPlacementGroups_ListByResourceGroup"
  | "ProximityPlacementGroups_Delete"
  | "ProximityPlacementGroups_Get"
  | "ProximityPlacementGroups_Update"
  | "ProximityPlacementGroups_CreateOrUpdate"
  | "VirtualMachineScaleSets_List"
  | "VirtualMachineScaleSetVMs_List"
  | "VirtualMachineScaleSets_Delete"
  | "VirtualMachineScaleSets_Get"
  | "VirtualMachineScaleSets_Update"
  | "VirtualMachineScaleSets_CreateOrUpdate"
  | "VirtualMachineScaleSets_Deallocate"
  | "VirtualMachineScaleSets_DeleteInstances"
  | "VirtualMachineScaleSetExtensions_List"
  | "VirtualMachineScaleSetExtensions_Delete"
  | "VirtualMachineScaleSetExtensions_Get"
  | "VirtualMachineScaleSetExtensions_CreateOrUpdate"
  | "VirtualMachineScaleSets_ForceRecoveryServiceFabricPlatformUpdateDomainWalk"
  | "VirtualMachineScaleSets_GetInstanceView"
  | "VirtualMachineScaleSets_UpdateInstances"
  | "VirtualMachineScaleSetRollingUpgrades_StartOSUpgrade"
  | "VirtualMachineScaleSets_GetOSUpgradeHistory"
  | "VirtualMachineScaleSets_PerformMaintenance"
  | "VirtualMachineScaleSets_PowerOff"
  | "VirtualMachineScaleSets_Redeploy"
  | "VirtualMachineScaleSets_Reimage"
  | "VirtualMachineScaleSets_ReimageAll"
  | "VirtualMachineScaleSets_Restart"
  | "VirtualMachineScaleSetRollingUpgrades_Cancel"
  | "VirtualMachineScaleSetRollingUpgrades_GetLatest"
  | "VirtualMachineScaleSets_ListSkus"
  | "VirtualMachineScaleSets_Start"
  | "VirtualMachineScaleSetVMs_Delete"
  | "VirtualMachineScaleSetVMs_Get"
  | "VirtualMachineScaleSetVMs_Update"
  | "VirtualMachineScaleSetVMs_Deallocate"
  | "VirtualMachineScaleSetVMs_GetInstanceView"
  | "VirtualMachineScaleSetVMs_PerformMaintenance"
  | "VirtualMachineScaleSetVMs_PowerOff"
  | "VirtualMachineScaleSetVMs_Redeploy"
  | "VirtualMachineScaleSetVMs_Reimage"
  | "VirtualMachineScaleSetVMs_ReimageAll"
  | "VirtualMachineScaleSetVMs_Restart"
  | "VirtualMachineScaleSetVMs_Start"
  | "VirtualMachines_List"
  | "VirtualMachines_Delete"
  | "VirtualMachines_Get"
  | "VirtualMachines_Update"
  | "VirtualMachines_CreateOrUpdate"
  | "VirtualMachines_Capture"
  | "VirtualMachines_ConvertToManagedDisks"
  | "VirtualMachines_Deallocate"
  | "VirtualMachineExtensions_List"
  | "VirtualMachineExtensions_Delete"
  | "VirtualMachineExtensions_Get"
  | "VirtualMachineExtensions_Update"
  | "VirtualMachineExtensions_CreateOrUpdate"
  | "VirtualMachines_Generalize"
  | "VirtualMachines_InstanceView"
  | "VirtualMachines_PerformMaintenance"
  | "VirtualMachines_PowerOff"
  | "VirtualMachines_Redeploy"
  | "VirtualMachines_Restart"
  | "VirtualMachines_Start"
  | "VirtualMachines_ListAvailableSizes";

/** JSON value returned by the Azure Compute API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-operation input: path parameters, query parameters and JSON body. */
export interface OperationInput {
  path?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link ComputeClient}. */
export interface ClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENDPOINT_BY_ID = new Map(OPS.map((row) => [row[2], row] as const));

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure Compute Management API.
 *
 * @example
 * const client = new ComputeClient();
 * const sets = await client.call("AvailabilitySets_List", {
 *   path: { subscriptionId: "sub", resourceGroupName: "rg" },
 *   query: { "api-version": "2018-04-01" },
 * });
 */
export class ComputeClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    params?: Record<string, string | number>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(pathTemplate, params);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute a raw operation by HTTP method and path template. */
  async request(
    method: string,
    pathTemplate: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    const url = this.buildUrl(pathTemplate, input.path, input.query);
    const headerEntries = Object.entries(this.headers);
    for (const [key, value] of headerEntries) {
      if (/[\r\n]/.test(value)) {
        throw new Error("Invalid CRLF sequence in header value");
      }
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of headerEntries) {
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(input.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as Json;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async call(operationId: OperationId, input: OperationInput = {}, options: RequestOptions = {}): Promise<Json> {
    const row = ENDPOINT_BY_ID.get(operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(row[0], row[1], input, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Per-operation typed methods, each bound to one OpenAPI operation. */
export type ComputeApi = {
  readonly [K in OperationId]: (input?: OperationInput, options?: RequestOptions) => Promise<Json>;
};

/** Build one typed method per OpenAPI operation over a client. */
export function createComputeApi(client: ComputeClient = new ComputeClient()): ComputeApi {
  const api: Record<string, (input?: OperationInput, options?: RequestOptions) => Promise<Json>> = {};
  for (const endpoint of SDK_ENDPOINTS) {
    api[endpoint.operationId] = (input, options) =>
      client.request(endpoint.method, endpoint.path, input, options);
  }
  return api as ComputeApi;
}

/** Convenience factory mirroring `new ComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputeClient {
  return new ComputeClient(options);
}
