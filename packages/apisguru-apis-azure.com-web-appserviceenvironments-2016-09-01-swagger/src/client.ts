/**
 * Zero-dependency TypeScript SDK for the Azure App Service Environments API
 * (`apisguru-apis-azure.com-web-appserviceenvironments-2016-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request boundary is hardened against SSRF origin overrides, path
 * traversal, prototype pollution, CRLF header injection, payload bombs and
 * credential leakage into error messages.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type EndpointTuple = readonly [method: string, path: string, operationId: string];

const SUBSCRIPTION_ENVIRONMENTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments";
const RESOURCE_GROUP_ENVIRONMENTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments";
const ENVIRONMENT = `${RESOURCE_GROUP_ENVIRONMENTS}/{name}`;
const MULTI_ROLE_POOL = `${ENVIRONMENT}/multiRolePools/default`;
const WORKER_POOL = `${ENVIRONMENT}/workerPools/{workerPoolName}`;

const ENDPOINT_TABLE: readonly EndpointTuple[] = [
  ["GET", SUBSCRIPTION_ENVIRONMENTS, "AppServiceEnvironments_List"],
  ["GET", RESOURCE_GROUP_ENVIRONMENTS, "AppServiceEnvironments_ListByResourceGroup"],
  ["DELETE", ENVIRONMENT, "AppServiceEnvironments_Delete"],
  ["GET", ENVIRONMENT, "AppServiceEnvironments_Get"],
  ["PATCH", ENVIRONMENT, "AppServiceEnvironments_Update"],
  ["PUT", ENVIRONMENT, "AppServiceEnvironments_CreateOrUpdate"],
  ["GET", `${ENVIRONMENT}/capacities/compute`, "AppServiceEnvironments_ListCapacities"],
  ["GET", `${ENVIRONMENT}/capacities/virtualip`, "AppServiceEnvironments_ListVips"],
  ["GET", `${ENVIRONMENT}/diagnostics`, "AppServiceEnvironments_ListDiagnostics"],
  ["GET", `${ENVIRONMENT}/diagnostics/{diagnosticsName}`, "AppServiceEnvironments_GetDiagnosticsItem"],
  ["GET", `${ENVIRONMENT}/metricdefinitions`, "AppServiceEnvironments_ListMetricDefinitions"],
  ["GET", `${ENVIRONMENT}/metrics`, "AppServiceEnvironments_ListMetrics"],
  ["GET", `${ENVIRONMENT}/multiRolePools`, "AppServiceEnvironments_ListMultiRolePools"],
  ["GET", MULTI_ROLE_POOL, "AppServiceEnvironments_GetMultiRolePool"],
  ["PATCH", MULTI_ROLE_POOL, "AppServiceEnvironments_UpdateMultiRolePool"],
  ["PUT", MULTI_ROLE_POOL, "AppServiceEnvironments_CreateOrUpdateMultiRolePool"],
  [
    "GET",
    `${MULTI_ROLE_POOL}/instances/{instance}/metricdefinitions`,
    "AppServiceEnvironments_ListMultiRolePoolInstanceMetricDefinitions",
  ],
  ["GET", `${MULTI_ROLE_POOL}/instances/{instance}/metrics`, "AppServiceEnvironments_ListMultiRolePoolInstanceMetrics"],
  ["GET", `${MULTI_ROLE_POOL}/metricdefinitions`, "AppServiceEnvironments_ListMultiRoleMetricDefinitions"],
  ["GET", `${MULTI_ROLE_POOL}/metrics`, "AppServiceEnvironments_ListMultiRoleMetrics"],
  ["GET", `${MULTI_ROLE_POOL}/skus`, "AppServiceEnvironments_ListMultiRolePoolSkus"],
  ["GET", `${MULTI_ROLE_POOL}/usages`, "AppServiceEnvironments_ListMultiRoleUsages"],
  ["GET", `${ENVIRONMENT}/operations`, "AppServiceEnvironments_ListOperations"],
  ["POST", `${ENVIRONMENT}/reboot`, "AppServiceEnvironments_Reboot"],
  ["POST", `${ENVIRONMENT}/resume`, "AppServiceEnvironments_Resume"],
  ["GET", `${ENVIRONMENT}/serverfarms`, "AppServiceEnvironments_ListAppServicePlans"],
  ["GET", `${ENVIRONMENT}/sites`, "AppServiceEnvironments_ListWebApps"],
  ["POST", `${ENVIRONMENT}/suspend`, "AppServiceEnvironments_Suspend"],
  ["GET", `${ENVIRONMENT}/usages`, "AppServiceEnvironments_ListUsages"],
  ["GET", `${ENVIRONMENT}/workerPools`, "AppServiceEnvironments_ListWorkerPools"],
  ["GET", WORKER_POOL, "AppServiceEnvironments_GetWorkerPool"],
  ["PATCH", WORKER_POOL, "AppServiceEnvironments_UpdateWorkerPool"],
  ["PUT", WORKER_POOL, "AppServiceEnvironments_CreateOrUpdateWorkerPool"],
  [
    "GET",
    `${WORKER_POOL}/instances/{instance}/metricdefinitions`,
    "AppServiceEnvironments_ListWorkerPoolInstanceMetricDefinitions",
  ],
  ["GET", `${WORKER_POOL}/instances/{instance}/metrics`, "AppServiceEnvironments_ListWorkerPoolInstanceMetrics"],
  ["GET", `${WORKER_POOL}/metricdefinitions`, "AppServiceEnvironments_ListWebWorkerMetricDefinitions"],
  ["GET", `${WORKER_POOL}/metrics`, "AppServiceEnvironments_ListWebWorkerMetrics"],
  ["GET", `${WORKER_POOL}/skus`, "AppServiceEnvironments_ListWorkerPoolSkus"],
  ["GET", `${WORKER_POOL}/usages`, "AppServiceEnvironments_ListWebWorkerUsages"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Shared/dedicated worker allocation mode. */
export type ComputeMode = "Shared" | "Dedicated" | "Dynamic";

/** Machine size of a worker pool. */
export type WorkerSize = "Default" | "Small" | "Medium" | "Large" | "D1" | "D2" | "D3";

/** Provisioning state of an App Service Environment or plan. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled" | "InProgress" | "Deleting";

/** Availability state of an app. */
export type UsageState = "Normal" | "Exceeded";

/** Common Azure Resource Manager envelope for proxy-only resources. */
export interface AzureResource {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Common Azure Resource Manager envelope for tracked resources. */
export interface TrackedResource extends AzureResource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Generic ARM collection envelope. */
export interface ResourceCollection<T> {
  readonly value: readonly T[];
  readonly nextLink?: string;
}

/** Name/value pair used by many ARM payloads. */
export interface NameValuePair {
  readonly name?: string;
  readonly value?: string;
}

/** Localizable string object containing the name and a localized value. */
export interface LocalizableString {
  readonly value?: string;
  readonly localizedValue?: string;
}

/** Description of a SKU capability. */
export interface SkuCapability {
  readonly name?: string;
  readonly reason?: string;
  readonly value?: string;
}

/** Scale options for an App Service plan SKU. */
export interface SkuCapacity {
  readonly default?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly scaleType?: string;
}

/** Description of a SKU for a scalable resource. */
export interface SkuDescription {
  readonly capabilities?: readonly SkuCapability[];
  readonly capacity?: number;
  readonly family?: string;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly size?: string;
  readonly skuCapacity?: SkuCapacity;
  readonly tier?: string;
}

/** Virtual IP mapping of an App Service Environment. */
export interface VirtualIPMapping {
  readonly inUse?: boolean;
  readonly internalHttpPort?: number;
  readonly internalHttpsPort?: number;
  readonly virtualIP?: string;
}

/** Specification for using a Virtual Network. */
export interface VirtualNetworkProfile {
  readonly id?: string;
  readonly name?: string;
  readonly subnet?: string;
  readonly type?: string;
}

/** Stamp capacity information. */
export interface StampCapacity {
  readonly availableCapacity?: number;
  readonly computeMode?: ComputeMode;
  readonly excludeFromCapacityAllocation?: boolean;
  readonly isApplicableForAllComputeModes?: boolean;
  readonly name?: string;
  readonly siteMode?: string;
  readonly totalCapacity?: number;
  readonly unit?: string;
  readonly workerSize?: WorkerSize;
  readonly workerSizeId?: number;
}

/** Collection of stamp capacities. */
export interface StampCapacityCollection {
  readonly value: readonly StampCapacity[];
  readonly nextLink?: string;
}

/** Network access control entry. */
export interface NetworkAccessControlEntry {
  readonly action?: "Permit" | "Deny";
  readonly description?: string;
  readonly order?: number;
  readonly remoteSubnet?: string;
}

/** Worker pool of an App Service Environment. */
export interface WorkerPool {
  readonly computeMode?: ComputeMode;
  readonly instanceNames?: readonly string[];
  readonly workerCount?: number;
  readonly workerSize?: string;
  readonly workerSizeId?: number;
}

/** Worker pool ARM resource. */
export interface WorkerPoolResource extends AzureResource {
  readonly properties?: WorkerPool;
  readonly sku?: SkuDescription;
}

/** Collection of worker pools. */
export interface WorkerPoolCollection {
  readonly value: readonly WorkerPoolResource[];
  readonly nextLink?: string;
}

/** Describes main public IP address and any extra virtual IPs. */
export interface AddressResponse {
  readonly internalIpAddress?: string;
  readonly outboundIpAddresses?: readonly string[];
  readonly serviceIpAddress?: string;
  readonly vipMappings?: readonly VirtualIPMapping[];
}

/** Diagnostics for an App Service Environment. */
export interface HostingEnvironmentDiagnostics {
  readonly diagnosicsOutput?: string;
  readonly name?: string;
}

/** Resource metric property. */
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

/** Object representing a metric for any resource. */
export interface Metric {
  readonly endTime?: string;
  readonly id?: string;
  readonly metricValues?: readonly ResourceMetricValue[];
  readonly name?: LocalizableString;
  readonly properties?: readonly ResourceMetricProperty[];
  readonly resourceId?: string;
  readonly startTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
}

/** Collection of metric responses. */
export interface MetricCollection {
  readonly value: readonly Metric[];
  readonly nextLink?: string;
}

/** Metrics availability and retention. */
export interface MetricAvailability {
  readonly retention?: string;
  readonly timeGrain?: string;
}

/** Metadata for a metric definition. */
export interface ResourceMetricDefinition extends AzureResource {
  readonly properties?: {
    readonly id?: string;
    readonly metricAvailabilities?: readonly MetricAvailability[];
    readonly name?: LocalizableString;
    readonly primaryAggregationType?: string;
    readonly properties?: Record<string, string>;
    readonly resourceUri?: string;
    readonly unit?: string;
  };
}

/** Collection of metric definitions. */
export interface ResourceMetricDefinitionCollection {
  readonly value: readonly ResourceMetricDefinition[];
  readonly nextLink?: string;
}

/** Metadata for a metric. */
export interface MetricDefinition extends AzureResource {
  readonly properties?: {
    readonly displayName?: string;
    readonly metricAvailabilities?: readonly MetricAvailability[];
    readonly name?: string;
    readonly primaryAggregationType?: string;
    readonly unit?: string;
  };
}

/** Usage of the quota resource. */
export interface Usage extends AzureResource {
  readonly properties?: {
    readonly computeMode?: ComputeMode;
    readonly currentValue?: number;
    readonly displayName?: string;
    readonly limit?: number;
    readonly name?: string;
    readonly nextResetTime?: string;
    readonly resourceName?: string;
    readonly siteMode?: string;
    readonly unit?: string;
  };
}

/** Collection of usages. */
export interface UsageCollection {
  readonly value: readonly Usage[];
  readonly nextLink?: string;
}

/** Collection of CSM usage quotas. */
export interface CsmUsageQuotaCollection {
  readonly value: readonly {
    readonly currentValue?: number;
    readonly limit?: number;
    readonly name?: LocalizableString;
    readonly nextResetTime?: string;
    readonly unit?: string;
  }[];
  readonly nextLink?: string;
}

/** SKU discovery information. */
export interface SkuInfo {
  readonly capacity?: SkuCapacity;
  readonly resourceType?: string;
  readonly sku?: SkuDescription;
}

/** Collection of SKU information. */
export interface SkuInfoCollection {
  readonly value: readonly SkuInfo[];
  readonly nextLink?: string;
}

/** An operation on a resource. */
export interface Operation {
  readonly createdTime?: string;
  readonly errors?: readonly {
    readonly code?: string;
    readonly extendedCode?: string;
    readonly innerErrors?: readonly OperationError[];
    readonly message?: string;
    readonly messageTemplate?: string;
    readonly parameters?: readonly string[];
  }[];
  readonly expirationTime?: string;
  readonly geoMasterOperationId?: string;
  readonly id?: string;
  readonly modifiedTime?: string;
  readonly name?: string;
  readonly status?: "InProgress" | "Failed" | "Succeeded" | "TimedOut" | "Created";
}

/** Body of the error response returned from the API. */
export interface OperationError {
  readonly code?: string;
  readonly extendedCode?: string;
  readonly innerErrors?: readonly OperationError[];
  readonly message?: string;
  readonly messageTemplate?: string;
  readonly parameters?: readonly string[];
}

/** Mutable properties of an App Service Environment. */
export interface HostingEnvironmentProperties {
  readonly allowedMultiSizes?: string;
  readonly allowedWorkerSizes?: string;
  readonly apiManagementAccountId?: string;
  readonly clusterSettings?: readonly NameValuePair[];
  readonly databaseEdition?: string;
  readonly databaseServiceObjective?: string;
  readonly defaultFrontEndScaleFactor?: number;
  readonly dnsSuffix?: string;
  readonly dynamicCacheEnabled?: boolean;
  readonly environmentCapacities?: readonly StampCapacity[];
  readonly environmentIsHealthy?: boolean;
  readonly environmentStatus?: string;
  readonly frontEndScaleFactor?: number;
  readonly internalLoadBalancingMode?: "None" | "Web" | "Publishing";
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
  readonly status?: "Preparing" | "Ready" | "Scaling" | "Deleting";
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

/** App Service Environment ARM resource. */
export interface HostingEnvironmentResource extends TrackedResource {
  readonly properties?: HostingEnvironmentProperties;
}

/** ARM resource for patching an App Service Environment. */
export interface HostingEnvironmentPatchResource extends AzureResource {
  readonly properties?: HostingEnvironmentProperties;
}

/** Collection of App Service Environments. */
export interface HostingEnvironmentCollection {
  readonly value: readonly HostingEnvironmentResource[];
  readonly nextLink?: string;
}

/** Generic ARM resource used where the OpenAPI schema is deeply nested. */
export interface ArmResource extends TrackedResource {
  readonly identity?: Record<string, unknown>;
  readonly properties?: Record<string, unknown>;
  readonly sku?: SkuDescription;
}


/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Azure subscription used when a call omits `subscriptionId`. */
  subscriptionId?: string;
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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every operation. */
export interface CallOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Options for operations that expose odata filtering / instance details. */
export interface MetricsOptions extends CallOptions {
  readonly details?: boolean;
  readonly filter?: string;
}

/** Options for the multi-role pool metrics query. */
export interface MultiRoleMetricsOptions extends MetricsOptions {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly timeGrain?: string;
}

/** Options for the App Service Environment delete operation. */
export interface DeleteOptions extends CallOptions {
  readonly forceDelete?: boolean;
}

/** Options for the apps listing operation. */
export interface ListWebAppsOptions extends CallOptions {
  readonly propertiesToInclude?: string;
}

/** Parameters identifying one App Service Environment. */
export interface EnvironmentParams {
  readonly resourceGroupName: string;
  readonly name: string;
  readonly subscriptionId?: string;
}

/** Parameters identifying one worker pool. */
export interface WorkerPoolParams extends EnvironmentParams {
  readonly workerPoolName: string;
}

/** Parameters identifying one worker pool instance. */
export interface InstanceParams extends WorkerPoolParams {
  readonly instance: string;
}

/** Parameters identifying one diagnostics item. */
export interface DiagnosticsParams extends EnvironmentParams {
  readonly diagnosticsName: string;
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
const DEFAULT_API_VERSION = "2016-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_QUERY_LENGTH = 2_048;
const MAX_BODY_BYTES = 1_048_576;
const MAX_JSON_DEPTH = 32;
const MAX_API_VERSION_LENGTH = 32;
const API_VERSION_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-[a-z0-9]+)?$/;
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const TRAVERSAL_PATTERN = /\.\.|%2e|%2f|%5c|\/|\\|\0|%00/i;
const CONTROL_CHARS = /[\r\n\0]/;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error("Request aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("Request aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character (CRLF injection) in header ${name}`);
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (TRAVERSAL_PATTERN.test(raw)) {
    throw new Error("Unsafe path parameter rejected (path traversal)");
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryValue(key: string, value: QueryValue): string {
  const text = String(value);
  if (CONTROL_CHARS.test(text) || text.length > MAX_QUERY_LENGTH) {
    throw new Error(`Unsafe query parameter rejected: ${key}`);
  }
  return text;
}

function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error("Prototype pollution attempt rejected");
  }
}

/** Reject `__proto__`/`constructor`/`prototype` keys before they reach `JSON.stringify`. */
function sanitizePayload(value: unknown, depth = 0, seen: Set<unknown> = new Set()): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting depth exceeded");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    throw new Error("Cyclic payload rejected");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1, seen));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    assertSafeKey(key);
    out[key] = sanitizePayload(source[key], depth + 1, seen);
  }
  return out;
}

function assertApiVersion(apiVersion: string): string {
  if (apiVersion.length > MAX_API_VERSION_LENGTH || !API_VERSION_PATTERN.test(apiVersion)) {
    throw new Error("Invalid api-version value");
  }
  return apiVersion;
}

/** Redact every credential shape from text that leaves the client (errors, logs). */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [REDACTED]")
    .replace(/("(?:access|refresh|id)_token"\s*:\s*)"[^"]*"/gi, '$1"[REDACTED]"')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[REDACTED]")
    .replace(/\b(subscriptionId|subscription_id)=([^&\s]+)/gi, "$1=[REDACTED]");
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

/** Query parameters of the OpenAPI document mapped onto the wire names. */
function toQuery(source: {
  details?: boolean;
  filter?: string;
  startTime?: string;
  endTime?: string;
  timeGrain?: string;
  forceDelete?: boolean;
  propertiesToInclude?: string;
}): Record<string, QueryValue> {
  return {
    details: source.details,
    "$filter": source.filter,
    startTime: source.startTime,
    endTime: source.endTime,
    timeGrain: source.timeGrain,
    forceDelete: source.forceDelete,
    propertiesToInclude: source.propertiesToInclude,
  };
}

/**
 * Typed client for the Azure App Service Environments API.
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
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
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
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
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
    for (const key of Object.keys(query)) {
      assertSafeKey(key);
      const value = query[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(key, value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments`. */
  async listEnvironments(options: CallOptions = {}): Promise<HostingEnvironmentCollection> {
    return this.request("GET", SUBSCRIPTION_ENVIRONMENTS, {}, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../hostingEnvironments`. */
  async listEnvironmentsByResourceGroup(
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<HostingEnvironmentCollection> {
    return this.request("GET", RESOURCE_GROUP_ENVIRONMENTS, { resourceGroupName }, {}, undefined, options);
  }

  /** `GET .../hostingEnvironments/{name}`. */
  async getEnvironment(params: EnvironmentParams, options: CallOptions = {}): Promise<HostingEnvironmentResource> {
    return this.request("GET", ENVIRONMENT, { ...params }, {}, undefined, options);
  }

  /** `PUT .../hostingEnvironments/{name}` (long running). */
  async createOrUpdateEnvironment(
    params: EnvironmentParams,
    body: HostingEnvironmentResource,
    options: CallOptions = {}
  ): Promise<HostingEnvironmentResource> {
    return this.request("PUT", ENVIRONMENT, { ...params }, {}, body, options);
  }

  /** `PATCH .../hostingEnvironments/{name}`. */
  async updateEnvironment(
    params: EnvironmentParams,
    body: HostingEnvironmentPatchResource,
    options: CallOptions = {}
  ): Promise<HostingEnvironmentResource> {
    return this.request("PATCH", ENVIRONMENT, { ...params }, {}, body, options);
  }

  /** `DELETE .../hostingEnvironments/{name}` (long running). */
  async deleteEnvironment(params: EnvironmentParams, options: DeleteOptions = {}): Promise<void> {
    await this.request("DELETE", ENVIRONMENT, { ...params }, toQuery(options), undefined, options);
  }

  /** `GET .../{name}/capacities/compute`. */
  async listCapacities(params: EnvironmentParams, options: CallOptions = {}): Promise<StampCapacityCollection> {
    return this.request("GET", `${ENVIRONMENT}/capacities/compute`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/capacities/virtualip`. */
  async listVips(params: EnvironmentParams, options: CallOptions = {}): Promise<AddressResponse> {
    return this.request("GET", `${ENVIRONMENT}/capacities/virtualip`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/diagnostics`. */
  async listDiagnostics(
    params: EnvironmentParams,
    options: CallOptions = {}
  ): Promise<readonly HostingEnvironmentDiagnostics[]> {
    return this.request("GET", `${ENVIRONMENT}/diagnostics`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/diagnostics/{diagnosticsName}`. */
  async getDiagnosticsItem(
    params: DiagnosticsParams,
    options: CallOptions = {}
  ): Promise<HostingEnvironmentDiagnostics> {
    return this.request("GET", `${ENVIRONMENT}/diagnostics/{diagnosticsName}`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/metricdefinitions`. */
  async listMetricDefinitions(params: EnvironmentParams, options: CallOptions = {}): Promise<MetricDefinition> {
    return this.request("GET", `${ENVIRONMENT}/metricdefinitions`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/metrics`. */
  async listMetrics(params: EnvironmentParams, options: MetricsOptions = {}): Promise<MetricCollection> {
    return this.request("GET", `${ENVIRONMENT}/metrics`, { ...params }, toQuery(options), undefined, options);
  }

  /** `GET .../{name}/multiRolePools`. */
  async listMultiRolePools(params: EnvironmentParams, options: CallOptions = {}): Promise<WorkerPoolCollection> {
    return this.request("GET", `${ENVIRONMENT}/multiRolePools`, { ...params }, {}, undefined, options);
  }

  /** `GET .../multiRolePools/default`. */
  async getMultiRolePool(params: EnvironmentParams, options: CallOptions = {}): Promise<WorkerPoolResource> {
    return this.request("GET", MULTI_ROLE_POOL, { ...params }, {}, undefined, options);
  }

  /** `PATCH .../multiRolePools/default`. */
  async updateMultiRolePool(
    params: EnvironmentParams,
    body: WorkerPoolResource,
    options: CallOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request("PATCH", MULTI_ROLE_POOL, { ...params }, {}, body, options);
  }

  /** `PUT .../multiRolePools/default` (long running). */
  async createOrUpdateMultiRolePool(
    params: EnvironmentParams,
    body: WorkerPoolResource,
    options: CallOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request("PUT", MULTI_ROLE_POOL, { ...params }, {}, body, options);
  }

  /** `GET .../multiRolePools/default/instances/{instance}/metricdefinitions`. */
  async listMultiRolePoolInstanceMetricDefinitions(
    params: InstanceParams,
    options: CallOptions = {}
  ): Promise<ResourceMetricDefinitionCollection> {
    return this.request(
      "GET",
      `${MULTI_ROLE_POOL}/instances/{instance}/metricdefinitions`,
      { ...params },
      {},
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/instances/{instance}/metrics`. */
  async listMultiRolePoolInstanceMetrics(
    params: InstanceParams,
    options: MetricsOptions = {}
  ): Promise<MetricCollection> {
    return this.request(
      "GET",
      `${MULTI_ROLE_POOL}/instances/{instance}/metrics`,
      { ...params },
      toQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../multiRolePools/default/metricdefinitions`. */
  async listMultiRoleMetricDefinitions(
    params: EnvironmentParams,
    options: CallOptions = {}
  ): Promise<ResourceMetricDefinitionCollection> {
    return this.request("GET", `${MULTI_ROLE_POOL}/metricdefinitions`, { ...params }, {}, undefined, options);
  }

  /** `GET .../multiRolePools/default/metrics`. */
  async listMultiRoleMetrics(params: EnvironmentParams, options: MultiRoleMetricsOptions = {}): Promise<MetricCollection> {
    return this.request("GET", `${MULTI_ROLE_POOL}/metrics`, { ...params }, toQuery(options), undefined, options);
  }

  /** `GET .../multiRolePools/default/skus`. */
  async listMultiRolePoolSkus(params: EnvironmentParams, options: CallOptions = {}): Promise<SkuInfoCollection> {
    return this.request("GET", `${MULTI_ROLE_POOL}/skus`, { ...params }, {}, undefined, options);
  }

  /** `GET .../multiRolePools/default/usages`. */
  async listMultiRoleUsages(params: EnvironmentParams, options: CallOptions = {}): Promise<UsageCollection> {
    return this.request("GET", `${MULTI_ROLE_POOL}/usages`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/operations`. */
  async listOperations(params: EnvironmentParams, options: CallOptions = {}): Promise<readonly Operation[]> {
    return this.request("GET", `${ENVIRONMENT}/operations`, { ...params }, {}, undefined, options);
  }

  /** `POST .../{name}/reboot`. */
  async reboot(params: EnvironmentParams, options: CallOptions = {}): Promise<void> {
    await this.request("POST", `${ENVIRONMENT}/reboot`, { ...params }, {}, undefined, options);
  }

  /** `POST .../{name}/resume` (long running). */
  async resume(params: EnvironmentParams, options: CallOptions = {}): Promise<ResourceCollection<ArmResource>> {
    return this.request("POST", `${ENVIRONMENT}/resume`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/serverfarms`. */
  async listAppServicePlans(
    params: EnvironmentParams,
    options: CallOptions = {}
  ): Promise<ResourceCollection<ArmResource>> {
    return this.request("GET", `${ENVIRONMENT}/serverfarms`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/sites`. */
  async listWebApps(
    params: EnvironmentParams,
    options: ListWebAppsOptions = {}
  ): Promise<ResourceCollection<ArmResource>> {
    return this.request("GET", `${ENVIRONMENT}/sites`, { ...params }, toQuery(options), undefined, options);
  }

  /** `POST .../{name}/suspend` (long running). */
  async suspend(params: EnvironmentParams, options: CallOptions = {}): Promise<ResourceCollection<ArmResource>> {
    return this.request("POST", `${ENVIRONMENT}/suspend`, { ...params }, {}, undefined, options);
  }

  /** `GET .../{name}/usages`. */
  async listUsages(params: EnvironmentParams, options: MetricsOptions = {}): Promise<CsmUsageQuotaCollection> {
    return this.request("GET", `${ENVIRONMENT}/usages`, { ...params }, toQuery(options), undefined, options);
  }

  /** `GET .../{name}/workerPools`. */
  async listWorkerPools(params: EnvironmentParams, options: CallOptions = {}): Promise<WorkerPoolCollection> {
    return this.request("GET", `${ENVIRONMENT}/workerPools`, { ...params }, {}, undefined, options);
  }

  /** `GET .../workerPools/{workerPoolName}`. */
  async getWorkerPool(params: WorkerPoolParams, options: CallOptions = {}): Promise<WorkerPoolResource> {
    return this.request("GET", WORKER_POOL, { ...params }, {}, undefined, options);
  }

  /** `PATCH .../workerPools/{workerPoolName}`. */
  async updateWorkerPool(
    params: WorkerPoolParams,
    body: WorkerPoolResource,
    options: CallOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request("PATCH", WORKER_POOL, { ...params }, {}, body, options);
  }

  /** `PUT .../workerPools/{workerPoolName}` (long running). */
  async createOrUpdateWorkerPool(
    params: WorkerPoolParams,
    body: WorkerPoolResource,
    options: CallOptions = {}
  ): Promise<WorkerPoolResource> {
    return this.request("PUT", WORKER_POOL, { ...params }, {}, body, options);
  }

  /** `GET .../workerPools/{workerPoolName}/instances/{instance}/metricdefinitions`. */
  async listWorkerPoolInstanceMetricDefinitions(
    params: InstanceParams,
    options: CallOptions = {}
  ): Promise<ResourceMetricDefinitionCollection> {
    return this.request(
      "GET",
      `${WORKER_POOL}/instances/{instance}/metricdefinitions`,
      { ...params },
      {},
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/instances/{instance}/metrics`. */
  async listWorkerPoolInstanceMetrics(
    params: InstanceParams,
    options: MetricsOptions = {}
  ): Promise<MetricCollection> {
    return this.request(
      "GET",
      `${WORKER_POOL}/instances/{instance}/metrics`,
      { ...params },
      toQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../workerPools/{workerPoolName}/metricdefinitions`. */
  async listWebWorkerMetricDefinitions(
    params: WorkerPoolParams,
    options: CallOptions = {}
  ): Promise<ResourceMetricDefinitionCollection> {
    return this.request("GET", `${WORKER_POOL}/metricdefinitions`, { ...params }, {}, undefined, options);
  }

  /** `GET .../workerPools/{workerPoolName}/metrics`. */
  async listWebWorkerMetrics(params: WorkerPoolParams, options: MetricsOptions = {}): Promise<MetricCollection> {
    return this.request("GET", `${WORKER_POOL}/metrics`, { ...params }, toQuery(options), undefined, options);
  }

  /** `GET .../workerPools/{workerPoolName}/skus`. */
  async listWorkerPoolSkus(params: WorkerPoolParams, options: CallOptions = {}): Promise<SkuInfoCollection> {
    return this.request("GET", `${WORKER_POOL}/skus`, { ...params }, {}, undefined, options);
  }

  /** `GET .../workerPools/{workerPoolName}/usages`. */
  async listWebWorkerUsages(params: WorkerPoolParams, options: CallOptions = {}): Promise<UsageCollection> {
    return this.request("GET", `${WORKER_POOL}/usages`, { ...params }, {}, undefined, options);
  }

  /** Resolve the bearer token, collapsing concurrent refreshes into one flight. */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.refreshInFlight === null) {
      const flight = Promise.resolve()
        .then(() => (this.accessToken as () => string | Promise<string>)())
        .finally(() => {
          this.refreshInFlight = null;
        });
      this.refreshInFlight = flight;
    }
    return await this.refreshInFlight;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const apiVersion = options.apiVersion ?? this.apiVersion;
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": assertApiVersion(apiVersion),
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    if (payload !== undefined && new TextEncoder().encode(payload).length > MAX_BODY_BYTES) {
      throw new Error("Request payload exceeds the maximum allowed size");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw options.signal.reason ?? new Error(`Request aborted: ${method} ${pathTemplate}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort(options.signal?.reason);
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (CONTROL_CHARS.test(key)) {
            throw new Error("Invalid control character in header name");
          }
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue("Authorization", `Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
          throw options.signal.reason ?? error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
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

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null) {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, 2_000);
      }
      const retryAt = Date.parse(header);
      if (Number.isFinite(retryAt)) {
        return Math.min(Math.max(retryAt - Date.now(), 0), 2_000);
      }
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
