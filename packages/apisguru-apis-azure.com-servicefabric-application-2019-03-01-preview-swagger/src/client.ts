/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Resource Provider
 * application API (`apisguru-apis-azure.com-servicefabric-application-2019-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template identifying one Service Fabric cluster. */
const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
/** Path template identifying the application type collection of a cluster. */
const TYPES_PATH = `${CLUSTER_PATH}/applicationTypes`;
/** Path template identifying one application type name resource. */
const TYPE_PATH = `${TYPES_PATH}/{applicationTypeName}`;
/** Path template identifying the application type version collection. */
const VERSIONS_PATH = `${TYPE_PATH}/versions`;
/** Path template identifying one application type version resource. */
const VERSION_PATH = `${VERSIONS_PATH}/{version}`;
/** Path template identifying the application collection of a cluster. */
const APPLICATIONS_PATH = `${CLUSTER_PATH}/applications`;
/** Path template identifying one application resource. */
const APPLICATION_PATH = `${APPLICATIONS_PATH}/{applicationName}`;
/** Path template identifying the service collection of an application. */
const SERVICES_PATH = `${APPLICATION_PATH}/services`;
/** Path template identifying one service resource. */
const SERVICE_PATH = `${SERVICES_PATH}/{serviceName}`;
/** Path template listing the resource provider operations. */
const OPERATIONS_PATH = "/providers/Microsoft.ServiceFabric/operations";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: TYPES_PATH, operationId: "ApplicationTypes_List" },
  { method: "DELETE", path: TYPE_PATH, operationId: "ApplicationTypes_Delete" },
  { method: "GET", path: TYPE_PATH, operationId: "ApplicationTypes_Get" },
  { method: "PUT", path: TYPE_PATH, operationId: "ApplicationTypes_Create" },
  { method: "GET", path: VERSIONS_PATH, operationId: "ApplicationTypeVersions_List" },
  { method: "DELETE", path: VERSION_PATH, operationId: "ApplicationTypeVersions_Delete" },
  { method: "GET", path: VERSION_PATH, operationId: "ApplicationTypeVersions_Get" },
  { method: "PUT", path: VERSION_PATH, operationId: "ApplicationTypeVersions_Create" },
  { method: "GET", path: APPLICATIONS_PATH, operationId: "Applications_List" },
  { method: "DELETE", path: APPLICATION_PATH, operationId: "Applications_Delete" },
  { method: "GET", path: APPLICATION_PATH, operationId: "Applications_Get" },
  { method: "PATCH", path: APPLICATION_PATH, operationId: "Applications_Update" },
  { method: "PUT", path: APPLICATION_PATH, operationId: "Applications_Create" },
  { method: "GET", path: SERVICES_PATH, operationId: "Services_List" },
  { method: "DELETE", path: SERVICE_PATH, operationId: "Services_Delete" },
  { method: "GET", path: SERVICE_PATH, operationId: "Services_Get" },
  { method: "PATCH", path: SERVICE_PATH, operationId: "Services_Update" },
  { method: "PUT", path: SERVICE_PATH, operationId: "Services_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Azure resource envelope shared by every Service Fabric application resource. */
export interface ProxyResource {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Display metadata of an available resource provider operation. */
export interface AvailableOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One available resource provider operation. */
export interface OperationResult {
  readonly display?: AvailableOperationDisplay;
  readonly name?: string;
  readonly nextLink?: string;
  readonly origin?: string;
}

/** Paged list of available resource provider operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationResult[];
}

/** The structure of an error response. */
export interface ErrorModelError {
  readonly code?: string;
  readonly message?: string;
}

/** Error envelope returned by the Service Fabric resource provider. */
export interface ErrorModel {
  readonly error?: ErrorModelError;
}

/** Properties of an application type name resource. */
export interface ApplicationTypeResourceProperties {
  readonly provisioningState?: string;
}

/** The application type name resource. */
export interface ApplicationTypeResource extends ProxyResource {
  readonly properties?: ApplicationTypeResourceProperties;
}

/** Paged list of application type name resources. */
export interface ApplicationTypeResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationTypeResource[];
}

/** Properties of an application type version resource. */
export interface ApplicationTypeVersionResourceProperties {
  readonly appPackageUrl: string;
  readonly defaultParameterList?: Record<string, string>;
  readonly provisioningState?: string;
}

/** An application type version resource. */
export interface ApplicationTypeVersionResource extends ProxyResource {
  readonly properties?: ApplicationTypeVersionResourceProperties;
}

/** Paged list of application type version resources. */
export interface ApplicationTypeVersionResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationTypeVersionResource[];
}

/** Capacity description of one custom application metric. */
export interface ApplicationMetricDescription {
  readonly maximumCapacity?: number;
  readonly name?: string;
  readonly reservationCapacity?: number;
  readonly totalApplicationCapacity?: number;
}

/** Health policy of one service type. */
export interface ArmServiceTypeHealthPolicy {
  readonly maxPercentUnhealthyPartitionsPerService?: number;
  readonly maxPercentUnhealthyReplicasPerPartition?: number;
  readonly maxPercentUnhealthyServices?: number;
}

/** Health policy map keyed by service type name. */
export type ArmServiceTypeHealthPolicyMap = Record<string, ArmServiceTypeHealthPolicy>;

/** Health policy of an application. */
export interface ArmApplicationHealthPolicy {
  readonly considerWarningAsError?: boolean;
  readonly defaultServiceTypeHealthPolicy?: ArmServiceTypeHealthPolicy;
  readonly maxPercentUnhealthyDeployedApplications?: number;
  readonly serviceTypeHealthPolicyMap?: ArmServiceTypeHealthPolicyMap;
}

/** Rolling upgrade monitoring policy. */
export interface ArmRollingUpgradeMonitoringPolicy {
  readonly failureAction?: "Rollback" | "Manual";
  readonly healthCheckRetryTimeout?: string;
  readonly healthCheckStableDuration?: string;
  readonly healthCheckWaitDuration?: string;
  readonly upgradeDomainTimeout?: string;
  readonly upgradeTimeout?: string;
}

/** Policy applied to a monitored application upgrade. */
export interface ApplicationUpgradePolicy {
  readonly applicationHealthPolicy?: ArmApplicationHealthPolicy;
  readonly forceRestart?: boolean;
  readonly rollingUpgradeMonitoringPolicy?: ArmRollingUpgradeMonitoringPolicy;
  readonly upgradeReplicaSetCheckTimeout?: string;
}

/** Mutable application properties accepted by PATCH. */
export interface ApplicationResourceUpdateProperties {
  readonly maximumNodes?: number;
  readonly metrics?: readonly ApplicationMetricDescription[];
  readonly minimumNodes?: number;
  readonly parameters?: Record<string, string>;
  readonly removeApplicationCapacity?: boolean;
  readonly typeVersion?: string;
  readonly upgradePolicy?: ApplicationUpgradePolicy;
}

/** Properties of an application resource. */
export interface ApplicationResourceProperties extends ApplicationResourceUpdateProperties {
  readonly provisioningState?: string;
  readonly typeName?: string;
}

/** The application resource for patch operations. */
export interface ApplicationResourceUpdate extends ProxyResource {
  readonly properties?: ApplicationResourceUpdateProperties;
}

/** The application resource. */
export interface ApplicationResource extends ProxyResource {
  readonly properties?: ApplicationResourceProperties;
}

/** Paged list of application resources. */
export interface ApplicationResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationResource[];
}

/** Move cost of a service. */
export type MoveCost = "Zero" | "Low" | "Medium" | "High";

/** Kind of a Service Fabric service. */
export type ServiceKind = "Invalid" | "Stateless" | "Stateful";

/** Weight of a service load metric. */
export type ServiceLoadMetricWeight = "Zero" | "Low" | "Medium" | "High";

/** Correlation scheme between services. */
export type ServiceCorrelationScheme = "Invalid" | "Affinity" | "AlignedAffinity" | "NonAlignedAffinity";

/** Partition scheme discriminator. */
export type PartitionScheme = "Invalid" | "Singleton" | "UniformInt64Range" | "Named";

/** Placement policy discriminator. */
export type ServicePlacementPolicyType =
  | "Invalid"
  | "InvalidDomain"
  | "RequiredDomain"
  | "PreferredPrimaryDomain"
  | "RequiredDomainDistribution"
  | "NonPartiallyPlaceService";

/** Metric used to load balance a service. */
export interface ServiceLoadMetricDescription {
  readonly defaultLoad?: number;
  readonly name: string;
  readonly primaryDefaultLoad?: number;
  readonly secondaryDefaultLoad?: number;
  readonly weight?: ServiceLoadMetricWeight;
}

/** Correlation between the service and another service. */
export interface ServiceCorrelationDescription {
  readonly scheme: ServiceCorrelationScheme;
  readonly serviceName: string;
}

/** Placement policy of a service. */
export interface ServicePlacementPolicyDescription {
  readonly Type: ServicePlacementPolicyType;
}

/** Describes how a service is partitioned. */
export interface PartitionSchemeDescription {
  readonly partitionScheme: PartitionScheme;
}

/** Singleton (non-partitioned) scheme description. */
export interface SingletonPartitionSchemeDescription extends PartitionSchemeDescription {
  readonly partitionScheme: "Singleton";
}

/** Named partition scheme description. */
export interface NamedPartitionSchemeDescription extends PartitionSchemeDescription {
  readonly Count: number;
  readonly Names: readonly string[];
  readonly partitionScheme: "Named";
}

/** Int64 range partition scheme description. */
export interface UniformInt64RangePartitionSchemeDescription extends PartitionSchemeDescription {
  readonly Count: number;
  readonly HighKey: string;
  readonly LowKey: string;
  readonly partitionScheme: "UniformInt64Range";
}

/** Common service properties. */
export interface ServiceResourcePropertiesBase {
  readonly correlationScheme?: readonly ServiceCorrelationDescription[];
  readonly defaultMoveCost?: MoveCost;
  readonly placementConstraints?: string;
  readonly serviceLoadMetrics?: readonly ServiceLoadMetricDescription[];
  readonly servicePlacementPolicies?: readonly ServicePlacementPolicyDescription[];
}

/** Properties of a service resource. */
export interface ServiceResourceProperties extends ServiceResourcePropertiesBase {
  readonly partitionDescription?: PartitionSchemeDescription;
  readonly provisioningState?: string;
  readonly serviceKind: ServiceKind;
  readonly servicePackageActivationMode?: "SharedProcess" | "ExclusiveProcess";
  readonly serviceTypeName?: string;
}

/** Stateless service properties. */
export interface StatelessServiceProperties extends ServiceResourceProperties {
  readonly instanceCount?: number;
  readonly serviceKind: "Stateless";
}

/** Stateful service properties. */
export interface StatefulServiceProperties extends ServiceResourceProperties {
  readonly hasPersistedState?: boolean;
  readonly minReplicaSetSize?: number;
  readonly quorumLossWaitDuration?: string;
  readonly replicaRestartWaitDuration?: string;
  readonly standByReplicaKeepDuration?: string;
  readonly targetReplicaSetSize?: number;
}

/** The service resource. */
export interface ServiceResource extends ProxyResource {
  readonly properties?: ServiceResourceProperties;
}

/** Properties of a service resource for patch operations. */
export interface ServiceResourceUpdateProperties extends ServiceResourcePropertiesBase {
  readonly serviceKind: ServiceKind;
}

/** The service resource for patch operations. */
export interface ServiceResourceUpdate extends ProxyResource {
  readonly properties?: ServiceResourceUpdateProperties;
}

/** Paged list of service resources. */
export interface ServiceResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ServiceResource[];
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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one Service Fabric cluster. */
export interface ClusterParams {
  readonly resourceGroupName: string;
  readonly clusterName: string;
}

/** Parameters identifying one application type name resource. */
export interface ApplicationTypeParams extends ClusterParams {
  readonly applicationTypeName: string;
}

/** Parameters identifying one application type version resource. */
export interface ApplicationTypeVersionParams extends ApplicationTypeParams {
  readonly version: string;
}

/** Parameters identifying one application resource. */
export interface ApplicationParams extends ClusterParams {
  readonly applicationName: string;
}

/** Parameters identifying one service resource. */
export interface ServiceParams extends ApplicationParams {
  readonly serviceName: string;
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
const DEFAULT_API_VERSION = "2019-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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

/**
 * Typed client for the Azure Service Fabric application resource provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const apps = await client.listApplications({ resourceGroupName, clusterName });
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

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ServiceFabric/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, {}, undefined, options);
  }

  /** `GET .../applicationTypes` — list application type name resources. */
  async listApplicationTypes(params: ClusterParams, options: RequestOptions = {}): Promise<ApplicationTypeResourceList> {
    return this.request<ApplicationTypeResourceList>("GET", TYPES_PATH, { ...params }, undefined, options);
  }

  /** `GET .../applicationTypes/{applicationTypeName}` — get one application type. */
  async getApplicationType(
    params: ApplicationTypeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeResource> {
    return this.request<ApplicationTypeResource>("GET", TYPE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../applicationTypes/{applicationTypeName}` — create or update an application type. */
  async createApplicationType(
    params: ApplicationTypeParams,
    body: ApplicationTypeResource,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeResource> {
    return this.request<ApplicationTypeResource>("PUT", TYPE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../applicationTypes/{applicationTypeName}` — delete an application type. */
  async deleteApplicationType(params: ApplicationTypeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", TYPE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../versions` — list application type version resources. */
  async listApplicationTypeVersions(
    params: ApplicationTypeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeVersionResourceList> {
    return this.request<ApplicationTypeVersionResourceList>("GET", VERSIONS_PATH, { ...params }, undefined, options);
  }

  /** `GET .../versions/{version}` — get one application type version. */
  async getApplicationTypeVersion(
    params: ApplicationTypeVersionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeVersionResource> {
    return this.request<ApplicationTypeVersionResource>("GET", VERSION_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../versions/{version}` — create or update an application type version. */
  async createApplicationTypeVersion(
    params: ApplicationTypeVersionParams,
    body: ApplicationTypeVersionResource,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeVersionResource> {
    return this.request<ApplicationTypeVersionResource>("PUT", VERSION_PATH, { ...params }, body, options);
  }

  /** `DELETE .../versions/{version}` — delete an application type version. */
  async deleteApplicationTypeVersion(params: ApplicationTypeVersionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", VERSION_PATH, { ...params }, undefined, options);
  }

  /** `GET .../applications` — list application resources. */
  async listApplications(params: ClusterParams, options: RequestOptions = {}): Promise<ApplicationResourceList> {
    return this.request<ApplicationResourceList>("GET", APPLICATIONS_PATH, { ...params }, undefined, options);
  }

  /** `GET .../applications/{applicationName}` — get one application. */
  async getApplication(params: ApplicationParams, options: RequestOptions = {}): Promise<ApplicationResource> {
    return this.request<ApplicationResource>("GET", APPLICATION_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../applications/{applicationName}` — create or update an application. */
  async createApplication(
    params: ApplicationParams,
    body: ApplicationResource,
    options: RequestOptions = {}
  ): Promise<ApplicationResource> {
    return this.request<ApplicationResource>("PUT", APPLICATION_PATH, { ...params }, body, options);
  }

  /** `PATCH .../applications/{applicationName}` — update an application. */
  async updateApplication(
    params: ApplicationParams,
    body: ApplicationResourceUpdate,
    options: RequestOptions = {}
  ): Promise<ApplicationResource> {
    return this.request<ApplicationResource>("PATCH", APPLICATION_PATH, { ...params }, body, options);
  }

  /** `DELETE .../applications/{applicationName}` — delete an application. */
  async deleteApplication(params: ApplicationParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", APPLICATION_PATH, { ...params }, undefined, options);
  }

  /** `GET .../applications/{applicationName}/services` — list service resources. */
  async listServices(params: ApplicationParams, options: RequestOptions = {}): Promise<ServiceResourceList> {
    return this.request<ServiceResourceList>("GET", SERVICES_PATH, { ...params }, undefined, options);
  }

  /** `GET .../services/{serviceName}` — get one service. */
  async getService(params: ServiceParams, options: RequestOptions = {}): Promise<ServiceResource> {
    return this.request<ServiceResource>("GET", SERVICE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../services/{serviceName}` — create or update a service. */
  async createService(
    params: ServiceParams,
    body: ServiceResource,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PUT", SERVICE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../services/{serviceName}` — update a service. */
  async updateService(
    params: ServiceParams,
    body: ServiceResourceUpdate,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PATCH", SERVICE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../services/{serviceName}` — delete a service. */
  async deleteService(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SERVICE_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
