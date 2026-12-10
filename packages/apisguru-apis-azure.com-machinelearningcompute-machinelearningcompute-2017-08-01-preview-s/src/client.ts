/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Compute
 * Management API (`apisguru-apis-azure.com-machinelearningcompute-machinelearningcompute-2017-08-01-preview-s`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/checkSystemServicesUpdatesAvailable",
    operationId: "OperationalizationClusters_CheckSystemServicesUpdatesAvailable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/listKeys",
    operationId: "OperationalizationClusters_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/updateSystemServices",
    operationId: "OperationalizationClusters_UpdateSystemServices",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The provision state of the cluster. */
export type OperationStatus = "Unknown" | "Updating" | "Creating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** The cluster type. */
export type ClusterType = "ACS" | "Local";

/** Type of orchestrator. */
export type OrchestratorType = "Kubernetes" | "None";

/** System service type. */
export type SystemServiceType = "None" | "ScoringFrontEnd" | "BatchFrontEnd";

/** Enabled/disabled status of a feature. */
export type Status = "Enabled" | "Disabled";

/**
 * Known Azure VM sizes for agent nodes. The OpenAPI document marks this enum as
 * `modelAsString`, so {@link AcsClusterProperties.agentVmSize} accepts any string
 * while this union documents the well-known values.
 */
export type AgentVMSizeTypes =
  | "Standard_A0"
  | "Standard_A1"
  | "Standard_A2"
  | "Standard_A3"
  | "Standard_A4"
  | "Standard_A5"
  | "Standard_A6"
  | "Standard_A7"
  | "Standard_A8"
  | "Standard_A9"
  | "Standard_A10"
  | "Standard_A11"
  | "Standard_D1"
  | "Standard_D2"
  | "Standard_D3"
  | "Standard_D4"
  | "Standard_D11"
  | "Standard_D12"
  | "Standard_D13"
  | "Standard_D14"
  | "Standard_D1_v2"
  | "Standard_D2_v2"
  | "Standard_D3_v2"
  | "Standard_D4_v2"
  | "Standard_D5_v2"
  | "Standard_D11_v2"
  | "Standard_D12_v2"
  | "Standard_D13_v2"
  | "Standard_D14_v2"
  | "Standard_G1"
  | "Standard_G2"
  | "Standard_G3"
  | "Standard_G4"
  | "Standard_G5"
  | "Standard_DS1"
  | "Standard_DS2"
  | "Standard_DS3"
  | "Standard_DS4"
  | "Standard_DS11"
  | "Standard_DS12"
  | "Standard_DS13"
  | "Standard_DS14"
  | "Standard_GS1"
  | "Standard_GS2"
  | "Standard_GS3"
  | "Standard_GS4"
  | "Standard_GS5";

/** The Azure service principal used by Kubernetes for configuring load balancers. */
export interface ServicePrincipalProperties {
  readonly clientId: string;
  readonly secret: string;
}

/** Kubernetes cluster specific properties. */
export interface KubernetesClusterProperties {
  readonly servicePrincipal?: ServicePrincipalProperties;
}

/** Information about a system service deployed in the cluster. */
export interface SystemService {
  readonly publicIpAddress?: string;
  readonly systemServiceType: SystemServiceType;
  readonly version?: string;
}

/** Information about the container service backing the cluster. */
export interface AcsClusterProperties {
  readonly agentCount?: number;
  readonly agentVmSize?: string;
  readonly clusterFqdn?: string;
  readonly masterCount?: number;
  readonly orchestratorProperties?: KubernetesClusterProperties;
  readonly orchestratorType: OrchestratorType;
  readonly systemServices?: readonly SystemService[];
}

/** Properties of App Insights. */
export interface AppInsightsProperties {
  readonly resourceId?: string;
}

/** Properties of Azure Container Registry. */
export interface ContainerRegistryProperties {
  readonly resourceId?: string;
}

/** Properties of a storage account. */
export interface StorageAccountProperties {
  readonly resourceId?: string;
}

/** AutoScale configuration properties. */
export interface AutoScaleConfiguration {
  readonly maxReplicas?: number;
  readonly minReplicas?: number;
  readonly refreshPeriodInSeconds?: number;
  readonly status?: Status;
  readonly targetUtilization?: number;
}

/** Global service auth configuration properties. */
export interface ServiceAuthConfiguration {
  readonly primaryAuthKeyHash: string;
  readonly secondaryAuthKeyHash: string;
}

/** SSL configuration. */
export interface SslConfiguration {
  readonly cert?: string;
  readonly cname?: string;
  readonly key?: string;
  readonly status?: Status;
}

/** Global configuration for services in the cluster. */
export interface GlobalServiceConfiguration {
  readonly autoScale?: AutoScaleConfiguration;
  readonly etag?: string;
  readonly serviceAuth?: ServiceAuthConfiguration;
  readonly ssl?: SslConfiguration;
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

/** Wrapper for error response to follow ARM guidelines. */
export interface ErrorResponseWrapper {
  readonly error?: ErrorResponse;
}

/** Properties of an operationalization cluster. */
export interface OperationalizationClusterProperties {
  readonly appInsights?: AppInsightsProperties;
  readonly clusterType: ClusterType;
  readonly containerRegistry?: ContainerRegistryProperties;
  readonly containerService?: AcsClusterProperties;
  readonly createdOn?: string;
  readonly description?: string;
  readonly globalServiceConfiguration?: GlobalServiceConfiguration;
  readonly modifiedOn?: string;
  readonly provisioningErrors?: readonly ErrorResponseWrapper[];
  readonly provisioningState?: OperationStatus;
  readonly storageAccount?: StorageAccountProperties;
}

/** Instance of an Azure ML Operationalization Cluster resource. */
export interface OperationalizationCluster {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: OperationalizationClusterProperties;
}

/** Parameters for PATCH operation on an operationalization cluster. */
export interface OperationalizationClusterUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Display information of a resource operation. */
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

/** Paginated list of operationalization clusters. */
export interface PaginatedOperationalizationClustersList {
  readonly nextLink?: string;
  readonly value?: readonly OperationalizationCluster[];
}

/** Information about updates available for system services in a cluster. */
export interface CheckSystemServicesUpdatesAvailableResponse {
  readonly updatesAvailable?: "Yes" | "No";
}

/** AppInsights credentials. */
export interface AppInsightsCredentials {
  readonly appId?: string;
  readonly instrumentationKey?: string;
}

/** Information about the Azure Container Registry which contains the deployed images. */
export interface ContainerRegistryCredentials {
  readonly loginServer?: string;
  readonly password?: string;
  readonly password2?: string;
  readonly username?: string;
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

/** Response of the update system services API. */
export interface UpdateSystemServicesResponse {
  readonly updateCompletedOn?: string;
  readonly updateStartedOn?: string;
  readonly updateStatus?: OperationStatus;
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

/** Parameters identifying one operationalization cluster. */
export interface ClusterParams {
  readonly resourceGroupName: string;
  readonly clusterName: string;
}

/** Paging options accepted by the cluster listing operations. */
export interface ListOptions extends RequestOptions {
  readonly skiptoken?: string;
}

/** Options of the delete operation. */
export interface DeleteOptions extends RequestOptions {
  readonly deleteAll?: boolean;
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
const DEFAULT_API_VERSION = "2017-08-01-preview";
const PROVIDER_PATH = "/providers/Microsoft.MachineLearningCompute";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningCompute";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute";
const CLUSTER_PATH = `${RESOURCE_GROUP_PATH}/operationalizationClusters/{clusterName}`;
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
 * Typed client for the Azure Machine Learning Compute Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: azureToken, subscriptionId });
 * const clusters = await client.listBySubscriptionId();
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

  /** `GET /providers/Microsoft.MachineLearningCompute/operations` — available operations. */
  async listAvailableOperations(options: RequestOptions = {}): Promise<AvailableOperations> {
    return this.request<AvailableOperations>("GET", `${PROVIDER_PATH}/operations`, {}, undefined, options);
  }

  /** `GET .../operationalizationClusters` (subscription scope) — clusters in the subscription. */
  async listBySubscriptionId(options: ListOptions = {}): Promise<PaginatedOperationalizationClustersList> {
    return this.request<PaginatedOperationalizationClustersList>(
      "GET",
      `${SUBSCRIPTION_PATH}/operationalizationClusters`,
      {},
      undefined,
      options,
      { $skiptoken: options.skiptoken }
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../operationalizationClusters` — clusters in a group. */
  async listByResourceGroup(
    resourceGroupName: string,
    options: ListOptions = {}
  ): Promise<PaginatedOperationalizationClustersList> {
    return this.request<PaginatedOperationalizationClustersList>(
      "GET",
      `${RESOURCE_GROUP_PATH}/operationalizationClusters`,
      { resourceGroupName },
      undefined,
      options,
      { $skiptoken: options.skiptoken }
    );
  }

  /** `GET .../operationalizationClusters/{clusterName}` — cluster resource view. */
  async get(params: ClusterParams, options: RequestOptions = {}): Promise<OperationalizationCluster> {
    return this.request<OperationalizationCluster>("GET", CLUSTER_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../operationalizationClusters/{clusterName}` — create or update (long running). */
  async createOrUpdate(
    params: ClusterParams,
    body: OperationalizationCluster,
    options: RequestOptions = {}
  ): Promise<OperationalizationCluster> {
    return this.request<OperationalizationCluster>("PUT", CLUSTER_PATH, { ...params }, body, options);
  }

  /** `PATCH .../operationalizationClusters/{clusterName}` — update tags only. */
  async update(
    params: ClusterParams,
    body: OperationalizationClusterUpdateParameters,
    options: RequestOptions = {}
  ): Promise<OperationalizationCluster> {
    return this.request<OperationalizationCluster>("PATCH", CLUSTER_PATH, { ...params }, body, options);
  }

  /** `DELETE .../operationalizationClusters/{clusterName}` — delete the cluster (long running). */
  async deleteCluster(params: ClusterParams, options: DeleteOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CLUSTER_PATH, { ...params }, undefined, options, {
      deleteAll: options.deleteAll,
    });
  }

  /** `POST .../operationalizationClusters/{clusterName}/checkSystemServicesUpdatesAvailable`. */
  async checkSystemServicesUpdatesAvailable(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<CheckSystemServicesUpdatesAvailableResponse> {
    return this.request<CheckSystemServicesUpdatesAvailableResponse>(
      "POST",
      `${CLUSTER_PATH}/checkSystemServicesUpdatesAvailable`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../operationalizationClusters/{clusterName}/listKeys` — cluster credentials. */
  async listKeys(params: ClusterParams, options: RequestOptions = {}): Promise<OperationalizationClusterCredentials> {
    return this.request<OperationalizationClusterCredentials>(
      "POST",
      `${CLUSTER_PATH}/listKeys`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../operationalizationClusters/{clusterName}/updateSystemServices` (long running). */
  async updateSystemServices(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<UpdateSystemServicesResponse> {
    return this.request<UpdateSystemServicesResponse>(
      "POST",
      `${CLUSTER_PATH}/updateSystemServices`,
      { ...params },
      undefined,
      options
    );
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
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...extraQuery,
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
