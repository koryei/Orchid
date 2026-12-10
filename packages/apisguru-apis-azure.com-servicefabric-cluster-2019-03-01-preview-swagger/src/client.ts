/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric cluster
 * resource-provider API (`apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.ServiceFabric/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters", operationId: "Clusters_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions", operationId: "ClusterVersions_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}", operationId: "ClusterVersions_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions", operationId: "ClusterVersions_ListByEnvironment" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}", operationId: "ClusterVersions_GetByEnvironment" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}", operationId: "Clusters_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}", operationId: "Clusters_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}", operationId: "Clusters_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}", operationId: "Clusters_Create" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters", operationId: "Clusters_ListByResourceGroup" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Resource-provider API version (default `2019-03-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
  /** Overrides {@link ClientOptions.apiVersion} for this call. */
  apiVersion?: string;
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

/** The service fabric runtime version details. */
export interface ClusterVersionDetails {
  codeVersion?: string;
  environment?: "Windows" | "Linux";
  supportExpiryUtc?: string;
}

/** A cluster code version result. */
export interface ClusterCodeVersionsResult {
  id?: string;
  name?: string;
  type?: string;
  properties?: ClusterVersionDetails;
}

/** The list results of the Service Fabric runtime versions. */
export interface ClusterCodeVersionsListResult {
  value?: ClusterCodeVersionsResult[];
  nextLink?: string;
}

/** Operation supported by the Service Fabric resource provider. */
export interface AvailableOperationDisplay {
  provider?: string;
  resource?: string;
  operation?: string;
  description?: string;
}

/** Available operation list result. */
export interface OperationResult {
  name?: string;
  display?: AvailableOperationDisplay;
  origin?: string;
  nextLink?: string;
}

/** Describes the result of the request to list resource provider operations. */
export interface OperationListResult {
  value?: OperationResult[];
  nextLink?: string;
}

/** The cluster resource properties. */
export interface ClusterProperties {
  managementEndpoint?: string;
  clusterEndpoint?: string;
  clusterId?: string;
  clusterCodeVersion?: string;
  clusterState?: string;
  reliabilityLevel?: string;
  upgradeMode?: string;
  vmImage?: string;
  eventStoreServiceEnabled?: boolean;
  provisioningState?: string;
  nodeTypes?: Record<string, unknown>[];
  fabricSettings?: Record<string, unknown>[];
  availableClusterVersions?: ClusterVersionDetails[];
}

/** The cluster resource. */
export interface Cluster {
  id?: string;
  name?: string;
  type?: string;
  location: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: ClusterProperties;
}

/** Cluster list results. */
export interface ClusterListResult {
  value?: Cluster[];
  nextLink?: string;
}

/** Cluster update request. */
export interface ClusterUpdateParameters {
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Envelope for Azure Resource Manager error payloads. */
export interface ErrorModel {
  error?: { code?: string; message?: string };
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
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

interface RequestInit2 {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  apiVersion?: string;
}

/**
 * Typed client for the Azure Service Fabric cluster resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const clusters = await client.clustersList("00000000-0000-0000-0000-000000000000");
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
  buildUrl(pathTemplate: string, pathParams: Record<string, PathValue> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `GET /providers/Microsoft.ServiceFabric/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ServiceFabric/operations", { ...options });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters` */
  async clustersList(subscriptionId: string, options: RequestOptions = {}): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters", {
      ...options,
      pathParams: { subscriptionId },
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions` */
  async clusterVersionsList(subscriptionId: string, location: string, options: RequestOptions = {}): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
      { ...options, pathParams: { subscriptionId, location } }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}` */
  async clusterVersionsGet(
    subscriptionId: string,
    location: string,
    clusterVersion: string,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
      { ...options, pathParams: { subscriptionId, location, clusterVersion } }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions` */
  async clusterVersionsListByEnvironment(
    subscriptionId: string,
    location: string,
    environment: "Windows" | "Linux",
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
      { ...options, pathParams: { subscriptionId, location, environment } }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}` */
  async clusterVersionsGetByEnvironment(
    subscriptionId: string,
    location: string,
    environment: "Windows" | "Linux",
    clusterVersion: string,
    options: RequestOptions = {}
  ): Promise<ClusterCodeVersionsListResult> {
    return this.request<ClusterCodeVersionsListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
      { ...options, pathParams: { subscriptionId, location, environment, clusterVersion } }
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}` */
  async clustersDelete(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      { ...options, pathParams: { subscriptionId, resourceGroupName, clusterName } }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}` */
  async clustersGet(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      { ...options, pathParams: { subscriptionId, resourceGroupName, clusterName } }
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}` */
  async clustersUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ClusterUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      { ...options, pathParams: { subscriptionId, resourceGroupName, clusterName }, body }
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}` */
  async clustersCreate(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      { ...options, pathParams: { subscriptionId, resourceGroupName, clusterName }, body }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters` */
  async clustersListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
      { ...options, pathParams: { subscriptionId, resourceGroupName } }
    );
  }

  private async request<T>(method: string, pathTemplate: string, opts: RequestInit2 = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, opts.pathParams, {
      "api-version": opts.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
        opts.signal?.removeEventListener("abort", forwardAbort);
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
