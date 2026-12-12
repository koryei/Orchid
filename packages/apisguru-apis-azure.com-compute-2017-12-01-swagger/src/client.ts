/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2017-12-01-swagger`).
 *
 * Built only on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/providers/Microsoft.Compute/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/availabilitySets",
    operationId: "AvailabilitySets_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images",
    operationId: "Images_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/logAnalytics/apiAccess/getRequestRateByInterval",
    operationId: "LogAnalytics_ExportRequestRateByInterval",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/logAnalytics/apiAccess/getThrottledRequests",
    operationId: "LogAnalytics_ExportThrottledRequests",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers",
    operationId: "VirtualMachineImages_ListPublishers",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types",
    operationId: "VirtualMachineExtensionImages_ListTypes",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions",
    operationId: "VirtualMachineExtensionImages_ListVersions",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}",
    operationId: "VirtualMachineExtensionImages_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers",
    operationId: "VirtualMachineImages_ListOffers",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus",
    operationId: "VirtualMachineImages_ListSkus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions",
    operationId: "VirtualMachineImages_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}",
    operationId: "VirtualMachineImages_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages",
    operationId: "Usage_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/virtualMachines",
    operationId: "VirtualMachines_ListByLocation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes",
    operationId: "VirtualMachineSizes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets",
    operationId: "VirtualMachineScaleSets_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines",
    operationId: "VirtualMachines_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets",
    operationId: "AvailabilitySets_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}",
    operationId: "AvailabilitySets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}",
    operationId: "AvailabilitySets_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}",
    operationId: "AvailabilitySets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}",
    operationId: "AvailabilitySets_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}/vmSizes",
    operationId: "AvailabilitySets_ListAvailableSizes",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images",
    operationId: "Images_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}",
    operationId: "Images_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}",
    operationId: "Images_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}",
    operationId: "Images_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images/{imageName}",
    operationId: "Images_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets",
    operationId: "VirtualMachineScaleSets_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines",
    operationId: "VirtualMachineScaleSetVMs_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}",
    operationId: "VirtualMachineScaleSets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}",
    operationId: "VirtualMachineScaleSets_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}",
    operationId: "VirtualMachineScaleSets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}",
    operationId: "VirtualMachineScaleSets_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/deallocate",
    operationId: "VirtualMachineScaleSets_Deallocate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/delete",
    operationId: "VirtualMachineScaleSets_DeleteInstances",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions",
    operationId: "VirtualMachineScaleSetExtensions_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}",
    operationId: "VirtualMachineScaleSetExtensions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}",
    operationId: "VirtualMachineScaleSetExtensions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}",
    operationId: "VirtualMachineScaleSetExtensions_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/forceRecoveryServiceFabricPlatformUpdateDomainWalk",
    operationId: "VirtualMachineScaleSets_ForceRecoveryServiceFabricPlatformUpdateDomainWalk",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/instanceView",
    operationId: "VirtualMachineScaleSets_GetInstanceView",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/manualupgrade",
    operationId: "VirtualMachineScaleSets_UpdateInstances",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/osRollingUpgrade",
    operationId: "VirtualMachineScaleSetRollingUpgrades_StartOSUpgrade",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/osUpgradeHistory",
    operationId: "VirtualMachineScaleSets_GetOSUpgradeHistory",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/performMaintenance",
    operationId: "VirtualMachineScaleSets_PerformMaintenance",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/poweroff",
    operationId: "VirtualMachineScaleSets_PowerOff",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/redeploy",
    operationId: "VirtualMachineScaleSets_Redeploy",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimage",
    operationId: "VirtualMachineScaleSets_Reimage",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimageall",
    operationId: "VirtualMachineScaleSets_ReimageAll",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/restart",
    operationId: "VirtualMachineScaleSets_Restart",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/rollingUpgrades/cancel",
    operationId: "VirtualMachineScaleSetRollingUpgrades_Cancel",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/rollingUpgrades/latest",
    operationId: "VirtualMachineScaleSetRollingUpgrades_GetLatest",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/skus",
    operationId: "VirtualMachineScaleSets_ListSkus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/start",
    operationId: "VirtualMachineScaleSets_Start",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}",
    operationId: "VirtualMachineScaleSetVMs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}",
    operationId: "VirtualMachineScaleSetVMs_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}",
    operationId: "VirtualMachineScaleSetVMs_Update",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/deallocate",
    operationId: "VirtualMachineScaleSetVMs_Deallocate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/instanceView",
    operationId: "VirtualMachineScaleSetVMs_GetInstanceView",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/performMaintenance",
    operationId: "VirtualMachineScaleSetVMs_PerformMaintenance",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/poweroff",
    operationId: "VirtualMachineScaleSetVMs_PowerOff",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/redeploy",
    operationId: "VirtualMachineScaleSetVMs_Redeploy",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimage",
    operationId: "VirtualMachineScaleSetVMs_Reimage",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimageall",
    operationId: "VirtualMachineScaleSetVMs_ReimageAll",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/restart",
    operationId: "VirtualMachineScaleSetVMs_Restart",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/start",
    operationId: "VirtualMachineScaleSetVMs_Start",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines",
    operationId: "VirtualMachines_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}",
    operationId: "VirtualMachines_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}",
    operationId: "VirtualMachines_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}",
    operationId: "VirtualMachines_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}",
    operationId: "VirtualMachines_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/capture",
    operationId: "VirtualMachines_Capture",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/convertToManagedDisks",
    operationId: "VirtualMachines_ConvertToManagedDisks",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/deallocate",
    operationId: "VirtualMachines_Deallocate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions",
    operationId: "VirtualMachines_GetExtensions",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}",
    operationId: "VirtualMachineExtensions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}",
    operationId: "VirtualMachineExtensions_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}",
    operationId: "VirtualMachineExtensions_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}",
    operationId: "VirtualMachineExtensions_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/generalize",
    operationId: "VirtualMachines_Generalize",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/instanceView",
    operationId: "VirtualMachines_InstanceView",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/performMaintenance",
    operationId: "VirtualMachines_PerformMaintenance",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/powerOff",
    operationId: "VirtualMachines_PowerOff",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/redeploy",
    operationId: "VirtualMachines_Redeploy",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/restart",
    operationId: "VirtualMachines_Restart",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/start",
    operationId: "VirtualMachines_Start",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/vmSizes",
    operationId: "VirtualMachines_ListAvailableSizes",
  },
] as const satisfies readonly EndpointSpec[];

/** Union of every OpenAPI `operationId` implemented by this SDK. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}` path parameters. */
  subscriptionId?: string;
  /** OAuth bearer token sent in the `Authorization` header. */
  token?: string;
  /** `api-version` query value, defaults to `2017-12-01`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Parameters accepted by {@link OrchidClient.call}. */
export interface CallParams {
  /** Values for `{placeholder}` segments of the path template. */
  path?: Record<string, string | number>;
  /** Query-string parameters (api-version is added automatically). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses, malformed payloads or rejected input. */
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

/** One page of an `x-ms-pageable` response. */
export interface Page<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const REDIRECT_STATUS = new Set<number>([301, 302, 303, 307, 308]);
const PATH_PLACEHOLDER = /\{(\w+)\}/g;
const MAX_NESTING_DEPTH = 64;
const MAX_QUERY_KEY_LENGTH = 256;
const MAX_QUERY_VALUE_LENGTH = 8192;
const MAX_PATH_VALUE_LENGTH = 1024;
const POLLUTED_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH_VALUE = /[\/\\\u0000-\u001f\u007f]/;
const INLINE_CREDENTIAL = /([a-z][a-z0-9+.-]*:\/\/)[^/?#\s@]+@/gi;
const BEARER_VALUE = /\b(bearer)\s+[A-Za-z0-9._~+/-]+=*/gi;
const SECRET_QUERY = /([?&](?:sig|code|access_token|refresh_token|id_token|token|key|api[-_]?key|password|secret)=)[^&#]*/gi;
const SENSITIVE_KEY = /token|secret|password|authorization|cookie|credential/i;

/** Path parameter names used by a path template, in order of appearance. */
export function pathParameterNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PLACEHOLDER)) {
    const name = match[1];
    if (typeof name === "string" && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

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

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function assertPathValue(name: string, value: string): string {
  if (value.length > MAX_PATH_VALUE_LENGTH) {
    throw new Error(`Invalid path parameter "${name}": value is too long`);
  }
  const decoded = decodeOnce(value);
  const segments = decoded.split(/[\/\\]/);
  const traversal = segments.some((part) => part === ".." || part === ".");
  if (UNSAFE_PATH_VALUE.test(value) || UNSAFE_PATH_VALUE.test(decoded) || traversal) {
    throw new Error(`Invalid path parameter "${name}": traversal or control characters are not allowed`);
  }
  return value;
}

function fillPath(template: string, values: Record<string, string | number>): string {
  const filled = template.replace(PATH_PLACEHOLDER, (match: string, name: string): string => {
    const value = values[name];
    if (value === undefined) {
      return match;
    }
    const raw = assertPathValue(name, String(value));
    return encodeURIComponent(raw);
  });
  const missing = pathParameterNames(filled);
  if (missing.length > 0) {
    throw new Error(`Missing path parameter(s): ${missing.join(", ")}`);
  }
  return filled;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertSafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_NESTING_DEPTH) {
    throw new Error("Input exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeKeys(item, depth + 1);
    }
    return;
  }
  if (!isRecord(value)) {
    return;
  }
  for (const key of Object.keys(value)) {
    if (POLLUTED_KEYS.has(key)) {
      throw new Error(`Unsafe property name rejected: ${key}`);
    }
    assertSafeKeys(value[key], depth + 1);
  }
}

function deepFreeze<T>(value: T, seen = new Set<object>()): T {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const nested of Object.values(value)) {
    deepFreeze(nested, seen);
  }
  return Object.freeze(value);
}

function serializeBody(body: unknown): string {
  assertSafeKeys(body);
  const payload = JSON.stringify(body);
  if (payload === undefined) {
    throw new Error("Request body is not JSON-serialisable");
  }
  return payload;
}

function sanitizeQuery(query: Record<string, QueryValue>): [string, string][] {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (POLLUTED_KEYS.has(key)) {
      throw new Error(`Unsafe query parameter name rejected: ${key}`);
    }
    if (key.length === 0 || key.length > MAX_QUERY_KEY_LENGTH || /[\u0000-\u001f\u007f]/.test(key)) {
      throw new Error("Invalid query parameter name");
    }
    const text = String(value);
    if (text.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error(`Query parameter "${key}" exceeds the maximum length`);
    }
    entries.push([key, text]);
  }
  return entries;
}

function redact(text: string): string {
  return text
    .replace(INLINE_CREDENTIAL, "$1[redacted]@")
    .replace(BEARER_VALUE, "$1 [redacted]")
    .replace(SECRET_QUERY, "$1[redacted]");
}

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return redact(raw);
}

function scrubBody(body: unknown): unknown {
  if (typeof body === "string") {
    return redact(body);
  }
  if (Array.isArray(body)) {
    return body.map((item) => scrubBody(item));
  }
  if (!isRecord(body)) {
    return body;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    out[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : scrubBody(value);
  }
  return out;
}

function assertSameOrigin(url: URL, origin: string): void {
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/**
 * Typed client for the Azure Compute Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID, token });
 * const vms = await client.call("VirtualMachines_List", { path: { resourceGroupName: "rg" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly origin: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = deepFreeze({ ...(options.headers ?? {}) });
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.origin = new URL(this.baseUrl).origin;
  }

  /** Operations implemented by this client, optionally filtered by HTTP method. */
  endpoints(method?: string): readonly EndpointSpec[] {
    if (method === undefined) {
      return SDK_ENDPOINTS;
    }
    const wanted = method.toUpperCase();
    return SDK_ENDPOINTS.filter((endpoint) => endpoint.method === wanted);
  }

  /** Look up one operation by its OpenAPI `operationId`. */
  endpoint(operationId: OperationId): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${String(operationId)}`);
    }
    return found;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, params: CallParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const values: Record<string, string | number> = { ...(params.path ?? {}) };
    if (values.subscriptionId === undefined && this.subscriptionId !== undefined) {
      values.subscriptionId = this.subscriptionId;
    }
    const relative = pathTemplate.startsWith("/") ? pathTemplate : `/${pathTemplate}`;
    const url = new URL(`${base}${fillPath(relative, values)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    assertSameOrigin(url, this.origin);
    if (url.searchParams.get("api-version") === null) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    for (const [key, value] of sanitizeQuery(params.query ?? {})) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Execute one OpenAPI operation by `operationId`. */
  async call<T = unknown>(operationId: OperationId, params: CallParams = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params);
  }

  /** Execute a raw operation descriptor (useful for re-exports and tests). */
  async invoke<T = unknown>(endpoint: EndpointSpec, params: CallParams = {}): Promise<T> {
    return this.request<T>(endpoint.method, endpoint.path, params);
  }

  /** Follow every `nextLink` of a pageable operation, yielding each page. */
  async *pages<T>(operationId: OperationId, params: CallParams = {}): AsyncGenerator<readonly T[]> {
    let page = await this.call<Page<T>>(operationId, params);
    yield page.value ?? [];
    while (typeof page.nextLink === "string" && page.nextLink.length > 0) {
      page = await this.fetchAbsolute<Page<T>>(page.nextLink);
      yield page.value ?? [];
    }
  }

  /** Follow every `nextLink` of a pageable operation, flattening all items. */
  async listAll<T>(operationId: OperationId, params: CallParams = {}): Promise<T[]> {
    const items: T[] = [];
    for await (const page of this.pages<T>(operationId, params)) {
      items.push(...page);
    }
    return items;
  }

  private async fetchAbsolute<T>(href: string): Promise<T> {
    const url = new URL(href);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    assertSameOrigin(url, this.origin);
    return this.send<T>("GET", url, undefined, undefined);
  }

  private async request<T>(method: string, pathTemplate: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(pathTemplate, params);
    return this.send<T>(method, url, params.body, params.signal);
  }

  private authHeaders(payload: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
    }
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async send<T>(method: string, url: URL, body: unknown, signal?: AbortSignal): Promise<T> {
    const payload = body === undefined ? undefined : serializeBody(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.authHeaders(payload),
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const reason = REDIRECT_STATUS.has(response.status) ? " (redirect refused)" : "";
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}${reason}`,
          response.status,
          scrubBody(parsed)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(errorMessage(error));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(errorMessage(lastError));
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
