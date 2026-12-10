/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management Client
 * (`apisguru-apis-azure.com-compute-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Default API root taken from the OpenAPI `servers` entry. */
export const API_BASE_URL = "https://management.azure.com";

/** Default `api-version` query value. */
export const API_VERSION = "2018-06-01";

/** HTTP verbs used by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One declared query parameter of an operation. */
export interface QueryParamSpec {
  readonly name: string;
  readonly type: "string" | "integer";
  readonly required?: boolean;
}

/** One OpenAPI operation exposed by this SDK. */
export interface OperationSpec {
  readonly operationId: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly query?: readonly QueryParamSpec[];
  readonly body?: boolean;
}

/** One OpenAPI operation exposed by this SDK (public manifest shape). */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FILTER: QueryParamSpec = { name: "$filter", type: "string" };
const TOP: QueryParamSpec = { name: "$top", type: "integer" };
const ORDERBY: QueryParamSpec = { name: "$orderby", type: "string" };
const EXPAND: QueryParamSpec = { name: "$expand", type: "string" };
const SELECT: QueryParamSpec = { name: "$select", type: "string" };

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const COMPUTE = "/providers/Microsoft.Compute";
const RG_COMPUTE = `${RG}${COMPUTE}`;

/** Every operation defined in the OpenAPI document. */
export const OPERATIONS: readonly OperationSpec[] = [
  { operationId: "Operations_List", method: "GET", path: `${COMPUTE}/operations` },
  { operationId: "AvailabilitySets_ListBySubscription", method: "GET", path: `${SUB}${COMPUTE}/availabilitySets`, query: [EXPAND] },
  { operationId: "Images_List", method: "GET", path: `${SUB}${COMPUTE}/images` },
  { operationId: "LogAnalytics_ExportRequestRateByInterval", method: "POST", path: `${SUB}${COMPUTE}/locations/{location}/logAnalytics/apiAccess/getRequestRateByInterval`, body: true },
  { operationId: "LogAnalytics_ExportThrottledRequests", method: "POST", path: `${SUB}${COMPUTE}/locations/{location}/logAnalytics/apiAccess/getThrottledRequests`, body: true },
  { operationId: "VirtualMachineImages_ListPublishers", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/publishers` },
  { operationId: "VirtualMachineExtensionImages_ListTypes", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types` },
  { operationId: "VirtualMachineExtensionImages_ListVersions", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions`, query: [FILTER, TOP, ORDERBY] },
  { operationId: "VirtualMachineExtensionImages_Get", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}` },
  { operationId: "VirtualMachineImages_ListOffers", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers` },
  { operationId: "VirtualMachineImages_ListSkus", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus` },
  { operationId: "VirtualMachineImages_List", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions`, query: [FILTER, TOP, ORDERBY] },
  { operationId: "VirtualMachineImages_Get", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}` },
  { operationId: "Usage_List", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/usages` },
  { operationId: "VirtualMachines_ListByLocation", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/virtualMachines` },
  { operationId: "VirtualMachineSizes_List", method: "GET", path: `${SUB}${COMPUTE}/locations/{location}/vmSizes` },
  { operationId: "ProximityPlacementGroups_ListBySubscription", method: "GET", path: `${SUB}${COMPUTE}/proximityPlacementGroups` },
  { operationId: "VirtualMachineScaleSets_ListAll", method: "GET", path: `${SUB}${COMPUTE}/virtualMachineScaleSets` },
  { operationId: "VirtualMachines_ListAll", method: "GET", path: `${SUB}${COMPUTE}/virtualMachines` },
  { operationId: "AvailabilitySets_List", method: "GET", path: `${RG_COMPUTE}/availabilitySets` },
  { operationId: "AvailabilitySets_Delete", method: "DELETE", path: `${RG_COMPUTE}/availabilitySets/{availabilitySetName}` },
  { operationId: "AvailabilitySets_Get", method: "GET", path: `${RG_COMPUTE}/availabilitySets/{availabilitySetName}` },
  { operationId: "AvailabilitySets_Update", method: "PATCH", path: `${RG_COMPUTE}/availabilitySets/{availabilitySetName}`, body: true },
  { operationId: "AvailabilitySets_CreateOrUpdate", method: "PUT", path: `${RG_COMPUTE}/availabilitySets/{availabilitySetName}`, body: true },
  { operationId: "AvailabilitySets_ListAvailableSizes", method: "GET", path: `${RG_COMPUTE}/availabilitySets/{availabilitySetName}/vmSizes` },
  { operationId: "Images_ListByResourceGroup", method: "GET", path: `${RG_COMPUTE}/images` },
  { operationId: "Images_Delete", method: "DELETE", path: `${RG_COMPUTE}/images/{imageName}` },
  { operationId: "Images_Get", method: "GET", path: `${RG_COMPUTE}/images/{imageName}`, query: [EXPAND] },
  { operationId: "Images_Update", method: "PATCH", path: `${RG_COMPUTE}/images/{imageName}`, body: true },
  { operationId: "Images_CreateOrUpdate", method: "PUT", path: `${RG_COMPUTE}/images/{imageName}`, body: true },
  { operationId: "ProximityPlacementGroups_ListByResourceGroup", method: "GET", path: `${RG_COMPUTE}/proximityPlacementGroups` },
  { operationId: "ProximityPlacementGroups_Delete", method: "DELETE", path: `${RG_COMPUTE}/proximityPlacementGroups/{proximityPlacementGroupName}` },
  { operationId: "ProximityPlacementGroups_Get", method: "GET", path: `${RG_COMPUTE}/proximityPlacementGroups/{proximityPlacementGroupName}` },
  { operationId: "ProximityPlacementGroups_Update", method: "PATCH", path: `${RG_COMPUTE}/proximityPlacementGroups/{proximityPlacementGroupName}`, body: true },
  { operationId: "ProximityPlacementGroups_CreateOrUpdate", method: "PUT", path: `${RG_COMPUTE}/proximityPlacementGroups/{proximityPlacementGroupName}`, body: true },
  { operationId: "VirtualMachineScaleSets_List", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets` },
  { operationId: "VirtualMachineScaleSetVMs_List", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines`, query: [FILTER, SELECT, EXPAND] },
  { operationId: "VirtualMachineScaleSets_Delete", method: "DELETE", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}` },
  { operationId: "VirtualMachineScaleSets_Get", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}` },
  { operationId: "VirtualMachineScaleSets_Update", method: "PATCH", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}`, body: true },
  { operationId: "VirtualMachineScaleSets_CreateOrUpdate", method: "PUT", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}`, body: true },
  { operationId: "VirtualMachineScaleSets_Deallocate", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/deallocate`, body: true },
  { operationId: "VirtualMachineScaleSets_DeleteInstances", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/delete`, body: true },
  { operationId: "VirtualMachineScaleSetRollingUpgrades_StartExtensionUpgrade", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/extensionRollingUpgrade` },
  { operationId: "VirtualMachineScaleSetExtensions_List", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/extensions` },
  { operationId: "VirtualMachineScaleSetExtensions_Delete", method: "DELETE", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}` },
  { operationId: "VirtualMachineScaleSetExtensions_Get", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}`, query: [EXPAND] },
  { operationId: "VirtualMachineScaleSetExtensions_CreateOrUpdate", method: "PUT", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/extensions/{vmssExtensionName}`, body: true },
  { operationId: "VirtualMachineScaleSets_ForceRecoveryServiceFabricPlatformUpdateDomainWalk", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/forceRecoveryServiceFabricPlatformUpdateDomainWalk`, query: [{ name: "platformUpdateDomain", type: "integer", required: true }] },
  { operationId: "VirtualMachineScaleSets_GetInstanceView", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/instanceView` },
  { operationId: "VirtualMachineScaleSets_UpdateInstances", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/manualupgrade`, body: true },
  { operationId: "VirtualMachineScaleSetRollingUpgrades_StartOSUpgrade", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/osRollingUpgrade` },
  { operationId: "VirtualMachineScaleSets_GetOSUpgradeHistory", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/osUpgradeHistory` },
  { operationId: "VirtualMachineScaleSets_PerformMaintenance", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/performMaintenance`, body: true },
  { operationId: "VirtualMachineScaleSets_PowerOff", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/poweroff`, body: true },
  { operationId: "VirtualMachineScaleSets_Redeploy", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/redeploy`, body: true },
  { operationId: "VirtualMachineScaleSets_Reimage", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/reimage`, body: true },
  { operationId: "VirtualMachineScaleSets_ReimageAll", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/reimageall`, body: true },
  { operationId: "VirtualMachineScaleSets_Restart", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/restart`, body: true },
  { operationId: "VirtualMachineScaleSetRollingUpgrades_Cancel", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/rollingUpgrades/cancel` },
  { operationId: "VirtualMachineScaleSetRollingUpgrades_GetLatest", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/rollingUpgrades/latest` },
  { operationId: "VirtualMachineScaleSets_ListSkus", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/skus` },
  { operationId: "VirtualMachineScaleSets_Start", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/start`, body: true },
  { operationId: "VirtualMachineScaleSetVMs_Delete", method: "DELETE", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}` },
  { operationId: "VirtualMachineScaleSetVMs_Get", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}` },
  { operationId: "VirtualMachineScaleSetVMs_Update", method: "PUT", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}`, body: true },
  { operationId: "VirtualMachineScaleSetVMs_Deallocate", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/deallocate` },
  { operationId: "VirtualMachineScaleSetVMs_GetInstanceView", method: "GET", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/instanceView` },
  { operationId: "VirtualMachineScaleSetVMs_PerformMaintenance", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/performMaintenance` },
  { operationId: "VirtualMachineScaleSetVMs_PowerOff", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/poweroff` },
  { operationId: "VirtualMachineScaleSetVMs_Redeploy", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/redeploy` },
  { operationId: "VirtualMachineScaleSetVMs_Reimage", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimage`, body: true },
  { operationId: "VirtualMachineScaleSetVMs_ReimageAll", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimageall` },
  { operationId: "VirtualMachineScaleSetVMs_Restart", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/restart` },
  { operationId: "VirtualMachineScaleSetVMs_Start", method: "POST", path: `${RG_COMPUTE}/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/start` },
  { operationId: "VirtualMachines_List", method: "GET", path: `${RG_COMPUTE}/virtualMachines` },
  { operationId: "VirtualMachines_Delete", method: "DELETE", path: `${RG_COMPUTE}/virtualMachines/{vmName}` },
  { operationId: "VirtualMachines_Get", method: "GET", path: `${RG_COMPUTE}/virtualMachines/{vmName}`, query: [EXPAND] },
  { operationId: "VirtualMachines_Update", method: "PATCH", path: `${RG_COMPUTE}/virtualMachines/{vmName}`, body: true },
  { operationId: "VirtualMachines_CreateOrUpdate", method: "PUT", path: `${RG_COMPUTE}/virtualMachines/{vmName}`, body: true },
  { operationId: "VirtualMachines_Capture", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/capture`, body: true },
  { operationId: "VirtualMachines_ConvertToManagedDisks", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/convertToManagedDisks` },
  { operationId: "VirtualMachines_Deallocate", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/deallocate` },
  { operationId: "VirtualMachineExtensions_List", method: "GET", path: `${RG_COMPUTE}/virtualMachines/{vmName}/extensions`, query: [EXPAND] },
  { operationId: "VirtualMachineExtensions_Delete", method: "DELETE", path: `${RG_COMPUTE}/virtualMachines/{vmName}/extensions/{vmExtensionName}` },
  { operationId: "VirtualMachineExtensions_Get", method: "GET", path: `${RG_COMPUTE}/virtualMachines/{vmName}/extensions/{vmExtensionName}`, query: [EXPAND] },
  { operationId: "VirtualMachineExtensions_Update", method: "PATCH", path: `${RG_COMPUTE}/virtualMachines/{vmName}/extensions/{vmExtensionName}`, body: true },
  { operationId: "VirtualMachineExtensions_CreateOrUpdate", method: "PUT", path: `${RG_COMPUTE}/virtualMachines/{vmName}/extensions/{vmExtensionName}`, body: true },
  { operationId: "VirtualMachines_Generalize", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/generalize` },
  { operationId: "VirtualMachines_InstanceView", method: "GET", path: `${RG_COMPUTE}/virtualMachines/{vmName}/instanceView` },
  { operationId: "VirtualMachines_PerformMaintenance", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/performMaintenance` },
  { operationId: "VirtualMachines_PowerOff", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/powerOff` },
  { operationId: "VirtualMachines_Redeploy", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/redeploy` },
  { operationId: "VirtualMachines_Reimage", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/reimage`, body: true },
  { operationId: "VirtualMachines_Restart", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/restart` },
  { operationId: "VirtualMachines_Start", method: "POST", path: `${RG_COMPUTE}/virtualMachines/{vmName}/start` },
  { operationId: "VirtualMachines_ListAvailableSizes", method: "GET", path: `${RG_COMPUTE}/virtualMachines/{vmName}/vmSizes` },
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

const OPERATION_INDEX: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((op) => [op.operationId, op])
);

/** Look up an operation by its OpenAPI `operationId`. */
export function getOperation(operationId: string): OperationSpec | undefined {
  return OPERATION_INDEX.get(operationId);
}

/** Names of the `{param}` placeholders of a path template, in order. */
export function pathParamNames(template: string): string[] {
  return Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "");
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Argument bag accepted by {@link OrchidClient.invoke}. */
export interface InvokeInput {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function expandPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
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

/**
 * Typed client for the Azure Compute Management Client.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const vms = await client.invoke("VirtualMachines_List", {
 *   pathParams: { subscriptionId: "sub", resourceGroupName: "rg" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? API_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Invoke any operation of the OpenAPI document by `operationId`.
   *
   * Path placeholders are filled from `pathParams`, the `api-version` query
   * parameter defaults to the client version, and `body` is serialized as JSON.
   */
  async invoke<T = unknown>(
    operationId: string,
    input: InvokeInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const operation = getOperation(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = expandPath(operation.path, input.pathParams ?? {});
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion };
    for (const [key, value] of Object.entries(input.query ?? {})) {
      query[key] = value;
    }
    return this.request<T>(operation.method, path, query, input.body, options);
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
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
