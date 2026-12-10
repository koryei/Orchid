/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Application
 * resource provider REST API (2017-07-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ProxyResource {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
}

export interface ErrorModelError {
  code?: string;
  message?: string;
}

export interface ErrorModel {
  error?: ErrorModelError;
}

export interface AvailableOperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface OperationResult {
  display?: AvailableOperationDisplay;
  name?: string;
  nextLink?: string;
  origin?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: OperationResult[];
}

export interface ApplicationTypeResourceProperties {
  provisioningState?: string;
}

export interface ApplicationTypeResource extends ProxyResource {
  properties?: ApplicationTypeResourceProperties;
}

export interface ApplicationTypeResourceList {
  value?: ApplicationTypeResource[];
}

export type ApplicationTypeParameterList = Record<string, string>;

export interface ApplicationTypeVersionResourceProperties {
  appPackageUrl?: string;
  defaultParameterList?: ApplicationTypeParameterList;
  provisioningState?: string;
}

export interface ApplicationTypeVersionResource extends ProxyResource {
  properties?: ApplicationTypeVersionResourceProperties;
}

export interface ApplicationTypeVersionResourceList {
  value?: ApplicationTypeVersionResource[];
}

export interface ApplicationMetricDescription {
  MaximumCapacity?: number;
  Name?: string;
  ReservationCapacity?: number;
  TotalApplicationCapacity?: number;
}

export type ApplicationParameterList = Record<string, string>;

export interface ArmServiceTypeHealthPolicy {
  maxPercentUnhealthyPartitionsPerService?: number;
  maxPercentUnhealthyReplicasPerPartition?: number;
  maxPercentUnhealthyServices?: number;
}

export type ArmServiceTypeHealthPolicyMap = Record<string, ArmServiceTypeHealthPolicy>;

export interface ArmApplicationHealthPolicy {
  ConsiderWarningAsError?: boolean;
  DefaultServiceTypeHealthPolicy?: ArmServiceTypeHealthPolicy;
  MaxPercentUnhealthyDeployedApplications?: number;
  ServiceTypeHealthPolicyMap?: ArmServiceTypeHealthPolicyMap;
}

export type UpgradeFailureAction = "Rollback" | "Manual";

export interface ArmRollingUpgradeMonitoringPolicy {
  failureAction?: UpgradeFailureAction;
  healthCheckRetryTimeout?: string;
  healthCheckStableDuration?: string;
  healthCheckWaitDuration?: string;
  upgradeDomainTimeout?: string;
  upgradeTimeout?: string;
}

export interface ApplicationUpgradePolicy {
  applicationHealthPolicy?: ArmApplicationHealthPolicy;
  forceRestart?: boolean;
  rollingUpgradeMonitoringPolicy?: ArmRollingUpgradeMonitoringPolicy;
  upgradeReplicaSetCheckTimeout?: string;
}

export interface ApplicationResourceUpdateProperties {
  maximumNodes?: number;
  metrics?: ApplicationMetricDescription[];
  minimumNodes?: number;
  parameters?: ApplicationParameterList;
  removeApplicationCapacity?: boolean;
  typeVersion?: string;
  upgradePolicy?: ApplicationUpgradePolicy;
}

export interface ApplicationResourceProperties extends ApplicationResourceUpdateProperties {
  provisioningState?: string;
  typeName?: string;
}

export interface ApplicationResource extends ProxyResource {
  properties?: ApplicationResourceProperties;
}

export interface ApplicationResourceUpdate extends ProxyResource {
  properties?: ApplicationResourceUpdateProperties;
}

export interface ApplicationResourceList {
  value?: ApplicationResource[];
}

export type PartitionScheme = "Invalid" | "Singleton" | "UniformInt64Range" | "Named";

export interface PartitionSchemeDescription {
  PartitionScheme: PartitionScheme;
}

export type ServiceKind = "Invalid" | "Stateless" | "Stateful";

export type MoveCost = "Zero" | "Low" | "Medium" | "High";

export type ServiceLoadMetricWeight = "Zero" | "Low" | "Medium" | "High";

export interface ServiceLoadMetricDescription {
  DefaultLoad?: number;
  Name: string;
  PrimaryDefaultLoad?: number;
  SecondaryDefaultLoad?: number;
  Weight?: ServiceLoadMetricWeight;
}

export type ServiceCorrelationScheme = "Invalid" | "Affinity" | "AlignedAffinity" | "NonAlignedAffinity";

export interface ServiceCorrelationDescription {
  Scheme: ServiceCorrelationScheme;
  ServiceName: string;
}

export type ServicePlacementPolicyType =
  | "Invalid"
  | "InvalidDomain"
  | "RequiredDomain"
  | "PreferredPrimaryDomain"
  | "RequiredDomainDistribution"
  | "NonPartiallyPlaceService";

export interface ServicePlacementPolicyDescription {
  Type: ServicePlacementPolicyType;
}

export interface ServiceResourcePropertiesBase {
  correlationScheme?: ServiceCorrelationDescription[];
  defaultMoveCost?: MoveCost;
  placementConstraints?: string;
  serviceLoadMetrics?: ServiceLoadMetricDescription[];
  servicePlacementPolicies?: ServicePlacementPolicyDescription[];
}

export interface ServiceResourceProperties extends ServiceResourcePropertiesBase {
  partitionDescription?: PartitionSchemeDescription;
  provisioningState?: string;
  serviceKind: ServiceKind;
  serviceTypeName?: string;
}

export interface ServiceResourceUpdateProperties extends ServiceResourcePropertiesBase {
  serviceKind: ServiceKind;
}

export interface ServiceResource extends ProxyResource {
  properties?: ServiceResourceProperties;
}

export interface ServiceResourceUpdate extends ProxyResource {
  properties?: ServiceResourceUpdateProperties;
}

export interface ServiceResourceList {
  value?: ServiceResource[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ClusterScope extends ResourceGroupScope {
  clusterName: string;
}

export interface ApplicationTypeScope extends ClusterScope {
  applicationTypeName: string;
}

export interface ApplicationTypeVersionScope extends ApplicationTypeScope {
  version: string;
}

export interface ApplicationScope extends ClusterScope {
  applicationName: string;
}

export interface ServiceScope extends ApplicationScope {
  serviceName: string;
}

export interface CreateApplicationTypeParams extends ApplicationTypeScope {
  body: ApplicationTypeResource;
}

export interface CreateApplicationTypeVersionParams extends ApplicationTypeVersionScope {
  body: ApplicationTypeVersionResource;
}

export interface CreateApplicationParams extends ApplicationScope {
  body: ApplicationResource;
}

export interface UpdateApplicationParams extends ApplicationScope {
  body: ApplicationResourceUpdate;
}

export interface CreateServiceParams extends ServiceScope {
  body: ServiceResource;
}

export interface UpdateServiceParams extends ServiceScope {
  body: ServiceResourceUpdate;
}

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

const CLUSTER_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.ServiceFabric/operations", operationId: "Operations_List" },
  { method: "GET", path: `${CLUSTER_PREFIX}/applicationTypes`, operationId: "ApplicationTypes_List" },
  { method: "DELETE", path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}`, operationId: "ApplicationTypes_Delete" },
  { method: "GET", path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}`, operationId: "ApplicationTypes_Get" },
  { method: "PUT", path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}`, operationId: "ApplicationTypes_Create" },
  { method: "GET", path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions`, operationId: "ApplicationTypeVersions_List" },
  { method: "DELETE", path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions/{version}`, operationId: "ApplicationTypeVersions_Delete" },
  { method: "GET", path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions/{version}`, operationId: "ApplicationTypeVersions_Get" },
  { method: "PUT", path: `${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions/{version}`, operationId: "ApplicationTypeVersions_Create" },
  { method: "GET", path: `${CLUSTER_PREFIX}/applications`, operationId: "Applications_List" },
  { method: "DELETE", path: `${CLUSTER_PREFIX}/applications/{applicationName}`, operationId: "Applications_Delete" },
  { method: "GET", path: `${CLUSTER_PREFIX}/applications/{applicationName}`, operationId: "Applications_Get" },
  { method: "PATCH", path: `${CLUSTER_PREFIX}/applications/{applicationName}`, operationId: "Applications_Update" },
  { method: "PUT", path: `${CLUSTER_PREFIX}/applications/{applicationName}`, operationId: "Applications_Create" },
  { method: "GET", path: `${CLUSTER_PREFIX}/applications/{applicationName}/services`, operationId: "Services_List" },
  { method: "DELETE", path: `${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}`, operationId: "Services_Delete" },
  { method: "GET", path: `${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}`, operationId: "Services_Get" },
  { method: "PATCH", path: `${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}`, operationId: "Services_Update" },
  { method: "PUT", path: `${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}`, operationId: "Services_Create" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-07-01-preview";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ServiceFabricApplicationClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined> = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private clusterPath(suffix: string, scope: ClusterScope): string {
    return buildPath(`${CLUSTER_PREFIX}${suffix}`, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      clusterName: requireValue("clusterName", scope.clusterName),
    });
  }

  private applicationTypePath(suffix: string, scope: ApplicationTypeScope): string {
    return buildPath(`${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}${suffix}`, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      clusterName: requireValue("clusterName", scope.clusterName),
      applicationTypeName: requireValue("applicationTypeName", scope.applicationTypeName),
    });
  }

  private applicationTypeVersionPath(suffix: string, scope: ApplicationTypeVersionScope): string {
    return buildPath(`${CLUSTER_PREFIX}/applicationTypes/{applicationTypeName}/versions/{version}${suffix}`, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      clusterName: requireValue("clusterName", scope.clusterName),
      applicationTypeName: requireValue("applicationTypeName", scope.applicationTypeName),
      version: requireValue("version", scope.version),
    });
  }

  private applicationPath(suffix: string, scope: ApplicationScope): string {
    return buildPath(`${CLUSTER_PREFIX}/applications/{applicationName}${suffix}`, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      clusterName: requireValue("clusterName", scope.clusterName),
      applicationName: requireValue("applicationName", scope.applicationName),
    });
  }

  private servicePath(suffix: string, scope: ServiceScope): string {
    return buildPath(`${CLUSTER_PREFIX}/applications/{applicationName}/services/{serviceName}${suffix}`, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      clusterName: requireValue("clusterName", scope.clusterName),
      applicationName: requireValue("applicationName", scope.applicationName),
      serviceName: requireValue("serviceName", scope.serviceName),
    });
  }

  /** Lists all available Service Fabric resource provider API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.ServiceFabric/operations");
  }

  /** Gets the list of application type name resources in a cluster. */
  async listApplicationTypes(params: ClusterScope): Promise<ApplicationTypeResourceList | undefined> {
    return this.request<ApplicationTypeResourceList | undefined>("GET", this.clusterPath("/applicationTypes", params));
  }

  /** Gets a single application type name resource. */
  async getApplicationType(params: ApplicationTypeScope): Promise<ApplicationTypeResource | undefined> {
    return this.request<ApplicationTypeResource | undefined>("GET", this.applicationTypePath("", params));
  }

  /** Deletes an application type name resource. */
  async deleteApplicationType(params: ApplicationTypeScope): Promise<void> {
    await this.request<undefined>("DELETE", this.applicationTypePath("", params));
  }

  /** Creates or updates an application type name resource. */
  async createApplicationType(params: CreateApplicationTypeParams): Promise<ApplicationTypeResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ApplicationTypeResource | undefined>(
      "PUT",
      this.applicationTypePath("", params),
      {},
      params.body
    );
  }

  /** Gets the list of application type version resources. */
  async listApplicationTypeVersions(
    params: ApplicationTypeScope
  ): Promise<ApplicationTypeVersionResourceList | undefined> {
    return this.request<ApplicationTypeVersionResourceList | undefined>(
      "GET",
      this.applicationTypePath("/versions", params)
    );
  }

  /** Gets a single application type version resource. */
  async getApplicationTypeVersion(
    params: ApplicationTypeVersionScope
  ): Promise<ApplicationTypeVersionResource | undefined> {
    return this.request<ApplicationTypeVersionResource | undefined>("GET", this.applicationTypeVersionPath("", params));
  }

  /** Deletes an application type version resource. */
  async deleteApplicationTypeVersion(params: ApplicationTypeVersionScope): Promise<void> {
    await this.request<undefined>("DELETE", this.applicationTypeVersionPath("", params));
  }

  /** Creates or updates an application type version resource. */
  async createApplicationTypeVersion(
    params: CreateApplicationTypeVersionParams
  ): Promise<ApplicationTypeVersionResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ApplicationTypeVersionResource | undefined>(
      "PUT",
      this.applicationTypeVersionPath("", params),
      {},
      params.body
    );
  }

  /** Gets the list of application resources in a cluster. */
  async listApplications(params: ClusterScope): Promise<ApplicationResourceList | undefined> {
    return this.request<ApplicationResourceList | undefined>("GET", this.clusterPath("/applications", params));
  }

  /** Gets a single application resource. */
  async getApplication(params: ApplicationScope): Promise<ApplicationResource | undefined> {
    return this.request<ApplicationResource | undefined>("GET", this.applicationPath("", params));
  }

  /** Deletes an application resource. */
  async deleteApplication(params: ApplicationScope): Promise<void> {
    await this.request<undefined>("DELETE", this.applicationPath("", params));
  }

  /** Updates an application resource with a patch body. */
  async updateApplication(params: UpdateApplicationParams): Promise<ApplicationResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ApplicationResource | undefined>(
      "PATCH",
      this.applicationPath("", params),
      {},
      params.body
    );
  }

  /** Creates or updates an application resource. */
  async createApplication(params: CreateApplicationParams): Promise<ApplicationResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ApplicationResource | undefined>("PUT", this.applicationPath("", params), {}, params.body);
  }

  /** Gets the list of service resources in an application. */
  async listServices(params: ApplicationScope): Promise<ServiceResourceList | undefined> {
    return this.request<ServiceResourceList | undefined>(
      "GET",
      this.applicationPath("/services", params)
    );
  }

  /** Gets a single service resource. */
  async getService(params: ServiceScope): Promise<ServiceResource | undefined> {
    return this.request<ServiceResource | undefined>("GET", this.servicePath("", params));
  }

  /** Deletes a service resource. */
  async deleteService(params: ServiceScope): Promise<void> {
    await this.request<undefined>("DELETE", this.servicePath("", params));
  }

  /** Updates a service resource with a patch body. */
  async updateService(params: UpdateServiceParams): Promise<ServiceResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ServiceResource | undefined>("PATCH", this.servicePath("", params), {}, params.body);
  }

  /** Creates or updates a service resource. */
  async createService(params: CreateServiceParams): Promise<ServiceResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ServiceResource | undefined>("PUT", this.servicePath("", params), {}, params.body);
  }
}

export function createClient(options: ClientOptions = {}): ServiceFabricApplicationClient {
  return new ServiceFabricApplicationClient(options);
}
