/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type { OperationId } from "./operations";

export type { OperationId } from "./operations";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: OperationId;
}

/** Path prefixes shared by many Azure Compute operations (keeps the route table small). */
const TOKENS: Record<string, string> = {
  $: "/subscriptions/{subscriptionId}",
  "@": "/resourceGroups/{resourceGroupName}",
  "#": "/providers/Microsoft.Compute",
  "^": "/locations/{location}",
  "%": "/virtualMachineScaleSets/{vmScaleSetName}",
  "&": "/virtualMachines/{vmName}",
};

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

type Row = readonly [method: string, path: string, operationId: OperationId];

const OPS: readonly Row[] = TABLE.split("\n").map((line) => {
  const [method = "GET", template = "", operationId = ""] = line.split(" ");
  return [method, expand(template), operationId as OperationId] as const;
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
const RETRYABLE = new Set([429, 502, 503, 504]);
const BY_ID = new Map(OPS.map((row) => [row[2], row] as const));

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function parseBody(text: string, ok: boolean): unknown {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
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
    params: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + fillPath(pathTemplate, params).replace(/^\/?/, "/"));
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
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
    const entries = Object.entries(this.headers);
    for (const [, value] of entries) {
      if (/[\r\n]/.test(value)) {
        throw new Error("Invalid CRLF sequence in header value");
      }
    }
    const timeout = AbortSignal.timeout(this.timeoutMs);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers(entries);
      headers.set("Accept", "application/json");
      const init: RequestInit = {
        method,
        headers,
        signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
      };
      if (input.body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(input.body);
      }
      try {
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as Json;
        }
        if (!RETRYABLE.has(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? 0) * 1000;
        await sleep(retryAfter || this.baseDelayMs * (attempt + 1));
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      }
    }
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async call(operationId: OperationId, input: OperationInput = {}, options: RequestOptions = {}): Promise<Json> {
    const row = BY_ID.get(operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(row[0], row[1], input, options);
  }
}

/** Per-operation typed methods, each bound to one OpenAPI operation. */
export type ComputeApi = {
  readonly [K in OperationId]: (input?: OperationInput, options?: RequestOptions) => Promise<Json>;
};

/** Build one typed method per OpenAPI operation over a client. */
export function createComputeApi(client: ComputeClient = new ComputeClient()): ComputeApi {
  const api: Record<string, (input?: OperationInput, options?: RequestOptions) => Promise<Json>> = {};
  for (const { method, path, operationId } of SDK_ENDPOINTS) {
    api[operationId] = (input, options) => client.request(method, path, input, options);
  }
  return api as ComputeApi;
}

/** Convenience factory mirroring `new ComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputeClient {
  return new ComputeClient(options);
}
