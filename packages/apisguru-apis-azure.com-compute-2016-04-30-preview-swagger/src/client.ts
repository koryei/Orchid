/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2016-04-30-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** HTTP verbs used by the Compute API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Endpoint metadata used by the SDK and the MCP server. */
export interface OperationMeta extends EndpointSpec {
  readonly name: string;
  readonly summary: string;
  readonly query?: readonly string[];
  readonly body?: "required" | "optional";
}

/** Every operation of the Compute OpenAPI document, with semantic metadata. */
export const OPERATIONS = [
  { name: "availability_sets_list_by_subscription", summary: "Lists all availability sets in a subscription.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/availabilitySets", operationId: "AvailabilitySets_ListBySubscription" },
  { name: "images_list", summary: "Gets the list of Images in the subscription.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images", operationId: "Images_List" },
  { name: "virtual_machine_images_list_publishers", summary: "Gets a list of virtual machine image publishers for the specified Azure location.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers", operationId: "VirtualMachineImages_ListPublishers" },
  { name: "virtual_machine_extension_images_list_types", summary: "Gets a list of virtual machine extension image types.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types", operationId: "VirtualMachineExtensionImages_ListTypes" },
  { name: "virtual_machine_extension_images_list_versions", summary: "Gets a list of virtual machine extension image versions.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions", operationId: "VirtualMachineExtensionImages_ListVersions", query: ["$filter", "$top", "$orderby"] },
  { name: "virtual_machine_extension_images_get", summary: "Gets a virtual machine extension image.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}", operationId: "VirtualMachineExtensionImages_Get" },
  { name: "virtual_machine_images_list_offers", summary: "Gets a list of virtual machine image offers for the specified location and publisher.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers", operationId: "VirtualMachineImages_ListOffers" },
  { name: "virtual_machine_images_list_skus", summary: "Gets a list of virtual machine image SKUs for the specified location, publisher and offer.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus", operationId: "VirtualMachineImages_ListSkus" },
  { name: "virtual_machine_images_list", summary: "Gets a list of all virtual machine image versions for the specified location, publisher, offer and SKU.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions", operationId: "VirtualMachineImages_List", query: ["$filter", "$top", "$orderby"] },
  { name: "virtual_machine_images_get", summary: "Gets a virtual machine image.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}", operationId: "VirtualMachineImages_Get" },
  { name: "usage_list", summary: "Gets the current compute resource usage information and limits for a location.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages", operationId: "Usage_List" },
  { name: "virtual_machine_sizes_list", summary: "Lists all available virtual machine sizes for a subscription in a location.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes", operationId: "VirtualMachineSizes_List" },
  { name: "virtual_machine_scale_sets_list_all", summary: "Gets a list of all VM scale sets in the subscription.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets", operationId: "VirtualMachineScaleSets_ListAll" },
  { name: "virtual_machines_list_all", summary: "Lists all virtual machines in the subscription.", method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines", operationId: "VirtualMachines_ListAll" },
  { name: "availability_sets_list", summary: "Lists all availability sets in a resource group.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets", operationId: "AvailabilitySets_List" },
  { name: "availability_sets_create_or_update", summary: "Creates or updates an availability set.", method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_CreateOrUpdate", body: "required" },
  { name: "availability_sets_delete", summary: "Deletes an availability set.", method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_Delete" },
  { name: "availability_sets_get", summary: "Retrieves information about an availability set.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_Get" },
  { name: "availability_sets_list_available_sizes", summary: "Lists available virtual machine sizes for an availability set.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}/vmSizes", operationId: "AvailabilitySets_ListAvailableSizes" },
  { name: "images_list_by_resource_group", summary: "Gets the list of images under a resource group.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images", operationId: "Images_ListByResourceGroup" },
  { name: "images_create_or_update", summary: "Creates or updates an image.", method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", operationId: "Images_CreateOrUpdate", body: "required" },
  { name: "images_delete", summary: "Deletes an Image.", method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", operationId: "Images_Delete" },
  { name: "images_get", summary: "Gets an image.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}", operationId: "Images_Get", query: ["$expand"] },
  { name: "virtual_machine_scale_sets_list", summary: "Gets a list of all VM scale sets under a resource group.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets", operationId: "VirtualMachineScaleSets_List" },
  { name: "virtual_machine_scale_set_vms_list", summary: "Gets a list of all virtual machines in a VM scale set.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines", operationId: "VirtualMachineScaleSetVMs_List", query: ["$filter", "$select", "$expand"] },
  { name: "virtual_machine_scale_sets_create_or_update", summary: "Creates or updates a VM scale set.", method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_CreateOrUpdate", body: "required" },
  { name: "virtual_machine_scale_sets_delete", summary: "Deletes a VM scale set.", method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_Delete" },
  { name: "virtual_machine_scale_sets_get", summary: "Displays information about a virtual machine scale set.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_Get" },
  { name: "virtual_machine_scale_sets_deallocate", summary: "Deallocates specific virtual machines in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/deallocate", operationId: "VirtualMachineScaleSets_Deallocate", body: "optional" },
  { name: "virtual_machine_scale_sets_delete_instances", summary: "Deletes virtual machines in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/delete", operationId: "VirtualMachineScaleSets_DeleteInstances", body: "required" },
  { name: "virtual_machine_scale_sets_get_instance_view", summary: "Gets the status of a VM scale set instance.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/instanceView", operationId: "VirtualMachineScaleSets_GetInstanceView" },
  { name: "virtual_machine_scale_sets_update_instances", summary: "Upgrades one or more virtual machines to the latest SKU set in the VM scale set model.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/manualupgrade", operationId: "VirtualMachineScaleSets_UpdateInstances", body: "required" },
  { name: "virtual_machine_scale_sets_power_off", summary: "Powers off one or more virtual machines in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/poweroff", operationId: "VirtualMachineScaleSets_PowerOff", body: "optional" },
  { name: "virtual_machine_scale_sets_reimage", summary: "Reimages one or more virtual machines in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimage", operationId: "VirtualMachineScaleSets_Reimage" },
  { name: "virtual_machine_scale_sets_reimage_all", summary: "Reimages all the disks in the virtual machines in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimageall", operationId: "VirtualMachineScaleSets_ReimageAll" },
  { name: "virtual_machine_scale_sets_restart", summary: "Restarts one or more virtual machines in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/restart", operationId: "VirtualMachineScaleSets_Restart", body: "optional" },
  { name: "virtual_machine_scale_sets_list_skus", summary: "Gets a list of SKUs available for a VM scale set.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/skus", operationId: "VirtualMachineScaleSets_ListSkus" },
  { name: "virtual_machine_scale_sets_start", summary: "Starts one or more virtual machines in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/start", operationId: "VirtualMachineScaleSets_Start", body: "optional" },
  { name: "virtual_machine_scale_set_vms_delete", summary: "Deletes a virtual machine from a VM scale set.", method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}", operationId: "VirtualMachineScaleSetVMs_Delete" },
  { name: "virtual_machine_scale_set_vms_get", summary: "Gets a virtual machine from a VM scale set.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}", operationId: "VirtualMachineScaleSetVMs_Get" },
  { name: "virtual_machine_scale_set_vms_deallocate", summary: "Deallocates a specific virtual machine in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/deallocate", operationId: "VirtualMachineScaleSetVMs_Deallocate" },
  { name: "virtual_machine_scale_set_vms_get_instance_view", summary: "Gets the status of a virtual machine from a VM scale set.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/instanceView", operationId: "VirtualMachineScaleSetVMs_GetInstanceView" },
  { name: "virtual_machine_scale_set_vms_power_off", summary: "Powers off a virtual machine in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/poweroff", operationId: "VirtualMachineScaleSetVMs_PowerOff" },
  { name: "virtual_machine_scale_set_vms_reimage", summary: "Reimages a specific virtual machine in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimage", operationId: "VirtualMachineScaleSetVMs_Reimage" },
  { name: "virtual_machine_scale_set_vms_reimage_all", summary: "Reimages all the disks in a VM scale set instance.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimageall", operationId: "VirtualMachineScaleSetVMs_ReimageAll" },
  { name: "virtual_machine_scale_set_vms_restart", summary: "Restarts a virtual machine in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/restart", operationId: "VirtualMachineScaleSetVMs_Restart" },
  { name: "virtual_machine_scale_set_vms_start", summary: "Starts a virtual machine in a VM scale set.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/start", operationId: "VirtualMachineScaleSetVMs_Start" },
  { name: "virtual_machines_list", summary: "Lists all virtual machines in the specified resource group.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines", operationId: "VirtualMachines_List" },
  { name: "virtual_machines_create_or_update", summary: "Creates or updates a virtual machine.", method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", operationId: "VirtualMachines_CreateOrUpdate", body: "required" },
  { name: "virtual_machines_delete", summary: "Deletes a virtual machine.", method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", operationId: "VirtualMachines_Delete" },
  { name: "virtual_machines_get", summary: "Retrieves information about the model view or the instance view of a virtual machine.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", operationId: "VirtualMachines_Get", query: ["$expand"] },
  { name: "virtual_machines_capture", summary: "Captures the VM by copying virtual hard disks and outputs a template.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/capture", operationId: "VirtualMachines_Capture", body: "required" },
  { name: "virtual_machines_convert_to_managed_disks", summary: "Converts virtual machine disks from blob-based to managed disks.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/convertToManagedDisks", operationId: "VirtualMachines_ConvertToManagedDisks" },
  { name: "virtual_machines_deallocate", summary: "Shuts down the virtual machine and releases the compute resources.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/deallocate", operationId: "VirtualMachines_Deallocate" },
  { name: "virtual_machines_get_extensions", summary: "Gets all extensions of a virtual machine.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions", operationId: "VirtualMachines_GetExtensions", query: ["$expand"] },
  { name: "virtual_machine_extensions_delete", summary: "Deletes a virtual machine extension.", method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", operationId: "VirtualMachineExtensions_Delete" },
  { name: "virtual_machine_extensions_get", summary: "Gets a virtual machine extension.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", operationId: "VirtualMachineExtensions_Get", query: ["$expand"] },
  { name: "virtual_machine_extensions_update", summary: "Updates a virtual machine extension.", method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", operationId: "VirtualMachineExtensions_Update", body: "required" },
  { name: "virtual_machine_extensions_create_or_update", summary: "Creates or updates a virtual machine extension.", method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", operationId: "VirtualMachineExtensions_CreateOrUpdate", body: "required" },
  { name: "virtual_machines_generalize", summary: "Sets the state of the virtual machine to generalized.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/generalize", operationId: "VirtualMachines_Generalize" },
  { name: "virtual_machines_power_off", summary: "Powers off the virtual machine while keeping provisioned resources.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/powerOff", operationId: "VirtualMachines_PowerOff" },
  { name: "virtual_machines_redeploy", summary: "Shuts down the virtual machine, moves it to a new node and powers it back on.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/redeploy", operationId: "VirtualMachines_Redeploy" },
  { name: "virtual_machines_restart", summary: "Restarts the virtual machine.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/restart", operationId: "VirtualMachines_Restart" },
  { name: "virtual_machines_start", summary: "Starts the virtual machine.", method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/start", operationId: "VirtualMachines_Start" },
  { name: "virtual_machines_list_available_sizes", summary: "Lists available virtual machine sizes for resizing a virtual machine.", method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/vmSizes", operationId: "VirtualMachines_ListAvailableSizes" },
] as const satisfies readonly OperationMeta[];

/** The operationId union of every Compute endpoint. */
export type OperationId = (typeof OPERATIONS)[number]["operationId"];

/** 100% of the operations defined in the Compute OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Lookup of operation metadata by operationId. */
export const OPERATION_INDEX: ReadonlyMap<string, OperationMeta> = new Map(
  OPERATIONS.map((op) => [op.operationId, op])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Names of the `{placeholders}` contained in a path template. */
type PathParamNames<P extends string> = P extends `${string}{${infer K}}${infer Rest}`
  ? K | PathParamNames<Rest>
  : never;

/** Typed path parameters derived from a path template. */
export type PathParams<P extends string> = { readonly [K in PathParamNames<P>]: string };

/** One operation entry of {@link OPERATIONS}. */
export type ComputeOperation = (typeof OPERATIONS)[number];

/** The operation whose `operationId` is `Id`. */
export type OperationOf<Id extends OperationId> = Extract<ComputeOperation, { operationId: Id }>;

/** Request body typing: mandatory for operations that declare a required body. */
type BodyParam<O> = O extends { readonly body: "required" }
  ? { readonly body: unknown }
  : { readonly body?: unknown };

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Extra query parameters (`$filter`, `$top`, `$expand`, ...). */
  readonly query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  readonly body?: unknown;
  /** Caller cancellation signal. */
  readonly signal?: AbortSignal;
}

/** Fully typed parameters for one operation. */
export type CallParams<Id extends OperationId> = {
  readonly path: PathParams<OperationOf<Id>["path"]>;
} & CallOptions &
  BodyParam<OperationOf<Id>>;

/** Normalised HTTP response returned by every SDK call. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
  readonly requestUrl: string;
}

/** Resolves a bearer token for every attempt (OAuth refresh, single-flight, ...). */
export type TokenProvider = () => string | Promise<string>;

/** Constructor options for {@link ComputeClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-04-30-preview`. */
  apiVersion?: string;
  /** Static OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Dynamic bearer token source, resolved before every attempt. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum `Retry-After` honour, in milliseconds (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-04-30-preview";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 50;
const MAX_RETRY_AFTER_MS = 2_000;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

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

/** Error raised when the per-attempt or caller deadline elapses. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Error raised when the caller aborted the request. */
export class AbortError extends Error {
  constructor() {
    super("Request aborted by caller");
    this.name = "AbortError";
  }
}

/** Resolve after `ms`, rejecting as soon as `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new AbortError());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new AbortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === "..") {
    throw new Error("Path traversal segment rejected");
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

/**
 * Typed client for the Azure Compute Management API.
 *
 * @example
 * const client = new ComputeClient({ token: process.env.AZURE_TOKEN });
 * const sets = await client.request("AvailabilitySets_List", {
 *   path: { subscriptionId: "sub", resourceGroupName: "rg" },
 * });
 */
export class ComputeClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? MAX_RETRY_AFTER_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a URL for a known endpoint path, rejecting foreign origins. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation by its OpenAPI `operationId`. */
  async request<Id extends OperationId>(
    operationId: Id,
    params: CallParams<Id>
  ): Promise<ApiResponse> {
    const operation = OPERATION_INDEX.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const pathValues = params.path as Readonly<Record<string, string>>;
    const path = fillPath(operation.path, pathValues);
    const url = this.buildUrl(path, { ...params.query, "api-version": this.apiVersion });
    return this.send(operation.method, path, url, params.body, params.signal);
  }

  /** Execute one operation and return only its decoded payload. */
  async data<Id extends OperationId, T = unknown>(operationId: Id, params: CallParams<Id>): Promise<T> {
    const response = await this.request(operationId, params);
    return response.data as T;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider !== undefined) {
      return this.tokenProvider();
    }
    return this.token;
  }

  private async send(
    method: string,
    path: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<ApiResponse> {
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw new AbortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const bearer = await this.resolveToken();
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed, requestUrl: url.toString() };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof AbortError) {
          throw error;
        }
        if (signal?.aborted) {
          throw new AbortError();
        }
        lastError = error;
        if (timedOut) {
          lastError = new TimeoutError(this.timeoutMs);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), signal);
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = Number(header ?? "0");
    if (header !== null && Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, this.maxRetryAfterMs);
    }
    const dateMs = header === null ? Number.NaN : Date.parse(header);
    if (Number.isFinite(dateMs)) {
      return Math.max(0, Math.min(dateMs - Date.now(), this.maxRetryAfterMs));
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputeClient {
  return new ComputeClient(options);
}
