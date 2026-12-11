/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  ApiError,
  RETRYABLE_STATUS,
  fillPath,
  parseBody,
  pathParamNames,
  retryAfterDelay,
  sanitizeHeaderValue,
  sleep,
  type PathValue,
} from "./client.part";

export { ApiError, fillPath, pathParamNames, type PathValue } from "./client.part";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const SUB_COMPUTE = `${SUB}/providers/Microsoft.Compute`;
const RG = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute`;
const VMSS = `${RG}/virtualMachineScaleSets/{vmScaleSetName}`;
const VMSS_VM = `${VMSS}/virtualmachines/{instanceId}`;
const VM = `${RG}/virtualMachines/{vmName}`;
const LOCATION = `${SUB_COMPUTE}/locations/{location}`;
const IMAGE_VERSION = `${LOCATION}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions`;

/** Compact endpoint table: `[method, path, operationId]`. */
type EndpointRow = readonly [method: string, path: string, operationId: string];

const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.Compute/operations", "Operations_List"],
  ["GET", `${SUB_COMPUTE}/availabilitySets`, "AvailabilitySets_ListBySubscription"],
  ["GET", `${SUB_COMPUTE}/hostGroups`, "DedicatedHostGroups_ListBySubscription"],
  ["GET", `${SUB_COMPUTE}/images`, "Images_List"],
  ["POST", `${LOCATION}/logAnalytics/apiAccess/getRequestRateByInterval`, "LogAnalytics_ExportRequestRateByInterval"],
  ["POST", `${LOCATION}/logAnalytics/apiAccess/getThrottledRequests`, "LogAnalytics_ExportThrottledRequests"],
  ["GET", `${LOCATION}/publishers`, "VirtualMachineImages_ListPublishers"],
  [
    "GET",
    `${LOCATION}/publishers/{publisherName}/artifacttypes/vmextension/types`,
    "VirtualMachineExtensionImages_ListTypes",
  ],
  [
    "GET",
    `${LOCATION}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions`,
    "VirtualMachineExtensionImages_ListVersions",
  ],
  [
    "GET",
    `${LOCATION}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}`,
    "VirtualMachineExtensionImages_Get",
  ],
  ["GET", `${LOCATION}/publishers/{publisherName}/artifacttypes/vmimage/offers`, "VirtualMachineImages_ListOffers"],
  [
    "GET",
    `${LOCATION}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus`,
    "VirtualMachineImages_ListSkus",
  ],
  ["GET", IMAGE_VERSION, "VirtualMachineImages_List"],
  ["GET", `${IMAGE_VERSION}/{version}`, "VirtualMachineImages_Get"],
  ["GET", `${LOCATION}/usages`, "Usage_List"],
  ["GET", `${LOCATION}/virtualMachines`, "VirtualMachines_ListByLocation"],
  ["GET", `${LOCATION}/vmSizes`, "VirtualMachineSizes_List"],
  ["GET", `${SUB_COMPUTE}/proximityPlacementGroups`, "ProximityPlacementGroups_ListBySubscription"],
  ["GET", `${SUB_COMPUTE}/virtualMachineScaleSets`, "VirtualMachineScaleSets_ListAll"],
  ["GET", `${SUB_COMPUTE}/virtualMachines`, "VirtualMachines_ListAll"],
  ["GET", `${RG}/availabilitySets`, "AvailabilitySets_List"],
  ["DELETE", `${RG}/availabilitySets/{availabilitySetName}`, "AvailabilitySets_Delete"],
  ["GET", `${RG}/availabilitySets/{availabilitySetName}`, "AvailabilitySets_Get"],
  ["PATCH", `${RG}/availabilitySets/{availabilitySetName}`, "AvailabilitySets_Update"],
  ["PUT", `${RG}/availabilitySets/{availabilitySetName}`, "AvailabilitySets_CreateOrUpdate"],
  ["GET", `${RG}/availabilitySets/{availabilitySetName}/vmSizes`, "AvailabilitySets_ListAvailableSizes"],
  ["GET", `${RG}/hostGroups`, "DedicatedHostGroups_ListByResourceGroup"],
  ["DELETE", `${RG}/hostGroups/{hostGroupName}`, "DedicatedHostGroups_Delete"],
  ["GET", `${RG}/hostGroups/{hostGroupName}`, "DedicatedHostGroups_Get"],
  ["PATCH", `${RG}/hostGroups/{hostGroupName}`, "DedicatedHostGroups_Update"],
  ["PUT", `${RG}/hostGroups/{hostGroupName}`, "DedicatedHostGroups_CreateOrUpdate"],
  ["GET", `${RG}/hostGroups/{hostGroupName}/hosts`, "DedicatedHosts_ListByHostGroup"],
  ["DELETE", `${RG}/hostGroups/{hostGroupName}/hosts/{hostName}`, "DedicatedHosts_Delete"],
  ["GET", `${RG}/hostGroups/{hostGroupName}/hosts/{hostName}`, "DedicatedHosts_Get"],
  ["PATCH", `${RG}/hostGroups/{hostGroupName}/hosts/{hostName}`, "DedicatedHosts_Update"],
  ["PUT", `${RG}/hostGroups/{hostGroupName}/hosts/{hostName}`, "DedicatedHosts_CreateOrUpdate"],
  ["GET", `${RG}/images`, "Images_ListByResourceGroup"],
  ["DELETE", `${RG}/images/{imageName}`, "Images_Delete"],
  ["GET", `${RG}/images/{imageName}`, "Images_Get"],
  ["PATCH", `${RG}/images/{imageName}`, "Images_Update"],
  ["PUT", `${RG}/images/{imageName}`, "Images_CreateOrUpdate"],
  ["GET", `${RG}/proximityPlacementGroups`, "ProximityPlacementGroups_ListByResourceGroup"],
  ["DELETE", `${RG}/proximityPlacementGroups/{proximityPlacementGroupName}`, "ProximityPlacementGroups_Delete"],
  ["GET", `${RG}/proximityPlacementGroups/{proximityPlacementGroupName}`, "ProximityPlacementGroups_Get"],
  ["PATCH", `${RG}/proximityPlacementGroups/{proximityPlacementGroupName}`, "ProximityPlacementGroups_Update"],
  ["PUT", `${RG}/proximityPlacementGroups/{proximityPlacementGroupName}`, "ProximityPlacementGroups_CreateOrUpdate"],
  ["GET", `${RG}/virtualMachineScaleSets`, "VirtualMachineScaleSets_List"],
  [
    "GET",
    `${RG}/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines`,
    "VirtualMachineScaleSetVMs_List",
  ],
  ["DELETE", VMSS, "VirtualMachineScaleSets_Delete"],
  ["GET", VMSS, "VirtualMachineScaleSets_Get"],
  ["PATCH", VMSS, "VirtualMachineScaleSets_Update"],
  ["PUT", VMSS, "VirtualMachineScaleSets_CreateOrUpdate"],
  ["POST", `${VMSS}/convertToSinglePlacementGroup`, "VirtualMachineScaleSets_ConvertToSinglePlacementGroup"],
  ["POST", `${VMSS}/deallocate`, "VirtualMachineScaleSets_Deallocate"],
  ["POST", `${VMSS}/delete`, "VirtualMachineScaleSets_DeleteInstances"],
  ["POST", `${VMSS}/extensionRollingUpgrade`, "VirtualMachineScaleSetRollingUpgrades_StartExtensionUpgrade"],
  ["GET", `${VMSS}/extensions`, "VirtualMachineScaleSetExtensions_List"],
  ["DELETE", `${VMSS}/extensions/{vmssExtensionName}`, "VirtualMachineScaleSetExtensions_Delete"],
  ["GET", `${VMSS}/extensions/{vmssExtensionName}`, "VirtualMachineScaleSetExtensions_Get"],
  ["PUT", `${VMSS}/extensions/{vmssExtensionName}`, "VirtualMachineScaleSetExtensions_CreateOrUpdate"],
  [
    "POST",
    `${VMSS}/forceRecoveryServiceFabricPlatformUpdateDomainWalk`,
    "VirtualMachineScaleSets_ForceRecoveryServiceFabricPlatformUpdateDomainWalk",
  ],
  ["GET", `${VMSS}/instanceView`, "VirtualMachineScaleSets_GetInstanceView"],
  ["POST", `${VMSS}/manualupgrade`, "VirtualMachineScaleSets_UpdateInstances"],
  ["POST", `${VMSS}/osRollingUpgrade`, "VirtualMachineScaleSetRollingUpgrades_StartOSUpgrade"],
  ["GET", `${VMSS}/osUpgradeHistory`, "VirtualMachineScaleSets_GetOSUpgradeHistory"],
  ["POST", `${VMSS}/performMaintenance`, "VirtualMachineScaleSets_PerformMaintenance"],
  ["POST", `${VMSS}/poweroff`, "VirtualMachineScaleSets_PowerOff"],
  ["POST", `${VMSS}/redeploy`, "VirtualMachineScaleSets_Redeploy"],
  ["POST", `${VMSS}/reimage`, "VirtualMachineScaleSets_Reimage"],
  ["POST", `${VMSS}/reimageall`, "VirtualMachineScaleSets_ReimageAll"],
  ["POST", `${VMSS}/restart`, "VirtualMachineScaleSets_Restart"],
  ["POST", `${VMSS}/rollingUpgrades/cancel`, "VirtualMachineScaleSetRollingUpgrades_Cancel"],
  ["GET", `${VMSS}/rollingUpgrades/latest`, "VirtualMachineScaleSetRollingUpgrades_GetLatest"],
  ["GET", `${VMSS}/skus`, "VirtualMachineScaleSets_ListSkus"],
  ["POST", `${VMSS}/start`, "VirtualMachineScaleSets_Start"],
  ["DELETE", VMSS_VM, "VirtualMachineScaleSetVMs_Delete"],
  ["GET", VMSS_VM, "VirtualMachineScaleSetVMs_Get"],
  ["PUT", VMSS_VM, "VirtualMachineScaleSetVMs_Update"],
  ["POST", `${VMSS_VM}/deallocate`, "VirtualMachineScaleSetVMs_Deallocate"],
  ["GET", `${VMSS_VM}/instanceView`, "VirtualMachineScaleSetVMs_GetInstanceView"],
  ["POST", `${VMSS_VM}/performMaintenance`, "VirtualMachineScaleSetVMs_PerformMaintenance"],
  ["POST", `${VMSS_VM}/poweroff`, "VirtualMachineScaleSetVMs_PowerOff"],
  ["POST", `${VMSS_VM}/redeploy`, "VirtualMachineScaleSetVMs_Redeploy"],
  ["POST", `${VMSS_VM}/reimage`, "VirtualMachineScaleSetVMs_Reimage"],
  ["POST", `${VMSS_VM}/reimageall`, "VirtualMachineScaleSetVMs_ReimageAll"],
  ["POST", `${VMSS_VM}/restart`, "VirtualMachineScaleSetVMs_Restart"],
  ["POST", `${VMSS_VM}/start`, "VirtualMachineScaleSetVMs_Start"],
  ["GET", `${RG}/virtualMachines`, "VirtualMachines_List"],
  ["DELETE", VM, "VirtualMachines_Delete"],
  ["GET", VM, "VirtualMachines_Get"],
  ["PATCH", VM, "VirtualMachines_Update"],
  ["PUT", VM, "VirtualMachines_CreateOrUpdate"],
  ["POST", `${VM}/capture`, "VirtualMachines_Capture"],
  ["POST", `${VM}/convertToManagedDisks`, "VirtualMachines_ConvertToManagedDisks"],
  ["POST", `${VM}/deallocate`, "VirtualMachines_Deallocate"],
  ["GET", `${VM}/extensions`, "VirtualMachineExtensions_List"],
  ["DELETE", `${VM}/extensions/{vmExtensionName}`, "VirtualMachineExtensions_Delete"],
  ["GET", `${VM}/extensions/{vmExtensionName}`, "VirtualMachineExtensions_Get"],
  ["PATCH", `${VM}/extensions/{vmExtensionName}`, "VirtualMachineExtensions_Update"],
  ["PUT", `${VM}/extensions/{vmExtensionName}`, "VirtualMachineExtensions_CreateOrUpdate"],
  ["POST", `${VM}/generalize`, "VirtualMachines_Generalize"],
  ["GET", `${VM}/instanceView`, "VirtualMachines_InstanceView"],
  ["POST", `${VM}/performMaintenance`, "VirtualMachines_PerformMaintenance"],
  ["POST", `${VM}/powerOff`, "VirtualMachines_PowerOff"],
  ["POST", `${VM}/redeploy`, "VirtualMachines_Redeploy"],
  ["POST", `${VM}/reimage`, "VirtualMachines_Reimage"],
  ["POST", `${VM}/restart`, "VirtualMachines_Restart"],
  ["POST", `${VM}/start`, "VirtualMachines_Start"],
  ["GET", `${VM}/vmSizes`, "VirtualMachines_ListAvailableSizes"],
];

/** 100% of the operations defined in the Compute OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call parameters accepted by {@link ComputeClient.request}. */
export interface RequestOptions {
  readonly pathParams?: Readonly<Record<string, PathValue>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link ComputeClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-03-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Raw response returned by the internal transport. */
export interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-03-01";

/**
 * Typed client for the Azure Compute management API.
 *
 * @example
 * const client = new ComputeClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class ComputeClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an arbitrary OpenAPI operation by method and path template. */
  async request(method: string, template: string, options: RequestOptions = {}): Promise<RawResponse> {
    const path = fillPath(template, options.pathParams ?? {});
    return this.sendRaw(method, path, options);
  }

  /** Execute an operation selected by its OpenAPI `operationId`. */
  async callOperation(operationId: string, options: RequestOptions = {}): Promise<RawResponse> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request(endpoint.method, endpoint.path, options);
  }

  /** `GET /providers/Microsoft.Compute/operations` - list compute operations. */
  async listOperations(): Promise<{ value?: readonly unknown[] }> {
    const result = await this.request("GET", "/providers/Microsoft.Compute/operations");
    return result.data as { value?: readonly unknown[] };
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines`. */
  async listVirtualMachines(subscriptionId: string): Promise<{ value?: readonly unknown[]; nextLink?: string }> {
    const result = await this.request("GET", `${SUB_COMPUTE}/virtualMachines`, { pathParams: { subscriptionId } });
    return result.data as { value?: readonly unknown[]; nextLink?: string };
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines`. */
  async listVirtualMachinesInResourceGroup(
    subscriptionId: string,
    resourceGroupName: string
  ): Promise<{ value?: readonly unknown[]; nextLink?: string }> {
    const result = await this.request("GET", `${RG}/virtualMachines`, {
      pathParams: { subscriptionId, resourceGroupName },
    });
    return result.data as { value?: readonly unknown[]; nextLink?: string };
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}`. */
  async getVirtualMachine(
    subscriptionId: string,
    resourceGroupName: string,
    vmName: string
  ): Promise<Record<string, unknown>> {
    const result = await this.request("GET", VM, { pathParams: { subscriptionId, resourceGroupName, vmName } });
    return result.data as Record<string, unknown>;
  }

  /** `POST .../virtualMachines/{vmName}/deallocate` - release compute resources. */
  async deallocateVirtualMachine(
    subscriptionId: string,
    resourceGroupName: string,
    vmName: string
  ): Promise<RawResponse> {
    return this.request("POST", `${VM}/deallocate`, { pathParams: { subscriptionId, resourceGroupName, vmName } });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages`. */
  async listUsages(
    subscriptionId: string,
    location: string
  ): Promise<{ value?: readonly unknown[]; nextLink?: string }> {
    const result = await this.request("GET", `${LOCATION}/usages`, { pathParams: { subscriptionId, location } });
    return result.data as { value?: readonly unknown[]; nextLink?: string };
  }

  private async sendRaw(method: string, path: string, options: RequestOptions): Promise<RawResponse> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return {
            status: response.status,
            headers: response.headers,
            data: parseBody(text, response.headers.get("Content-Type")),
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryAfterDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          text.length === 0 ? undefined : text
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
}

/** Convenience factory mirroring `new ComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputeClient {
  return new ComputeClient(options);
}
