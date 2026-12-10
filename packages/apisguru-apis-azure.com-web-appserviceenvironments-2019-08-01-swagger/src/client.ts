/**
 * Zero-dependency TypeScript SDK for the Azure App Service Environments API
 * (`apisguru-apis-azure.com-web-appserviceenvironments-2019-08-01-swagger`).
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
    operationId: "AppServiceEnvironments_GetVipInfo",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/metricdefinitions",
    operationId: "AppServiceEnvironments_ListMultiRoleMetricDefinitions",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/metricdefinitions",
    operationId: "AppServiceEnvironments_ListWebWorkerMetricDefinitions",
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

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** A page of resources returned by a list operation. */
export interface ResourceCollection<T> {
  value: T[];
  nextLink?: string;
}

/** Detailed error information returned by the App Service API. */
export interface ErrorEntity {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorEntity[];
  innererror?: string;
}

/** The App Service error envelope returned for failed requests. */
export interface AppServiceErrorResponse {
  error?: ErrorEntity;
}

/** Specification for using a Virtual Network. */
export interface VirtualNetworkProfile {
  id?: string;
  name?: string;
  subnet?: string;
  type?: string;
}

/** Worker pool of an App Service Environment. */
export interface WorkerPool {
  computeMode?: "Shared" | "Dedicated" | "Dynamic";
  instanceNames?: string[];
  workerCount?: number;
  workerSize?: string;
  workerSizeId?: number;
}

/** Description of a SKU for a scalable resource. */
export interface SkuDescription {
  capabilities?: { name?: string; reason?: string; value?: string }[];
  capacity?: number;
  family?: string;
  locations?: string[];
  name?: string;
  size?: string;
  tier?: string;
}

/** Description of an App Service Environment. */
export interface AppServiceEnvironment {
  allowedMultiSizes?: string;
  allowedWorkerSizes?: string;
  apiManagementAccountId?: string;
  clusterSettings?: { name?: string; value?: string }[];
  dnsSuffix?: string;
  dynamicCacheEnabled?: boolean;
  environmentIsHealthy?: boolean;
  environmentStatus?: string;
  frontEndScaleFactor?: number;
  hasLinuxWorkers?: boolean;
  internalLoadBalancingMode?: "None" | "Web" | "Publishing";
  ipsslAddressCount?: number;
  location?: string;
  maximumNumberOfMachines?: number;
  multiRoleCount?: number;
  multiSize?: string;
  name?: string;
  provisioningState?: string;
  resourceGroup?: string;
  sslCertKeyVaultId?: string;
  sslCertKeyVaultSecretName?: string;
  status?: string;
  subscriptionId?: string;
  suspended?: boolean;
  upgradeDomains?: number;
  userWhitelistedIpRanges?: string[];
  virtualNetwork?: VirtualNetworkProfile;
  vnetName?: string;
  vnetResourceGroupName?: string;
  vnetSubnetName?: string;
  workerPools?: WorkerPool[];
}

/** App Service Environment ARM resource. */
export interface AppServiceEnvironmentResource extends ArmResource {
  properties?: AppServiceEnvironment;
}

/** ARM resource for an App Service Environment patch operation. */
export interface AppServiceEnvironmentPatchResource extends ArmResource {
  properties?: AppServiceEnvironment;
}

/** Worker pool of an App Service Environment ARM resource. */
export interface WorkerPoolResource extends ArmResource {
  properties?: WorkerPool;
  sku?: SkuDescription;
}

/** Virtual IP mapping of an App Service Environment. */
export interface VirtualIPMapping {
  inUse?: boolean;
  internalHttpPort?: number;
  internalHttpsPort?: number;
  serviceName?: string;
  virtualIP?: string;
}

/** Describes main public IP address and any extra virtual IPs. */
export interface AddressResponse extends ArmResource {
  properties?: {
    internalIpAddress?: string;
    outboundIpAddresses?: string[];
    serviceIpAddress?: string;
    vipMappings?: VirtualIPMapping[];
  };
}

/** Diagnostics for an App Service Environment. */
export interface HostingEnvironmentDiagnostics {
  diagnosticsOutput?: string;
  name?: string;
}

/** An operation on a resource. */
export interface Operation {
  createdTime?: string;
  errors?: AppServiceErrorResponse[];
  expirationTime?: string;
  geoMasterOperationId?: string;
  id?: string;
  modifiedTime?: string;
  name?: string;
  status?: "InProgress" | "Failed" | "Succeeded" | "TimedOut" | "Created";
}

/** Stamp capacity information. */
export interface StampCapacity {
  availableCapacity?: number;
  computeMode?: "Shared" | "Dedicated" | "Dynamic";
  excludeFromCapacityAllocation?: boolean;
  isApplicableForAllComputeModes?: boolean;
  isLinux?: boolean;
  name?: string;
  siteMode?: string;
  totalCapacity?: number;
  unit?: string;
  workerSize?: string;
  workerSizeId?: number;
}

/** The IP Addresses and Ports that require inbound network access. */
export interface InboundEnvironmentEndpoint {
  description?: string;
  endpoints?: string[];
  ports?: string[];
}

/** Collection of inbound environment endpoints. */
export interface InboundEnvironmentEndpointCollection {
  value: InboundEnvironmentEndpoint[];
  nextLink?: string;
}

/** Current TCP connectivity information to a single endpoint. */
export interface EndpointDetail {
  ipAddress?: string;
  isAccessible?: boolean;
  latency?: number;
  port?: number;
}

/** A domain name that a service is reached at. */
export interface EndpointDependency {
  domainName?: string;
  endpointDetails?: EndpointDetail[];
}

/** Endpoints accessed for a common purpose requiring outbound access. */
export interface OutboundEnvironmentEndpoint {
  category?: string;
  endpoints?: EndpointDependency[];
}

/** Collection of outbound environment endpoints. */
export interface OutboundEnvironmentEndpointCollection {
  value: OutboundEnvironmentEndpoint[];
  nextLink?: string;
}

/** Metrics availability and retention. */
export interface ResourceMetricAvailability {
  retention?: string;
  timeGrain?: string;
}

/** Metadata for a resource metric. */
export interface ResourceMetricDefinition extends ArmResource {
  properties?: {
    metricAvailabilities?: ResourceMetricAvailability[];
    primaryAggregationType?: string;
    properties?: Record<string, string>;
    resourceUri?: string;
    unit?: string;
  };
}

/** SKU discovery information. */
export interface SkuInfo {
  capacity?: { default?: number; maximum?: number; minimum?: number; scaleType?: string };
  resourceType?: string;
  sku?: SkuDescription;
}

/** Usage of a quota resource. */
export interface Usage extends ArmResource {
  properties?: {
    computeMode?: string;
    currentValue?: number;
    displayName?: string;
    limit?: number;
    nextResetTime?: string;
    resourceName?: string;
    siteMode?: string;
    unit?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-08-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by list operations supporting paging. */
export interface PagingParams {
  subscriptionId?: string;
  skipToken?: string;
  top?: number;
}

/** Options accepted by `listUsages`. */
export interface ListUsagesParams {
  subscriptionId?: string;
  filter?: string;
  skipToken?: string;
}

/** Options accepted by `listWebApps`. */
export interface ListWebAppsParams {
  subscriptionId?: string;
  propertiesToInclude?: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure App Service Environments API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const envs = await client.list();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private environmentPath(sub: string, resourceGroupName: string, name: string): string {
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/Microsoft.Web/hostingEnvironments/${encodeSegment(name)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments` — list all App Service Environments. */
  async list(
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceCollection<AppServiceEnvironmentResource>> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<ResourceCollection<AppServiceEnvironmentResource>>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Web/hostingEnvironments`,
      { $top: params.top, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments` — list by resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceCollection<AppServiceEnvironmentResource>> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<ResourceCollection<AppServiceEnvironmentResource>>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/Microsoft.Web/hostingEnvironments`,
      { $top: params.top, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `DELETE .../hostingEnvironments/{name}` — delete an App Service Environment. */
  async delete(
    resourceGroupName: string,
    name: string,
    forceDelete?: boolean,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "DELETE",
      this.environmentPath(sub, resourceGroupName, name),
      { forceDelete },
      undefined,
      options
    );
  }

  /** `GET .../hostingEnvironments/{name}` — get the properties of an App Service Environment. */
  async get(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<AppServiceEnvironmentResource>(
      "GET",
      this.environmentPath(sub, resourceGroupName, name),
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../hostingEnvironments/{name}` — update an App Service Environment. */
  async update(
    resourceGroupName: string,
    name: string,
    body: AppServiceEnvironmentPatchResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<AppServiceEnvironmentResource>(
      "PATCH",
      this.environmentPath(sub, resourceGroupName, name),
      {},
      body,
      options
    );
  }

  /** `PUT .../hostingEnvironments/{name}` — create or update an App Service Environment. */
  async createOrUpdate(
    resourceGroupName: string,
    name: string,
    body: AppServiceEnvironmentResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AppServiceEnvironmentResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<AppServiceEnvironmentResource>(
      "PUT",
      this.environmentPath(sub, resourceGroupName, name),
      {},
      body,
      options
    );
  }

  /** `GET .../capacities/compute` — list worker capacities of an App Service Environment. */
  async listCapacities(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<StampCapacity>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<StampCapacity>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/capacities/compute`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../capacities/virtualip` — get IP addresses assigned to an App Service Environment. */
  async getVipInfo(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AddressResponse> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<AddressResponse>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/capacities/virtualip`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../changeVirtualNetwork` — move an App Service Environment to a different VNET. */
  async changeVnet(
    resourceGroupName: string,
    name: string,
    body: VirtualNetworkProfile,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<unknown>(
      "POST",
      `${this.environmentPath(sub, resourceGroupName, name)}/changeVirtualNetwork`,
      {},
      body,
      options
    );
  }

  /** `GET .../diagnostics` — list diagnostic information for an App Service Environment. */
  async listDiagnostics(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<HostingEnvironmentDiagnostics[]> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<HostingEnvironmentDiagnostics[]>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/diagnostics`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticsName}` — get a diagnostics item. */
  async getDiagnosticsItem(
    resourceGroupName: string,
    name: string,
    diagnosticsName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<HostingEnvironmentDiagnostics> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<HostingEnvironmentDiagnostics>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/diagnostics/${encodeSegment(diagnosticsName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../inboundNetworkDependenciesEndpoints` — inbound network dependencies. */
  async getInboundNetworkDependenciesEndpoints(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<InboundEnvironmentEndpointCollection> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<InboundEnvironmentEndpointCollection>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/inboundNetworkDependenciesEndpoints`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools` — list multi-role pools. */
  async listMultiRolePools(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<WorkerPoolResource>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<WorkerPoolResource>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/multiRolePools`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default` — get multi-role pool properties. */
  async getMultiRolePool(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<WorkerPoolResource>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/multiRolePools/default`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../multiRolePools/default` — update a multi-role pool. */
  async updateMultiRolePool(
    resourceGroupName: string,
    name: string,
    body: WorkerPoolResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<WorkerPoolResource>(
      "PATCH",
      `${this.environmentPath(sub, resourceGroupName, name)}/multiRolePools/default`,
      {},
      body,
      options
    );
  }

  /** `PUT .../multiRolePools/default` — create or update a multi-role pool. */
  async createOrUpdateMultiRolePool(
    resourceGroupName: string,
    name: string,
    body: WorkerPoolResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<WorkerPoolResource>(
      "PUT",
      `${this.environmentPath(sub, resourceGroupName, name)}/multiRolePools/default`,
      {},
      body,
      options
    );
  }

  /** `GET .../multiRolePools/default/instances/{instance}/metricdefinitions`. */
  async listMultiRolePoolInstanceMetricDefinitions(
    resourceGroupName: string,
    name: string,
    instance: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ResourceMetricDefinition>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<ResourceMetricDefinition>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/multiRolePools/default/instances/${encodeSegment(
        instance
      )}/metricdefinitions`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/metricdefinitions` — multi-role pool metric definitions. */
  async listMultiRoleMetricDefinitions(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ResourceMetricDefinition>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<ResourceMetricDefinition>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/multiRolePools/default/metricdefinitions`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/skus` — available SKUs for scaling a multi-role pool. */
  async listMultiRolePoolSkus(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<SkuInfo>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<SkuInfo>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/multiRolePools/default/skus`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/usages` — usage metrics for a multi-role pool. */
  async listMultiRoleUsages(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<Usage>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<Usage>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/multiRolePools/default/usages`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../operations` — list currently running operations. */
  async listOperations(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Operation[]> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<Operation[]>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/operations`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../outboundNetworkDependenciesEndpoints` — outbound network dependencies. */
  async getOutboundNetworkDependenciesEndpoints(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<OutboundEnvironmentEndpointCollection> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<OutboundEnvironmentEndpointCollection>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/outboundNetworkDependenciesEndpoints`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../reboot` — reboot all machines in an App Service Environment. */
  async reboot(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "POST",
      `${this.environmentPath(sub, resourceGroupName, name)}/reboot`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../resume` — resume an App Service Environment. */
  async resume(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<unknown>(
      "POST",
      `${this.environmentPath(sub, resourceGroupName, name)}/resume`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../serverfarms` — list App Service plans in an App Service Environment. */
  async listAppServicePlans(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ArmResource>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<ArmResource>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/serverfarms`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../sites` — list apps in an App Service Environment. */
  async listWebApps(
    resourceGroupName: string,
    name: string,
    params: ListWebAppsParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ArmResource>> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<ResourceCollection<ArmResource>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/sites`,
      { propertiesToInclude: params.propertiesToInclude },
      undefined,
      options
    );
  }

  /** `POST .../suspend` — suspend an App Service Environment. */
  async suspend(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<unknown>(
      "POST",
      `${this.environmentPath(sub, resourceGroupName, name)}/suspend`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../usages` — global usage metrics of an App Service Environment. */
  async listUsages(
    resourceGroupName: string,
    name: string,
    params: ListUsagesParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ArmResource>> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<ResourceCollection<ArmResource>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/usages`,
      { $filter: params.filter, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `GET .../workerPools` — list worker pools. */
  async listWorkerPools(
    resourceGroupName: string,
    name: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<WorkerPoolResource>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<WorkerPoolResource>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/workerPools`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}` — get worker pool properties. */
  async getWorkerPool(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<WorkerPoolResource>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/workerPools/${encodeSegment(workerPoolName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../workerPools/{workerPoolName}` — update a worker pool. */
  async updateWorkerPool(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    body: WorkerPoolResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<WorkerPoolResource>(
      "PATCH",
      `${this.environmentPath(sub, resourceGroupName, name)}/workerPools/${encodeSegment(workerPoolName)}`,
      {},
      body,
      options
    );
  }

  /** `PUT .../workerPools/{workerPoolName}` — create or update a worker pool. */
  async createOrUpdateWorkerPool(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    body: WorkerPoolResource,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WorkerPoolResource> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<WorkerPoolResource>(
      "PUT",
      `${this.environmentPath(sub, resourceGroupName, name)}/workerPools/${encodeSegment(workerPoolName)}`,
      {},
      body,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/instances/{instance}/metricdefinitions`. */
  async listWorkerPoolInstanceMetricDefinitions(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    instance: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ResourceMetricDefinition>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<ResourceMetricDefinition>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/workerPools/${encodeSegment(
        workerPoolName
      )}/instances/${encodeSegment(instance)}/metricdefinitions`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/metricdefinitions` — worker pool metric definitions. */
  async listWebWorkerMetricDefinitions(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<ResourceMetricDefinition>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<ResourceMetricDefinition>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/workerPools/${encodeSegment(
        workerPoolName
      )}/metricdefinitions`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/skus` — available SKUs for scaling a worker pool. */
  async listWorkerPoolSkus(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<SkuInfo>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<SkuInfo>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/workerPools/${encodeSegment(workerPoolName)}/skus`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/usages` — usage metrics for a worker pool. */
  async listWebWorkerUsages(
    resourceGroupName: string,
    name: string,
    workerPoolName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceCollection<Usage>> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceCollection<Usage>>(
      "GET",
      `${this.environmentPath(sub, resourceGroupName, name)}/workerPools/${encodeSegment(workerPoolName)}/usages`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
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
