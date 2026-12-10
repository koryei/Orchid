/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Compute
 * Management Client (`Microsoft.MachineLearningCompute`, API version
 * `2017-06-01-preview`).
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
    path: "/providers/Microsoft.MachineLearningCompute/operations",
    operationId: "MachineLearningCompute_ListAvailableOperations",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningCompute/operationalizationClusters",
    operationId: "OperationalizationClusters_ListBySubscriptionId",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters",
    operationId: "OperationalizationClusters_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}",
    operationId: "OperationalizationClusters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}",
    operationId: "OperationalizationClusters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}",
    operationId: "OperationalizationClusters_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}",
    operationId: "OperationalizationClusters_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/checkUpdate",
    operationId: "OperationalizationClusters_CheckUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/listKeys",
    operationId: "OperationalizationClusters_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/updateSystem",
    operationId: "OperationalizationClusters_UpdateSystem",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The provisioning state of a cluster or async operation. */
export type ProvisioningState = "Unknown" | "Updating" | "Creating" | "Succeeded" | "Failed";

/** The choices of system services deployed to a cluster. */
export type SystemServices = "Scoring" | "Batch";

/** The only supported cluster type. */
export type ClusterType = "ACS";

/** The only supported orchestrator type. */
export type Orchestrator = "Kubernetes";

/** Enabled/disabled status used by auto-scale and SSL configuration. */
export type Status = "Enabled" | "Disabled";

/** Yes/No answer describing whether system service updates are available. */
export type UpdatesAvailable = "Yes" | "No";

/** Update status of a system services update. */
export type UpdateStatus = "InProgress" | "Completed";

/** The Azure VM size of the agent VM nodes. */
export type AgentVMSizeTypes = string;

/** AppInsights credentials. */
export interface AppInsightsCredentials {
  readonly apiKey?: string;
  readonly appId?: string;
}

/** Azure service principal used by Kubernetes for load balancers. */
export interface ServicePrincipalProperties {
  readonly clientId: string;
  readonly secret: string;
}

/** Global service auth configuration keys. */
export interface ServiceAuthConfiguration {
  readonly primaryAuthKeyHash: string;
  readonly secondaryAuthKeyHash: string;
}

/** AutoScale configuration properties. */
export interface AutoScaleConfiguration {
  readonly maxReplicas?: number;
  readonly minReplicas?: number;
  readonly refreshPeriodInSeconds?: number;
  readonly status?: Status;
  readonly targetUtilization?: number;
}

/** SSL configuration. */
export interface SslConfiguration {
  readonly cert?: string;
  readonly key?: string;
  readonly status?: Status;
}

/** Global configuration for services in the cluster. */
export interface GlobalServiceConfiguration {
  readonly autoScale?: AutoScaleConfiguration;
  readonly etag?: string;
  readonly serviceAuth?: ServiceAuthConfiguration;
  readonly ssl?: SslConfiguration;
  readonly [key: string]: unknown;
}

/** Kubernetes cluster specific properties. */
export interface KubernetesClusterProperties {
  readonly servicePrincipal: ServicePrincipalProperties;
}

/** Information about the container service backing the cluster. */
export interface AcsClusterProperties {
  readonly agentCount?: number;
  readonly agentVmSize?: AgentVMSizeTypes;
  readonly clusterFqdn?: string;
  readonly orchestratorProperties: KubernetesClusterProperties;
  readonly orchestratorType: Orchestrator;
  readonly systemServices?: readonly SystemServices[];
}

/** Properties of Azure Container Registry. */
export interface ContainerRegistryProperties {
  readonly resourceId?: string;
}

/** Properties of Storage Account. */
export interface StorageAccountProperties {
  readonly resourceId?: string;
}

/** Properties of an operationalization cluster. */
export interface OperationalizationClusterProperties {
  readonly appInsights?: AppInsightsCredentials;
  readonly clusterType: ClusterType;
  readonly containerRegistry?: ContainerRegistryProperties;
  readonly containerService: AcsClusterProperties;
  readonly createdOn?: string;
  readonly description?: string;
  readonly globalServiceConfiguration?: GlobalServiceConfiguration;
  readonly modifiedOn?: string;
  readonly provisioningState?: ProvisioningState;
  readonly storageAccount?: StorageAccountProperties;
}

/** Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Instance of an Azure ML Operationalization Cluster resource. */
export interface OperationalizationCluster extends Resource {
  readonly properties?: OperationalizationClusterProperties;
}

/** Parameters for PATCH operation on an operationalization cluster. */
export interface OperationalizationClusterUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Paginated list of operationalization clusters. */
export interface PaginatedOperationalizationClustersList {
  readonly nextLink?: string;
  readonly value?: readonly OperationalizationCluster[];
}

/** Display of an operation. */
export interface ResourceOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Resource operation. */
export interface ResourceOperation {
  readonly display?: ResourceOperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** Available operation list. */
export interface AvailableOperations {
  readonly value?: readonly ResourceOperation[];
}

/** Information about updates available for system services in a cluster. */
export interface CheckUpdateResponse {
  readonly updatesAvailable?: UpdatesAvailable;
}

/** Information about the Azure Container Registry which contains the images. */
export interface ContainerRegistryCredentials {
  readonly loginServer?: string;
  readonly password?: string;
  readonly password2?: string;
}

/** Information about the container service credentials. */
export interface ContainerServiceCredentials {
  readonly acsKubeConfig?: string;
  readonly imagePullSecretName?: string;
  readonly servicePrincipalConfiguration?: ServicePrincipalProperties;
}

/** Access information for the storage account. */
export interface StorageAccountCredentials {
  readonly primaryKey?: string;
  readonly resourceId?: string;
  readonly secondaryKey?: string;
}

/** Credentials to resources in the cluster. */
export interface OperationalizationClusterCredentials {
  readonly appInsights?: AppInsightsCredentials;
  readonly containerRegistry?: ContainerRegistryCredentials;
  readonly containerService?: ContainerServiceCredentials;
  readonly serviceAuthConfiguration?: ServiceAuthConfiguration;
  readonly sslConfiguration?: SslConfiguration;
  readonly storageAccount?: StorageAccountCredentials;
}

/** Response of the updateSystem API. */
export interface UpdateSystemResponse {
  readonly updateCompletedOn?: string;
  readonly updateStartedOn?: string;
  readonly updateStatus?: UpdateStatus;
}

/** Error detail information. */
export interface ErrorDetail {
  readonly code: string;
  readonly message: string;
}

/** Error response information. */
export interface ErrorResponse {
  readonly code: string;
  readonly details?: readonly ErrorDetail[];
  readonly message: string;
}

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

/** Options accepted by `MachineLearningCompute_ListAvailableOperations`. */
export interface ListAvailableOperationsParams {
  apiVersion?: string;
}

/** Options accepted by `OperationalizationClusters_ListBySubscriptionId`. */
export interface ListBySubscriptionIdParams {
  subscriptionId: string;
  skiptoken?: string;
  apiVersion?: string;
}

/** Options accepted by `OperationalizationClusters_ListByResourceGroup`. */
export interface ListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  skiptoken?: string;
  apiVersion?: string;
}

/** Identifies one operationalization cluster. */
export interface ClusterParams {
  subscriptionId: string;
  resourceGroupName: string;
  clusterName: string;
  apiVersion?: string;
}

/** Options accepted by `OperationalizationClusters_Update`. */
export interface UpdateClusterParams extends ClusterParams {
  parameters: OperationalizationClusterUpdateParameters;
}

/** Options accepted by `OperationalizationClusters_CreateOrUpdate`. */
export interface CreateOrUpdateClusterParams extends ClusterParams {
  parameters: OperationalizationCluster;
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
const DEFAULT_API_VERSION = "2017-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CLUSTERS_ROOT = "/providers/Microsoft.MachineLearningCompute/operationalizationClusters";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Machine Learning Compute management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.listByResourceGroup({ subscriptionId, resourceGroupName });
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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /providers/Microsoft.MachineLearningCompute/operations` — list available operations. */
  async listAvailableOperations(
    params: ListAvailableOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<AvailableOperations> {
    return this.request<AvailableOperations>(
      "GET",
      "/providers/Microsoft.MachineLearningCompute/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../operationalizationClusters` — list by subscription. */
  async listBySubscriptionId(
    params: ListBySubscriptionIdParams,
    options: RequestOptions = {}
  ): Promise<PaginatedOperationalizationClustersList> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${CLUSTERS_ROOT}`;
    return this.request<PaginatedOperationalizationClustersList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skiptoken },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/.../operationalizationClusters` — list by resource group. */
  async listByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PaginatedOperationalizationClustersList> {
    return this.request<PaginatedOperationalizationClustersList>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skiptoken },
      undefined,
      options
    );
  }

  /** `DELETE .../operationalizationClusters/{clusterName}` — delete a cluster. */
  async delete(params: ClusterParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../operationalizationClusters/{clusterName}` — get a cluster resource view. */
  async get(params: ClusterParams, options: RequestOptions = {}): Promise<OperationalizationCluster> {
    return this.request<OperationalizationCluster>(
      "GET",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../operationalizationClusters/{clusterName}` — update the cluster tags. */
  async update(
    params: UpdateClusterParams,
    options: RequestOptions = {}
  ): Promise<OperationalizationCluster> {
    return this.request<OperationalizationCluster>(
      "PATCH",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.parameters,
      options
    );
  }

  /** `PUT .../operationalizationClusters/{clusterName}` — create or update a cluster. */
  async createOrUpdate(
    params: CreateOrUpdateClusterParams,
    options: RequestOptions = {}
  ): Promise<OperationalizationCluster> {
    return this.request<OperationalizationCluster>(
      "PUT",
      this.clusterPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.parameters,
      options
    );
  }

  /** `POST .../operationalizationClusters/{clusterName}/checkUpdate` — check for system service updates. */
  async checkUpdate(params: ClusterParams, options: RequestOptions = {}): Promise<CheckUpdateResponse> {
    return this.request<CheckUpdateResponse>(
      "POST",
      `${this.clusterPath(params)}/checkUpdate`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../operationalizationClusters/{clusterName}/listKeys` — get cluster credentials. */
  async listKeys(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<OperationalizationClusterCredentials> {
    return this.request<OperationalizationClusterCredentials>(
      "POST",
      `${this.clusterPath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../operationalizationClusters/{clusterName}/updateSystem` — update system services. */
  async updateSystem(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<UpdateSystemResponse> {
    return this.request<UpdateSystemResponse>(
      "POST",
      `${this.clusterPath(params)}/updateSystem`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: { subscriptionId: string; resourceGroupName: string }): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}${CLUSTERS_ROOT}`
    );
  }

  private clusterPath(params: ClusterParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.clusterName, "clusterName")}`;
  }

  private async request<T>(
    method: string,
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
