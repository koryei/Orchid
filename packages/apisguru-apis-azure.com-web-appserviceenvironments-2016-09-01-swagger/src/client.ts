/**
 * Zero-dependency TypeScript SDK for the Azure App Service Environments API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId?: string;
  accessToken?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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

const E = "/providers/Microsoft.Web/hostingEnvironments";
const RG = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${E}`;
const ENV = `${RG}/{name}`;
const MRP = `${ENV}/multiRolePools/default`;
const WP = `${ENV}/workerPools/{workerPoolName}`;

/**
 * Compact route table: method, path template and the operationId suffix
 * (every operation is prefixed with `AppServiceEnvironments_`).
 */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `/subscriptions/{subscriptionId}${E}`, "List"],
  ["GET", RG, "ListByResourceGroup"],
  ["DELETE", ENV, "Delete"],
  ["GET", ENV, "Get"],
  ["PATCH", ENV, "Update"],
  ["PUT", ENV, "CreateOrUpdate"],
  ["GET", `${ENV}/capacities/compute`, "ListCapacities"],
  ["GET", `${ENV}/capacities/virtualip`, "ListVips"],
  ["GET", `${ENV}/diagnostics`, "ListDiagnostics"],
  ["GET", `${ENV}/diagnostics/{diagnosticsName}`, "GetDiagnosticsItem"],
  ["GET", `${ENV}/metricdefinitions`, "ListMetricDefinitions"],
  ["GET", `${ENV}/metrics`, "ListMetrics"],
  ["GET", `${ENV}/multiRolePools`, "ListMultiRolePools"],
  ["GET", MRP, "GetMultiRolePool"],
  ["PATCH", MRP, "UpdateMultiRolePool"],
  ["PUT", MRP, "CreateOrUpdateMultiRolePool"],
  ["GET", `${MRP}/instances/{instance}/metricdefinitions`, "ListMultiRolePoolInstanceMetricDefinitions"],
  ["GET", `${MRP}/instances/{instance}/metrics`, "ListMultiRolePoolInstanceMetrics"],
  ["GET", `${MRP}/metricdefinitions`, "ListMultiRoleMetricDefinitions"],
  ["GET", `${MRP}/metrics`, "ListMultiRoleMetrics"],
  ["GET", `${MRP}/skus`, "ListMultiRolePoolSkus"],
  ["GET", `${MRP}/usages`, "ListMultiRoleUsages"],
  ["GET", `${ENV}/operations`, "ListOperations"],
  ["POST", `${ENV}/reboot`, "Reboot"],
  ["POST", `${ENV}/resume`, "Resume"],
  ["GET", `${ENV}/serverfarms`, "ListAppServicePlans"],
  ["GET", `${ENV}/sites`, "ListWebApps"],
  ["POST", `${ENV}/suspend`, "Suspend"],
  ["GET", `${ENV}/usages`, "ListUsages"],
  ["GET", `${ENV}/workerPools`, "ListWorkerPools"],
  ["GET", WP, "GetWorkerPool"],
  ["PATCH", WP, "UpdateWorkerPool"],
  ["PUT", WP, "CreateOrUpdateWorkerPool"],
  ["GET", `${WP}/instances/{instance}/metricdefinitions`, "ListWorkerPoolInstanceMetricDefinitions"],
  ["GET", `${WP}/instances/{instance}/metrics`, "ListWorkerPoolInstanceMetrics"],
  ["GET", `${WP}/metricdefinitions`, "ListWebWorkerMetricDefinitions"],
  ["GET", `${WP}/metrics`, "ListWebWorkerMetrics"],
  ["GET", `${WP}/skus`, "ListWorkerPoolSkus"],
  ["GET", `${WP}/usages`, "ListWebWorkerUsages"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, id]) => ({
  method,
  path,
  operationId: `AppServiceEnvironments_${id}`,
}));

const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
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

function headerValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character (CRLF injection) in header ${name}`);
  }
  return value;
}

function pathValue(value: PathValue): string {
  const raw = String(value);
  if (TRAVERSAL_PATTERN.test(raw)) {
    throw new Error("Unsafe path parameter rejected (path traversal)");
  }
  return encodeURIComponent(raw);
}

function safeKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error("Prototype pollution attempt rejected");
  }
}

/** Reject `__proto__`/`constructor`/`prototype` keys before they reach `JSON.stringify`. */
function sanitizePayload(value: unknown, depth = 0, seen: Set<unknown> = new Set()): unknown {
  if (depth > 32) {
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
    safeKey(key);
    out[key] = sanitizePayload(source[key], depth + 1, seen);
  }
  return out;
}

function assertApiVersion(apiVersion: string): string {
  if (apiVersion.length > 32 || !API_VERSION_PATTERN.test(apiVersion)) {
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
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? "2016-09-01";
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   * Transport options (`signal`, `apiVersion`) are never serialised, and the
   * `filter` option maps onto the OData `$filter` wire name.
   */
  buildUrl(pathTemplate: string, pathParams: object = {}, query: object = {}): URL {
    const params = pathParams as Record<string, PathValue | undefined>;
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && params[key] === undefined ? this.subscriptionId : params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, raw] of Object.entries(query)) {
      safeKey(key);
      if (key === "signal" || key === "apiVersion" || raw === undefined || raw === null || raw === "") {
        continue;
      }
      const value = String(raw);
      if (CONTROL_CHARS.test(value) || value.length > 2_048) {
        throw new Error(`Unsafe query parameter rejected: ${key}`);
      }
      url.searchParams.set(key === "filter" ? "$filter" : key, value);
    }
    return url;
  }

  listEnvironments(o: CallOptions = {}): Promise<HostingEnvironmentCollection> {
    return this.call(0, {}, o);
  }

  listEnvironmentsByResourceGroup(resourceGroupName: string, o: CallOptions = {}): Promise<HostingEnvironmentCollection> {
    return this.call(1, { resourceGroupName }, o);
  }

  deleteEnvironment(p: EnvironmentParams, o: DeleteOptions = {}): Promise<void> {
    return this.call(2, p, o);
  }

  getEnvironment(p: EnvironmentParams, o: CallOptions = {}): Promise<HostingEnvironmentResource> {
    return this.call(3, p, o);
  }

  updateEnvironment(p: EnvironmentParams, body: HostingEnvironmentPatchResource, o: CallOptions = {}): Promise<HostingEnvironmentResource> {
    return this.call(4, p, o, body);
  }

  createOrUpdateEnvironment(p: EnvironmentParams, body: HostingEnvironmentResource, o: CallOptions = {}): Promise<HostingEnvironmentResource> {
    return this.call(5, p, o, body);
  }

  listCapacities(p: EnvironmentParams, o: CallOptions = {}): Promise<StampCapacityCollection> {
    return this.call(6, p, o);
  }

  listVips(p: EnvironmentParams, o: CallOptions = {}): Promise<AddressResponse> {
    return this.call(7, p, o);
  }

  listDiagnostics(p: EnvironmentParams, o: CallOptions = {}): Promise<readonly HostingEnvironmentDiagnostics[]> {
    return this.call(8, p, o);
  }

  getDiagnosticsItem(p: DiagnosticsParams, o: CallOptions = {}): Promise<HostingEnvironmentDiagnostics> {
    return this.call(9, p, o);
  }

  listMetricDefinitions(p: EnvironmentParams, o: CallOptions = {}): Promise<MetricDefinition> {
    return this.call(10, p, o);
  }

  listMetrics(p: EnvironmentParams, o: MetricsOptions = {}): Promise<MetricCollection> {
    return this.call(11, p, o);
  }

  listMultiRolePools(p: EnvironmentParams, o: CallOptions = {}): Promise<WorkerPoolCollection> {
    return this.call(12, p, o);
  }

  getMultiRolePool(p: EnvironmentParams, o: CallOptions = {}): Promise<WorkerPoolResource> {
    return this.call(13, p, o);
  }

  updateMultiRolePool(p: EnvironmentParams, body: WorkerPoolResource, o: CallOptions = {}): Promise<WorkerPoolResource> {
    return this.call(14, p, o, body);
  }

  createOrUpdateMultiRolePool(p: EnvironmentParams, body: WorkerPoolResource, o: CallOptions = {}): Promise<WorkerPoolResource> {
    return this.call(15, p, o, body);
  }

  listMultiRolePoolInstanceMetricDefinitions(p: InstanceParams, o: CallOptions = {}): Promise<ResourceMetricDefinitionCollection> {
    return this.call(16, p, o);
  }

  listMultiRolePoolInstanceMetrics(p: InstanceParams, o: MetricsOptions = {}): Promise<MetricCollection> {
    return this.call(17, p, o);
  }

  listMultiRoleMetricDefinitions(p: EnvironmentParams, o: CallOptions = {}): Promise<ResourceMetricDefinitionCollection> {
    return this.call(18, p, o);
  }

  listMultiRoleMetrics(p: EnvironmentParams, o: MultiRoleMetricsOptions = {}): Promise<MetricCollection> {
    return this.call(19, p, o);
  }

  listMultiRolePoolSkus(p: EnvironmentParams, o: CallOptions = {}): Promise<SkuInfoCollection> {
    return this.call(20, p, o);
  }

  listMultiRoleUsages(p: EnvironmentParams, o: CallOptions = {}): Promise<UsageCollection> {
    return this.call(21, p, o);
  }

  listOperations(p: EnvironmentParams, o: CallOptions = {}): Promise<readonly Operation[]> {
    return this.call(22, p, o);
  }

  reboot(p: EnvironmentParams, o: CallOptions = {}): Promise<void> {
    return this.call(23, p, o);
  }

  resume(p: EnvironmentParams, o: CallOptions = {}): Promise<ResourceCollection<ArmResource>> {
    return this.call(24, p, o);
  }

  listAppServicePlans(p: EnvironmentParams, o: CallOptions = {}): Promise<ResourceCollection<ArmResource>> {
    return this.call(25, p, o);
  }

  listWebApps(p: EnvironmentParams, o: ListWebAppsOptions = {}): Promise<ResourceCollection<ArmResource>> {
    return this.call(26, p, o);
  }

  suspend(p: EnvironmentParams, o: CallOptions = {}): Promise<ResourceCollection<ArmResource>> {
    return this.call(27, p, o);
  }

  listUsages(p: EnvironmentParams, o: MetricsOptions = {}): Promise<CsmUsageQuotaCollection> {
    return this.call(28, p, o);
  }

  listWorkerPools(p: EnvironmentParams, o: CallOptions = {}): Promise<WorkerPoolCollection> {
    return this.call(29, p, o);
  }

  getWorkerPool(p: WorkerPoolParams, o: CallOptions = {}): Promise<WorkerPoolResource> {
    return this.call(30, p, o);
  }

  updateWorkerPool(p: WorkerPoolParams, body: WorkerPoolResource, o: CallOptions = {}): Promise<WorkerPoolResource> {
    return this.call(31, p, o, body);
  }

  createOrUpdateWorkerPool(p: WorkerPoolParams, body: WorkerPoolResource, o: CallOptions = {}): Promise<WorkerPoolResource> {
    return this.call(32, p, o, body);
  }

  listWorkerPoolInstanceMetricDefinitions(p: InstanceParams, o: CallOptions = {}): Promise<ResourceMetricDefinitionCollection> {
    return this.call(33, p, o);
  }

  listWorkerPoolInstanceMetrics(p: InstanceParams, o: MetricsOptions = {}): Promise<MetricCollection> {
    return this.call(34, p, o);
  }

  listWebWorkerMetricDefinitions(p: WorkerPoolParams, o: CallOptions = {}): Promise<ResourceMetricDefinitionCollection> {
    return this.call(35, p, o);
  }

  listWebWorkerMetrics(p: WorkerPoolParams, o: MetricsOptions = {}): Promise<MetricCollection> {
    return this.call(36, p, o);
  }

  listWorkerPoolSkus(p: WorkerPoolParams, o: CallOptions = {}): Promise<SkuInfoCollection> {
    return this.call(37, p, o);
  }

  listWebWorkerUsages(p: WorkerPoolParams, o: CallOptions = {}): Promise<UsageCollection> {
    return this.call(38, p, o);
  }

  /** Resolve the bearer token, collapsing concurrent refreshes into one flight. */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.refreshInFlight === null) {
      const refresh = this.accessToken;
      this.refreshInFlight = Promise.resolve()
        .then(() => refresh())
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return await this.refreshInFlight;
  }

  private call<T>(route: number, p: object = {}, o: CallOptions = {}, b?: unknown): Promise<T> {
    const r = ROUTES[route] as readonly [string, string, string];
    return this.request<T>(r[0], r[1], p, o, b);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    options: CallOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...options,
      "api-version": assertApiVersion(options.apiVersion ?? this.apiVersion),
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    if (payload !== undefined && new TextEncoder().encode(payload).length > 1_048_576) {
      throw new Error("Request payload exceeds the maximum allowed size");
    }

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
          headers.set(key, headerValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", headerValue("Authorization", `Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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
