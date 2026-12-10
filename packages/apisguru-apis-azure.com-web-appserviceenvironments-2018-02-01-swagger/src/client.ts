/**
 * Zero-dependency TypeScript SDK for the Azure App Service Environments
 * management API (`apisguru-apis-azure.com-web-appserviceenvironments-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments",
    operationId: "AppServiceEnvironments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments",
    operationId: "AppServiceEnvironments_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}",
    operationId: "AppServiceEnvironments_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}",
    operationId: "AppServiceEnvironments_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}",
    operationId: "AppServiceEnvironments_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}",
    operationId: "AppServiceEnvironments_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/capacities/compute",
    operationId: "AppServiceEnvironments_ListCapacities",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/capacities/virtualip",
    operationId: "AppServiceEnvironments_ListVips",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/changeVirtualNetwork",
    operationId: "AppServiceEnvironments_ChangeVnet",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/diagnostics",
    operationId: "AppServiceEnvironments_ListDiagnostics",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/diagnostics/{diagnosticsName}",
    operationId: "AppServiceEnvironments_GetDiagnosticsItem",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/inboundNetworkDependenciesEndpoints",
    operationId: "AppServiceEnvironments_GetInboundNetworkDependenciesEndpoints",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/metricdefinitions",
    operationId: "AppServiceEnvironments_ListMetricDefinitions",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/metrics",
    operationId: "AppServiceEnvironments_ListMetrics",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools",
    operationId: "AppServiceEnvironments_ListMultiRolePools",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default",
    operationId: "AppServiceEnvironments_GetMultiRolePool",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default",
    operationId: "AppServiceEnvironments_UpdateMultiRolePool",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default",
    operationId: "AppServiceEnvironments_CreateOrUpdateMultiRolePool",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/instances/{instance}/metricdefinitions",
    operationId: "AppServiceEnvironments_ListMultiRolePoolInstanceMetricDefinitions",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/instances/{instance}/metrics",
    operationId: "AppServiceEnvironments_ListMultiRolePoolInstanceMetrics",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/metricdefinitions",
    operationId: "AppServiceEnvironments_ListMultiRoleMetricDefinitions",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/metrics",
    operationId: "AppServiceEnvironments_ListMultiRoleMetrics",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/skus",
    operationId: "AppServiceEnvironments_ListMultiRolePoolSkus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/usages",
    operationId: "AppServiceEnvironments_ListMultiRoleUsages",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/operations",
    operationId: "AppServiceEnvironments_ListOperations",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/outboundNetworkDependenciesEndpoints",
    operationId: "AppServiceEnvironments_GetOutboundNetworkDependenciesEndpoints",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/reboot",
    operationId: "AppServiceEnvironments_Reboot",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/resume",
    operationId: "AppServiceEnvironments_Resume",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/serverfarms",
    operationId: "AppServiceEnvironments_ListAppServicePlans",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/sites",
    operationId: "AppServiceEnvironments_ListWebApps",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/suspend",
    operationId: "AppServiceEnvironments_Suspend",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/usages",
    operationId: "AppServiceEnvironments_ListUsages",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools",
    operationId: "AppServiceEnvironments_ListWorkerPools",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}",
    operationId: "AppServiceEnvironments_GetWorkerPool",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}",
    operationId: "AppServiceEnvironments_UpdateWorkerPool",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}",
    operationId: "AppServiceEnvironments_CreateOrUpdateWorkerPool",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/instances/{instance}/metricdefinitions",
    operationId: "AppServiceEnvironments_ListWorkerPoolInstanceMetricDefinitions",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/instances/{instance}/metrics",
    operationId: "AppServiceEnvironments_ListWorkerPoolInstanceMetrics",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/metricdefinitions",
    operationId: "AppServiceEnvironments_ListWebWorkerMetricDefinitions",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/metrics",
    operationId: "AppServiceEnvironments_ListWebWorkerMetrics",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/skus",
    operationId: "AppServiceEnvironments_ListWorkerPoolSkus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/usages",
    operationId: "AppServiceEnvironments_ListWebWorkerUsages",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Worker compute mode of an App Service Environment. */
export type ComputeModeOptions = "Shared" | "Dedicated" | "Dynamic";

/** Provisioning state of an App Service Environment. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled" | "InProgress" | "Deleting";

/** Current status of an App Service Environment. */
export type HostingEnvironmentStatus = "Preparing" | "Ready" | "Scaling" | "Deleting";

/** Internal load-balancing mode of an App Service Environment. */
export type InternalLoadBalancingMode = "None" | "Web" | "Publishing";

/** Long-running operation status values. */
export type OperationStatus = "InProgress" | "Failed" | "Succeeded" | "TimedOut" | "Created";

/** A page of resources returned by Azure Resource Manager listings. */
export interface ResourceCollection<T> {
  readonly nextLink?: string;
  readonly value: readonly T[];
}

/** Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Specification for using a Virtual Network. */
export interface VirtualNetworkProfile {
  readonly id?: string;
  readonly name?: string;
  readonly subnet?: string;
  readonly type?: string;
}

/** Worker pool of an App Service Environment. */
export interface WorkerPool {
  readonly computeMode?: ComputeModeOptions;
  readonly instanceNames?: readonly string[];
  readonly workerCount?: number;
  readonly workerSize?: string;
  readonly workerSizeId?: number;
}

/** Description of a SKU for a scalable resource. */
export interface SkuDescription {
  readonly capacity?: number;
  readonly family?: string;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Worker pool ARM resource. */
export interface WorkerPoolResource extends Resource {
  readonly properties?: WorkerPool;
  readonly sku?: SkuDescription;
}

/** Collection of worker pools. */
export type WorkerPoolCollection = ResourceCollection<WorkerPoolResource>;

/** Description of an App Service Environment. */
export interface AppServiceEnvironmentProperties {
  readonly allowedMultiSizes?: string;
  readonly allowedWorkerSizes?: string;
  readonly apiManagementAccountId?: string;
  readonly clusterSettings?: readonly { readonly name?: string; readonly value?: string }[];
  readonly databaseEdition?: string;
  readonly databaseServiceObjective?: string;
  readonly defaultFrontEndScaleFactor?: number;
  readonly dnsSuffix?: string;
  readonly dynamicCacheEnabled?: boolean;
  readonly environmentCapacities?: readonly StampCapacity[];
  readonly environmentIsHealthy?: boolean;
  readonly environmentStatus?: string;
  readonly frontEndScaleFactor?: number;
  readonly hasLinuxWorkers?: boolean;
  readonly internalLoadBalancingMode?: InternalLoadBalancingMode;
  readonly ipsslAddressCount?: number;
  readonly lastAction?: string;
  readonly lastActionResult?: string;
  readonly location?: string;
  readonly maximumNumberOfMachines?: number;
  readonly multiRoleCount?: number;
  readonly multiSize?: string;
  readonly name?: string;
  readonly networkAccessControlList?: readonly NetworkAccessControlEntry[];
  readonly provisioningState?: ProvisioningState;
  readonly resourceGroup?: string;
  readonly sslCertKeyVaultId?: string;
  readonly sslCertKeyVaultSecretName?: string;
  readonly status?: HostingEnvironmentStatus;
  readonly subscriptionId?: string;
  readonly suspended?: boolean;
  readonly upgradeDomains?: number;
  readonly userWhitelistedIpRanges?: readonly string[];
  readonly vipMappings?: readonly VirtualIPMapping[];
  readonly virtualNetwork?: VirtualNetworkProfile;
  readonly vnetName?: string;
  readonly vnetResourceGroupName?: string;
  readonly vnetSubnetName?: string;
  readonly workerPools?: readonly WorkerPool[];
}

/** ARM resource for an App Service Environment. */
export interface AppServiceEnvironmentResource extends Resource {
  readonly properties?: AppServiceEnvironmentProperties;
}

/** Patch resource for an App Service Environment. */
export interface AppServiceEnvironmentPatchResource extends Resource {
  readonly properties?: AppServiceEnvironmentProperties;
}

/** Collection of App Service Environments. */
export type AppServiceEnvironmentCollection = ResourceCollection<AppServiceEnvironmentResource>;

/** Stamp capacity information. */
export interface StampCapacity {
  readonly availableCapacity?: number;
  readonly computeMode?: ComputeModeOptions;
  readonly excludeFromCapacityAllocation?: boolean;
  readonly isApplicableForAllComputeModes?: boolean;
  readonly isLinux?: boolean;
  readonly name?: string;
  readonly siteMode?: string;
  readonly totalCapacity?: number;
  readonly unit?: string;
  readonly workerSize?: string;
  readonly workerSizeId?: number;
}

/** Collection of stamp capacities. */
export type StampCapacityCollection = ResourceCollection<StampCapacity>;

/** Virtual IP mapping. */
export interface VirtualIPMapping {
  readonly inUse?: boolean;
  readonly internalHttpPort?: number;
  readonly internalHttpsPort?: number;
  readonly virtualIP?: string;
}

/** Describes main public IP address and any extra virtual IPs. */
export interface AddressResponse {
  readonly internalIpAddress?: string;
  readonly outboundIpAddresses?: readonly string[];
  readonly serviceIpAddress?: string;
  readonly vipMappings?: readonly VirtualIPMapping[];
}

/** Network access control entry. */
export interface NetworkAccessControlEntry {
  readonly action?: "Permit" | "Deny";
  readonly description?: string;
  readonly order?: number;
  readonly remoteSubnet?: string;
}

/** Diagnostics for an App Service Environment. */
export interface HostingEnvironmentDiagnostics {
  readonly diagnosicsOutput?: string;
  readonly name?: string;
}

/** An inbound network dependency endpoint. */
export interface InboundEnvironmentEndpoint {
  readonly description?: string;
  readonly endpoints?: readonly string[];
  readonly ports?: readonly string[];
}

/** Collection of inbound environment endpoints. */
export type InboundEnvironmentEndpointCollection = ResourceCollection<InboundEnvironmentEndpoint>;

/** Current TCP connectivity information for a single endpoint. */
export interface EndpointDetail {
  readonly ipAddress?: string;
  readonly isAccessable?: boolean;
  readonly latency?: number;
  readonly port?: number;
}

/** A domain name that a service is reached at. */
export interface EndpointDependency {
  readonly domainName?: string;
  readonly endpointDetails?: readonly EndpointDetail[];
}

/** Outbound endpoints for a common purpose. */
export interface OutboundEnvironmentEndpoint {
  readonly category?: string;
  readonly endpoints?: readonly EndpointDependency[];
}

/** Collection of outbound environment endpoints. */
export type OutboundEnvironmentEndpointCollection = ResourceCollection<OutboundEnvironmentEndpoint>;

/** Metric availability and retention. */
export interface MetricAvailabilily {
  readonly retention?: string;
  readonly timeGrain?: string;
}

/** Metadata for a metric. */
export interface MetricDefinition extends Resource {
  readonly properties?: {
    readonly displayName?: string;
    readonly metricAvailabilities?: readonly MetricAvailabilily[];
    readonly primaryAggregationType?: string;
    readonly unit?: string;
  };
}

/** Resource metric property pair. */
export interface ResourceMetricProperty {
  readonly key?: string;
  readonly value?: string;
}

/** Value of a resource metric. */
export interface ResourceMetricValue {
  readonly average?: number;
  readonly count?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly properties?: readonly ResourceMetricProperty[];
  readonly timestamp?: string;
  readonly total?: number;
}

/** Name of a metric for any resource. */
export interface ResourceMetricName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Object representing a metric for any resource. */
export interface ResourceMetric {
  readonly endTime?: string;
  readonly id?: string;
  readonly metricValues?: readonly ResourceMetricValue[];
  readonly name?: ResourceMetricName;
  readonly properties?: readonly ResourceMetricProperty[];
  readonly resourceId?: string;
  readonly startTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
}

/** Collection of metric responses. */
export type ResourceMetricCollection = ResourceCollection<ResourceMetric>;

/** SKU discovery information. */
export interface SkuInfo {
  readonly capacity?: {
    readonly default?: number;
    readonly maximum?: number;
    readonly minimum?: number;
    readonly scaleType?: string;
  };
  readonly resourceType?: string;
  readonly sku?: SkuDescription;
}

/** Collection of SKU information. */
export type SkuInfoCollection = ResourceCollection<SkuInfo>;

/** Usage of a quota resource. */
export interface Usage extends Resource {
  readonly properties?: {
    readonly computeMode?: ComputeModeOptions;
    readonly currentValue?: number;
    readonly displayName?: string;
    readonly limit?: number;
    readonly nextResetTime?: string;
    readonly resourceName?: string;
    readonly siteMode?: string;
    readonly unit?: string;
  };
}

/** Collection of usages. */
export type UsageCollection = ResourceCollection<Usage>;

/** An operation on a resource. */
export interface Operation {
  readonly createdTime?: string;
  readonly errors?: readonly ErrorEntity[];
  readonly expirationTime?: string;
  readonly geoMasterOperationId?: string;
  readonly id?: string;
  readonly modifiedTime?: string;
  readonly name?: string;
  readonly status?: OperationStatus;
}

/** Body of an error response returned from the API. */
export interface ErrorEntity {
  readonly code?: string;
  readonly extendedCode?: string;
  readonly innerErrors?: readonly ErrorEntity[];
  readonly message?: string;
  readonly messageTemplate?: string;
  readonly parameters?: readonly string[];
}

/** App Service error response. */
export interface ErrorResponse {
  readonly error?: ErrorEntity;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Default subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one App Service Environment. */
export interface EnvironmentParams {
  readonly resourceGroupName: string;
  readonly name: string;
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
const DEFAULT_API_VERSION = "2018-02-01";
const RESOURCE_GROUP_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments";
const ENVIRONMENT_BASE = `${RESOURCE_GROUP_BASE}/{name}`;
const MULTI_ROLE_BASE = `${ENVIRONMENT_BASE}/multiRolePools/default`;
const WORKER_POOL_BASE = `${ENVIRONMENT_BASE}/workerPools/{workerPoolName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([408, 425, 429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  const lower = raw.toLowerCase();
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("\u0000") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Parse `Retry-After` (delta seconds or HTTP date) into milliseconds. */
function parseRetryAfter(header: string | null): number | null {
  if (header === null) {
    return null;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - Date.now());
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

/**
 * Typed client for the Azure App Service Environments management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const environments = await client.listEnvironments();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const provided = pathParams[key];
      const value = provided === undefined && key === "subscriptionId" ? this.subscriptionId : provided;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments` */
  async listEnvironments(options: RequestOptions = {}): Promise<AppServiceEnvironmentCollection> {
    return this.request<AppServiceEnvironmentCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments",
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../hostingEnvironments` */
  async listByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentCollection> {
    return this.request<AppServiceEnvironmentCollection>(
      "GET",
      RESOURCE_GROUP_BASE,
      { resourceGroupName },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../hostingEnvironments/{name}` */
  async getEnvironment<T = AppServiceEnvironmentResource>(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      ENVIRONMENT_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../hostingEnvironments/{name}` */
  async createOrUpdateEnvironment(
    params: EnvironmentParams,
    body: AppServiceEnvironmentResource,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    return this.request<AppServiceEnvironmentResource>(
      "PUT",
      ENVIRONMENT_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../hostingEnvironments/{name}` */
  async updateEnvironment(
    params: EnvironmentParams,
    body: AppServiceEnvironmentPatchResource,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    return this.request<AppServiceEnvironmentResource>(
      "PATCH",
      ENVIRONMENT_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../hostingEnvironments/{name}` */
  async deleteEnvironment(
    params: EnvironmentParams,
    forceDelete?: boolean,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      ENVIRONMENT_BASE,
      { ...params },
      { forceDelete, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/capacities/compute` */
  async listCapacities(params: EnvironmentParams, options: RequestOptions = {}): Promise<StampCapacityCollection> {
    return this.request<StampCapacityCollection>(
      "GET",
      `${ENVIRONMENT_BASE}/capacities/compute`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/capacities/virtualip` */
  async listVips(params: EnvironmentParams, options: RequestOptions = {}): Promise<AddressResponse> {
    return this.request<AddressResponse>(
      "GET",
      `${ENVIRONMENT_BASE}/capacities/virtualip`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../{name}/changeVirtualNetwork` */
  async changeVnet(
    params: EnvironmentParams,
    body: VirtualNetworkProfile,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<Resource>> {
    return this.request<ResourceCollection<Resource>>(
      "POST",
      `${ENVIRONMENT_BASE}/changeVirtualNetwork`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../{name}/diagnostics` */
  async listDiagnostics(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<readonly HostingEnvironmentDiagnostics[]> {
    return this.request<readonly HostingEnvironmentDiagnostics[]>(
      "GET",
      `${ENVIRONMENT_BASE}/diagnostics`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/diagnostics/{diagnosticsName}` */
  async getDiagnosticsItem(
    params: EnvironmentParams & { readonly diagnosticsName: string },
    options: RequestOptions = {}
  ): Promise<HostingEnvironmentDiagnostics> {
    return this.request<HostingEnvironmentDiagnostics>(
      "GET",
      `${ENVIRONMENT_BASE}/diagnostics/{diagnosticsName}`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/inboundNetworkDependenciesEndpoints` */
  async getInboundNetworkDependenciesEndpoints(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<InboundEnvironmentEndpointCollection> {
    return this.request<InboundEnvironmentEndpointCollection>(
      "GET",
      `${ENVIRONMENT_BASE}/inboundNetworkDependenciesEndpoints`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/metricdefinitions` */
  async listMetricDefinitions(params: EnvironmentParams, options: RequestOptions = {}): Promise<MetricDefinition> {
    return this.request<MetricDefinition>(
      "GET",
      `${ENVIRONMENT_BASE}/metricdefinitions`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/metrics` */
  async listMetrics(
    params: EnvironmentParams,
    query: { readonly details?: boolean; readonly filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${ENVIRONMENT_BASE}/metrics`,
      { ...params },
      { details: query.details, $filter: query.filter, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/multiRolePools` */
  async listMultiRolePools(params: EnvironmentParams, options: RequestOptions = {}): Promise<WorkerPoolCollection> {
    return this.request<WorkerPoolCollection>(
      "GET",
      `${ENVIRONMENT_BASE}/multiRolePools`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default` */
  async getMultiRolePool(params: EnvironmentParams, options: RequestOptions = {}): Promise<WorkerPoolResource> {
    return this.request<WorkerPoolResource>(
      "GET",
      MULTI_ROLE_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../multiRolePools/default` */
  async createOrUpdateMultiRolePool(
    params: EnvironmentParams,
    body: WorkerPoolResource,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request<WorkerPoolResource>(
      "PUT",
      MULTI_ROLE_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../multiRolePools/default` */
  async updateMultiRolePool(
    params: EnvironmentParams,
    body: WorkerPoolResource,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request<WorkerPoolResource>(
      "PATCH",
      MULTI_ROLE_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../multiRolePools/default/instances/{instance}/metricdefinitions` */
  async listMultiRolePoolInstanceMetricDefinitions(
    params: EnvironmentParams & { readonly instance: string },
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${MULTI_ROLE_BASE}/instances/{instance}/metricdefinitions`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/instances/{instance}/metrics` */
  async listMultiRolePoolInstanceMetrics(
    params: EnvironmentParams & { readonly instance: string },
    query: { readonly details?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${MULTI_ROLE_BASE}/instances/{instance}/metrics`,
      { ...params },
      { details: query.details, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/metricdefinitions` */
  async listMultiRoleMetricDefinitions(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${MULTI_ROLE_BASE}/metricdefinitions`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/metrics` */
  async listMultiRoleMetrics(
    params: EnvironmentParams,
    query: {
      readonly startTime?: string;
      readonly endTime?: string;
      readonly timeGrain?: string;
      readonly details?: boolean;
      readonly filter?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${MULTI_ROLE_BASE}/metrics`,
      { ...params },
      {
        startTime: query.startTime,
        endTime: query.endTime,
        timeGrain: query.timeGrain,
        details: query.details,
        $filter: query.filter,
        "api-version": options.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/skus` */
  async listMultiRolePoolSkus(params: EnvironmentParams, options: RequestOptions = {}): Promise<SkuInfoCollection> {
    return this.request<SkuInfoCollection>(
      "GET",
      `${MULTI_ROLE_BASE}/skus`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/usages` */
  async listMultiRoleUsages(params: EnvironmentParams, options: RequestOptions = {}): Promise<UsageCollection> {
    return this.request<UsageCollection>(
      "GET",
      `${MULTI_ROLE_BASE}/usages`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/operations` */
  async listOperations(params: EnvironmentParams, options: RequestOptions = {}): Promise<readonly Operation[]> {
    return this.request<readonly Operation[]>(
      "GET",
      `${ENVIRONMENT_BASE}/operations`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/outboundNetworkDependenciesEndpoints` */
  async getOutboundNetworkDependenciesEndpoints(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<OutboundEnvironmentEndpointCollection> {
    return this.request<OutboundEnvironmentEndpointCollection>(
      "GET",
      `${ENVIRONMENT_BASE}/outboundNetworkDependenciesEndpoints`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../{name}/reboot` */
  async reboot(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${ENVIRONMENT_BASE}/reboot`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../{name}/resume` */
  async resume<T = ResourceCollection<Resource>>(params: EnvironmentParams, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(
      "POST",
      `${ENVIRONMENT_BASE}/resume`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../{name}/suspend` */
  async suspend<T = ResourceCollection<Resource>>(params: EnvironmentParams, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(
      "POST",
      `${ENVIRONMENT_BASE}/suspend`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/serverfarms` */
  async listAppServicePlans(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<Resource>> {
    return this.request<ResourceCollection<Resource>>(
      "GET",
      `${ENVIRONMENT_BASE}/serverfarms`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/sites` */
  async listWebApps(
    params: EnvironmentParams,
    propertiesToInclude?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<Resource>> {
    return this.request<ResourceCollection<Resource>>(
      "GET",
      `${ENVIRONMENT_BASE}/sites`,
      { ...params },
      { propertiesToInclude, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/usages` */
  async listUsages(
    params: EnvironmentParams,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<Usage>> {
    return this.request<ResourceCollection<Usage>>(
      "GET",
      `${ENVIRONMENT_BASE}/usages`,
      { ...params },
      { $filter: filter, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../{name}/workerPools` */
  async listWorkerPools(params: EnvironmentParams, options: RequestOptions = {}): Promise<WorkerPoolCollection> {
    return this.request<WorkerPoolCollection>(
      "GET",
      `${ENVIRONMENT_BASE}/workerPools`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}` */
  async getWorkerPool(
    params: EnvironmentParams & { readonly workerPoolName: string },
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request<WorkerPoolResource>(
      "GET",
      WORKER_POOL_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../workerPools/{workerPoolName}` */
  async createOrUpdateWorkerPool(
    params: EnvironmentParams & { readonly workerPoolName: string },
    body: WorkerPoolResource,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request<WorkerPoolResource>(
      "PUT",
      WORKER_POOL_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../workerPools/{workerPoolName}` */
  async updateWorkerPool(
    params: EnvironmentParams & { readonly workerPoolName: string },
    body: WorkerPoolResource,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request<WorkerPoolResource>(
      "PATCH",
      WORKER_POOL_BASE,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/instances/{instance}/metricdefinitions` */
  async listWorkerPoolInstanceMetricDefinitions(
    params: EnvironmentParams & { readonly workerPoolName: string; readonly instance: string },
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${WORKER_POOL_BASE}/instances/{instance}/metricdefinitions`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/instances/{instance}/metrics` */
  async listWorkerPoolInstanceMetrics(
    params: EnvironmentParams & { readonly workerPoolName: string; readonly instance: string },
    query: { readonly details?: boolean; readonly filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${WORKER_POOL_BASE}/instances/{instance}/metrics`,
      { ...params },
      { details: query.details, $filter: query.filter, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/metricdefinitions` */
  async listWebWorkerMetricDefinitions(
    params: EnvironmentParams & { readonly workerPoolName: string },
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${WORKER_POOL_BASE}/metricdefinitions`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/metrics` */
  async listWebWorkerMetrics(
    params: EnvironmentParams & { readonly workerPoolName: string },
    query: { readonly details?: boolean; readonly filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ResourceMetricCollection> {
    return this.request<ResourceMetricCollection>(
      "GET",
      `${WORKER_POOL_BASE}/metrics`,
      { ...params },
      { details: query.details, $filter: query.filter, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/skus` */
  async listWorkerPoolSkus(
    params: EnvironmentParams & { readonly workerPoolName: string },
    options: RequestOptions = {}
  ): Promise<SkuInfoCollection> {
    return this.request<SkuInfoCollection>(
      "GET",
      `${WORKER_POOL_BASE}/skus`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/usages` */
  async listWebWorkerUsages(
    params: EnvironmentParams & { readonly workerPoolName: string },
    options: RequestOptions = {}
  ): Promise<UsageCollection> {
    return this.request<UsageCollection>(
      "GET",
      `${WORKER_POOL_BASE}/usages`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * Resolve the bearer token. Concurrent callers share one in-flight refresh so
   * a rotating OAuth token is only fetched once per race window.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.tokenInFlight) {
      return this.tokenInFlight;
    }
    const provider = this.accessToken;
    const pending = (async () => provider())();
    this.tokenInFlight = pending;
    try {
      return await pending;
    } finally {
      this.tokenInFlight = null;
    }
  }

  private delayFor(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error(`Request aborted: ${method} ${pathTemplate}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return parseBody(text, true, response.status) as T;
        }
        const parsed = parseBody(text, false, response.status);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter ?? this.delayFor(attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (!timedOut && options.signal?.aborted) {
          throw new Error(`Request aborted: ${method} ${pathTemplate}`);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.delayFor(attempt));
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
