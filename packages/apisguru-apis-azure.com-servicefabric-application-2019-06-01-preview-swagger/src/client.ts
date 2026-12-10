/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric application
 * resource provider API (`ServiceFabricManagementClient`, api-version
 * `2019-06-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const APP_TYPE_PATH = `${CLUSTER_PATH}/applicationTypes/{applicationTypeName}`;
const APP_TYPE_VERSION_PATH = `${APP_TYPE_PATH}/versions/{version}`;
const APPLICATION_PATH = `${CLUSTER_PATH}/applications/{applicationName}`;
const SERVICE_PATH = `${APPLICATION_PATH}/services/{serviceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ServiceFabric/operations", operationId: "Operations_List" },
  { method: "GET", path: `${CLUSTER_PATH}/applicationTypes`, operationId: "ApplicationTypes_List" },
  { method: "DELETE", path: APP_TYPE_PATH, operationId: "ApplicationTypes_Delete" },
  { method: "GET", path: APP_TYPE_PATH, operationId: "ApplicationTypes_Get" },
  { method: "PUT", path: APP_TYPE_PATH, operationId: "ApplicationTypes_Create" },
  { method: "GET", path: `${APP_TYPE_PATH}/versions`, operationId: "ApplicationTypeVersions_List" },
  { method: "DELETE", path: APP_TYPE_VERSION_PATH, operationId: "ApplicationTypeVersions_Delete" },
  { method: "GET", path: APP_TYPE_VERSION_PATH, operationId: "ApplicationTypeVersions_Get" },
  { method: "PUT", path: APP_TYPE_VERSION_PATH, operationId: "ApplicationTypeVersions_Create" },
  { method: "GET", path: `${CLUSTER_PATH}/applications`, operationId: "Applications_List" },
  { method: "DELETE", path: APPLICATION_PATH, operationId: "Applications_Delete" },
  { method: "GET", path: APPLICATION_PATH, operationId: "Applications_Get" },
  { method: "PATCH", path: APPLICATION_PATH, operationId: "Applications_Update" },
  { method: "PUT", path: APPLICATION_PATH, operationId: "Applications_Create" },
  { method: "GET", path: `${APPLICATION_PATH}/services`, operationId: "Services_List" },
  { method: "DELETE", path: SERVICE_PATH, operationId: "Services_Delete" },
  { method: "GET", path: SERVICE_PATH, operationId: "Services_Get" },
  { method: "PATCH", path: SERVICE_PATH, operationId: "Services_Update" },
  { method: "PUT", path: SERVICE_PATH, operationId: "Services_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Azure resource envelope shared by every resource in this API. */
export interface ProxyResource {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Application type name resource. */
export interface ApplicationTypeResource extends ProxyResource {
  readonly properties?: ApplicationTypeResourceProperties;
}

/** Properties of an application type name resource. */
export interface ApplicationTypeResourceProperties {
  readonly provisioningState?: string;
}

/** Collection of application type name resources. */
export interface ApplicationTypeResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationTypeResource[];
}

/** Application type version resource. */
export interface ApplicationTypeVersionResource extends ProxyResource {
  readonly properties?: ApplicationTypeVersionResourceProperties;
}

/** Properties of an application type version resource. */
export interface ApplicationTypeVersionResourceProperties {
  readonly appPackageUrl: string;
  readonly defaultParameterList?: Record<string, string>;
  readonly provisioningState?: string;
}

/** Collection of application type version resources. */
export interface ApplicationTypeVersionResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationTypeVersionResource[];
}

/** Capacity information for a custom resource balancing metric. */
export interface ApplicationMetricDescription {
  readonly maximumCapacity?: number;
  readonly name?: string;
  readonly reservationCapacity?: number;
  readonly totalApplicationCapacity?: number;
}

/** Health policy used to evaluate an application upgrade. */
export interface ArmServiceTypeHealthPolicy {
  readonly maxPercentUnhealthyPartitionsPerService?: number;
  readonly maxPercentUnhealthyReplicasPerPartition?: number;
  readonly maxPercentUnhealthyServices?: number;
}

/** Health policy per service type name. */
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

/** Upgrade policy of an application. */
export interface ApplicationUpgradePolicy {
  readonly applicationHealthPolicy?: ArmApplicationHealthPolicy;
  readonly forceRestart?: boolean;
  readonly rollingUpgradeMonitoringPolicy?: ArmRollingUpgradeMonitoringPolicy;
  readonly upgradeReplicaSetCheckTimeout?: string;
}

/** User assigned identity of an application. */
export interface ApplicationUserAssignedIdentity {
  readonly name: string;
  readonly principalId: string;
}

/** Application resource properties for patch operations. */
export interface ApplicationResourceUpdateProperties {
  readonly managedIdentities?: readonly ApplicationUserAssignedIdentity[];
  readonly maximumNodes?: number;
  readonly metrics?: readonly ApplicationMetricDescription[];
  readonly minimumNodes?: number;
  readonly parameters?: Record<string, string>;
  readonly removeApplicationCapacity?: boolean;
  readonly typeVersion?: string;
  readonly upgradePolicy?: ApplicationUpgradePolicy;
}

/** Application resource properties. */
export interface ApplicationResourceProperties extends ApplicationResourceUpdateProperties {
  readonly provisioningState?: string;
  readonly typeName?: string;
}

/** Application resource for patch operations. */
export interface ApplicationResourceUpdate extends ProxyResource {
  readonly properties?: ApplicationResourceUpdateProperties;
}

/** Application resource. */
export interface ApplicationResource extends ProxyResource {
  readonly identity?: ManagedIdentity;
  readonly properties?: ApplicationResourceProperties;
}

/** Collection of application resources. */
export interface ApplicationResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationResource[];
}

/** Managed identity of a resource. */
export interface ManagedIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: ManagedIdentityType;
  readonly userAssignedIdentities?: UserAssignedIdentityMap;
}

/** Managed identity type. */
export type ManagedIdentityType = "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";

/** User assigned identity payload. */
export interface UserAssignedIdentity {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** Map of user assigned identities keyed by ARM resource id. */
export type UserAssignedIdentityMap = Record<string, UserAssignedIdentity>;

/** Service correlation entry. */
export interface ServiceCorrelationDescription {
  readonly scheme: ServiceCorrelationScheme;
  readonly serviceName: string;
}

/** Service correlation scheme. */
export type ServiceCorrelationScheme = "Invalid" | "Affinity" | "AlignedAffinity" | "NonAlignedAffinity";

/** Move cost of a service. */
export type MoveCost = "Zero" | "Low" | "Medium" | "High";

/** Load metric of a service. */
export interface ServiceLoadMetricDescription {
  readonly defaultLoad?: number;
  readonly name: string;
  readonly primaryDefaultLoad?: number;
  readonly secondaryDefaultLoad?: number;
  readonly weight?: ServiceLoadMetricWeight;
}

/** Weight of a service load metric. */
export type ServiceLoadMetricWeight = "Zero" | "Low" | "Medium" | "High";

/** Placement policy type of a service. */
export type ServicePlacementPolicyType =
  | "Invalid"
  | "InvalidDomain"
  | "RequiredDomain"
  | "PreferredPrimaryDomain"
  | "RequiredDomainDistribution"
  | "NonPartiallyPlaceService";

/** Placement policy of a service. */
export interface ServicePlacementPolicyDescription {
  readonly Type: ServicePlacementPolicyType;
}

/** Partition scheme kind. */
export type PartitionScheme = "Invalid" | "Singleton" | "UniformInt64Range" | "Named";

/** Description of how a service is partitioned. */
export interface PartitionSchemeDescription {
  readonly partitionScheme: PartitionScheme;
}

/** Kind of a service. */
export type ServiceKind = "Invalid" | "Stateless" | "Stateful";

/** Service package activation mode. */
export type ArmServicePackageActivationMode = "SharedProcess" | "ExclusiveProcess";

/** Common service resource properties. */
export interface ServiceResourcePropertiesBase {
  readonly correlationScheme?: readonly ServiceCorrelationDescription[];
  readonly defaultMoveCost?: MoveCost;
  readonly placementConstraints?: string;
  readonly serviceLoadMetrics?: readonly ServiceLoadMetricDescription[];
  readonly servicePlacementPolicies?: readonly ServicePlacementPolicyDescription[];
}

/** Service resource properties for patch operations. */
export interface ServiceResourceUpdateProperties extends ServiceResourcePropertiesBase {
  readonly serviceKind: ServiceKind;
}

/** Service resource properties. */
export interface ServiceResourceProperties extends ServiceResourcePropertiesBase {
  readonly partitionDescription?: PartitionSchemeDescription;
  readonly provisioningState?: string;
  readonly serviceKind: ServiceKind;
  readonly servicePackageActivationMode?: ArmServicePackageActivationMode;
  readonly serviceTypeName?: string;
}

/** Service resource for patch operations. */
export interface ServiceResourceUpdate extends ProxyResource {
  readonly properties?: ServiceResourceUpdateProperties;
}

/** Service resource. */
export interface ServiceResource extends ProxyResource {
  readonly properties?: ServiceResourceProperties;
}

/** Collection of service resources. */
export interface ServiceResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ServiceResource[];
}

/** Display information of an operation. */
export interface AvailableOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One available operation. */
export interface OperationResult {
  readonly display?: AvailableOperationDisplay;
  readonly name?: string;
  readonly nextLink?: string;
  readonly origin?: string;
}

/** Result of listing available operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationResult[];
}

/** Error detail payload. */
export interface ErrorModelError {
  readonly code?: string;
  readonly message?: string;
}

/** Error payload returned by the service. */
export interface ErrorModel {
  readonly error?: ErrorModelError;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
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

/** Parameters addressing one Service Fabric cluster. */
export interface ClusterParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly clusterName: string;
}

/** Parameters addressing one application type name resource. */
export interface ApplicationTypeParams extends ClusterParams {
  readonly applicationTypeName: string;
}

/** Parameters addressing one application type version resource. */
export interface ApplicationTypeVersionParams extends ApplicationTypeParams {
  readonly version: string;
}

/** Parameters addressing one application resource. */
export interface ApplicationParams extends ClusterParams {
  readonly applicationName: string;
}

/** Parameters addressing one service resource. */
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
const DEFAULT_API_VERSION = "2019-06-01-preview";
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
 * const client = new OrchidClient({ accessToken });
 * const apps = await client.applicationsList({ subscriptionId, resourceGroupName, clusterName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
      const value = pathParams[key];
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /providers/Microsoft.ServiceFabric/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ServiceFabric/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET .../applicationTypes` — list application type name resources. */
  async applicationTypesList(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeResourceList> {
    return this.request<ApplicationTypeResourceList>(
      "GET",
      `${CLUSTER_PATH}/applicationTypes`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../applicationTypes/{applicationTypeName}` — get one application type. */
  async applicationTypesGet(
    params: ApplicationTypeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeResource> {
    return this.request<ApplicationTypeResource>("GET", APP_TYPE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../applicationTypes/{applicationTypeName}` — create or update an application type. */
  async applicationTypesCreate(
    params: ApplicationTypeParams,
    body: ApplicationTypeResource,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeResource> {
    return this.request<ApplicationTypeResource>("PUT", APP_TYPE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../applicationTypes/{applicationTypeName}` — delete an application type (long running). */
  async applicationTypesDelete(params: ApplicationTypeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", APP_TYPE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../applicationTypes/{applicationTypeName}/versions` — list versions. */
  async applicationTypeVersionsList(
    params: ApplicationTypeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeVersionResourceList> {
    return this.request<ApplicationTypeVersionResourceList>(
      "GET",
      `${APP_TYPE_PATH}/versions`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../versions/{version}` — get one application type version. */
  async applicationTypeVersionsGet(
    params: ApplicationTypeVersionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeVersionResource> {
    return this.request<ApplicationTypeVersionResource>("GET", APP_TYPE_VERSION_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../versions/{version}` — create or update a version (long running). */
  async applicationTypeVersionsCreate(
    params: ApplicationTypeVersionParams,
    body: ApplicationTypeVersionResource,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeVersionResource> {
    return this.request<ApplicationTypeVersionResource>("PUT", APP_TYPE_VERSION_PATH, { ...params }, body, options);
  }

  /** `DELETE .../versions/{version}` — delete a version (long running). */
  async applicationTypeVersionsDelete(
    params: ApplicationTypeVersionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", APP_TYPE_VERSION_PATH, { ...params }, undefined, options);
  }

  /** `GET .../applications` — list application resources. */
  async applicationsList(params: ClusterParams, options: RequestOptions = {}): Promise<ApplicationResourceList> {
    return this.request<ApplicationResourceList>(
      "GET",
      `${CLUSTER_PATH}/applications`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationName}` — get one application. */
  async applicationsGet(params: ApplicationParams, options: RequestOptions = {}): Promise<ApplicationResource> {
    return this.request<ApplicationResource>("GET", APPLICATION_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../applications/{applicationName}` — create or update an application (long running). */
  async applicationsCreate(
    params: ApplicationParams,
    body: ApplicationResource,
    options: RequestOptions = {}
  ): Promise<ApplicationResource> {
    return this.request<ApplicationResource>("PUT", APPLICATION_PATH, { ...params }, body, options);
  }

  /** `PATCH .../applications/{applicationName}` — update an application (long running). */
  async applicationsUpdate(
    params: ApplicationParams,
    body: ApplicationResourceUpdate,
    options: RequestOptions = {}
  ): Promise<ApplicationResource> {
    return this.request<ApplicationResource>("PATCH", APPLICATION_PATH, { ...params }, body, options);
  }

  /** `DELETE .../applications/{applicationName}` — delete an application (long running). */
  async applicationsDelete(params: ApplicationParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", APPLICATION_PATH, { ...params }, undefined, options);
  }

  /** `GET .../applications/{applicationName}/services` — list service resources. */
  async servicesList(params: ApplicationParams, options: RequestOptions = {}): Promise<ServiceResourceList> {
    return this.request<ServiceResourceList>(
      "GET",
      `${APPLICATION_PATH}/services`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../services/{serviceName}` — get one service. */
  async servicesGet(params: ServiceParams, options: RequestOptions = {}): Promise<ServiceResource> {
    return this.request<ServiceResource>("GET", SERVICE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../services/{serviceName}` — create or update a service (long running). */
  async servicesCreate(
    params: ServiceParams,
    body: ServiceResource,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PUT", SERVICE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../services/{serviceName}` — update a service (long running). */
  async servicesUpdate(
    params: ServiceParams,
    body: ServiceResourceUpdate,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PATCH", SERVICE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../services/{serviceName}` — delete a service (long running). */
  async servicesDelete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
