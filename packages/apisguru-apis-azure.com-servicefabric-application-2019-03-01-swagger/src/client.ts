/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric application
 * resource provider (`apisguru-apis-azure.com-servicefabric-application-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CLUSTERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ServiceFabric/operations", operationId: "Operations_List" },
  { method: "GET", path: `${CLUSTERS}/applicationTypes`, operationId: "ApplicationTypes_List" },
  { method: "DELETE", path: `${CLUSTERS}/applicationTypes/{applicationTypeName}`, operationId: "ApplicationTypes_Delete" },
  { method: "GET", path: `${CLUSTERS}/applicationTypes/{applicationTypeName}`, operationId: "ApplicationTypes_Get" },
  { method: "PUT", path: `${CLUSTERS}/applicationTypes/{applicationTypeName}`, operationId: "ApplicationTypes_CreateOrUpdate" },
  { method: "GET", path: `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions`, operationId: "ApplicationTypeVersions_List" },
  {
    method: "DELETE",
    path: `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
    operationId: "ApplicationTypeVersions_Delete",
  },
  {
    method: "GET",
    path: `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
    operationId: "ApplicationTypeVersions_Get",
  },
  {
    method: "PUT",
    path: `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
    operationId: "ApplicationTypeVersions_CreateOrUpdate",
  },
  { method: "GET", path: `${CLUSTERS}/applications`, operationId: "Applications_List" },
  { method: "DELETE", path: `${CLUSTERS}/applications/{applicationName}`, operationId: "Applications_Delete" },
  { method: "GET", path: `${CLUSTERS}/applications/{applicationName}`, operationId: "Applications_Get" },
  { method: "PATCH", path: `${CLUSTERS}/applications/{applicationName}`, operationId: "Applications_Update" },
  { method: "PUT", path: `${CLUSTERS}/applications/{applicationName}`, operationId: "Applications_CreateOrUpdate" },
  { method: "GET", path: `${CLUSTERS}/applications/{applicationName}/services`, operationId: "Services_List" },
  {
    method: "DELETE",
    path: `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
    operationId: "Services_Delete",
  },
  { method: "GET", path: `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`, operationId: "Services_Get" },
  { method: "PATCH", path: `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`, operationId: "Services_Update" },
  {
    method: "PUT",
    path: `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
    operationId: "Services_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object used for loosely typed OpenAPI payload members. */
export type JsonObject = Record<string, unknown>;

/** Azure resource envelope shared by every proxy resource in this API. */
export interface ProxyResource {
  etag?: string;
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** `ApplicationTypeResource` from the OpenAPI document. */
export interface ApplicationTypeResource extends ProxyResource {
  properties?: { provisioningState?: string };
}

/** `ApplicationTypeVersionResource` from the OpenAPI document. */
export interface ApplicationTypeVersionResource extends ProxyResource {
  properties?: {
    appPackageUrl: string;
    defaultParameterList?: Record<string, string>;
    provisioningState?: string;
  };
}

/** Capacity description for one application metric. */
export interface ApplicationMetricDescription {
  name?: string;
  maximumCapacity?: number;
  reservationCapacity?: number;
  totalApplicationCapacity?: number;
}

/** `ApplicationResource` from the OpenAPI document. */
export interface ApplicationResource extends ProxyResource {
  properties?: {
    typeName?: string;
    typeVersion?: string;
    parameters?: Record<string, string>;
    maximumNodes?: number;
    minimumNodes?: number;
    removeApplicationCapacity?: boolean;
    metrics?: ApplicationMetricDescription[];
    upgradePolicy?: JsonObject;
    provisioningState?: string;
  };
}

/** `ApplicationResourceUpdate` (PATCH payload) from the OpenAPI document. */
export type ApplicationResourceUpdate = ApplicationResource;

/** Load metric description for one service. */
export interface ServiceLoadMetricDescription {
  name: string;
  weight?: "Zero" | "Low" | "Medium" | "High";
  defaultLoad?: number;
  primaryDefaultLoad?: number;
  secondaryDefaultLoad?: number;
}

/** Partition scheme of a service. */
export interface PartitionSchemeDescription {
  partitionScheme?: "Invalid" | "Singleton" | "UniformInt64Range" | "Named";
  Count?: number;
  Names?: string[];
  LowKey?: string;
  HighKey?: string;
}

/** `ServiceResource` from the OpenAPI document. */
export interface ServiceResource extends ProxyResource {
  properties?: {
    serviceKind?: "Invalid" | "Stateless" | "Stateful";
    serviceTypeName?: string;
    instanceCount?: number;
    partitionDescription?: PartitionSchemeDescription;
    placementConstraints?: string;
    defaultMoveCost?: "Zero" | "Low" | "Medium" | "High";
    serviceLoadMetrics?: ServiceLoadMetricDescription[];
    servicePackageActivationMode?: "SharedProcess" | "ExclusiveProcess";
    minReplicaSetSize?: number;
    targetReplicaSetSize?: number;
    hasPersistedState?: boolean;
    provisioningState?: string;
  };
}

/** `ServiceResourceUpdate` (PATCH payload) from the OpenAPI document. */
export type ServiceResourceUpdate = ServiceResource;

/** `OperationResult` from the OpenAPI document. */
export interface OperationResult {
  name?: string;
  origin?: string;
  nextLink?: string;
  display?: { provider?: string; resource?: string; operation?: string; description?: string };
}

/** Generic Azure list envelope. */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-03-01`. */
  apiVersion?: string;
  /** Default subscription identifier used when a scope omits it. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  apiVersion?: string;
}

/** Resource group + cluster scope shared by every management operation. */
export interface ClusterScope {
  subscriptionId?: string;
  resourceGroupName: string;
  clusterName: string;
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
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
 * Typed client for the Azure Service Fabric application resource provider.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN, subscriptionId: "sub" });
 * const types = await client.applicationTypesList({ resourceGroupName: "rg", clusterName: "cluster" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    path: string,
    params: Record<string, string | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const apiVersion = query["api-version"] ?? this.apiVersion;
    url.searchParams.set("api-version", String(apiVersion));
    for (const [key, value] of Object.entries(query)) {
      if (key !== "api-version" && value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ServiceFabric/operations` */
  operationsList(options: RequestOptions = {}): Promise<ListResult<OperationResult>> {
    return this.request("GET", "/providers/Microsoft.ServiceFabric/operations", {}, undefined, options);
  }

  /** `GET .../applicationTypes` */
  applicationTypesList(scope: ClusterScope, options: RequestOptions = {}): Promise<ListResult<ApplicationTypeResource>> {
    return this.request("GET", `${CLUSTERS}/applicationTypes`, this.scopeParams(scope), undefined, options);
  }

  /** `GET .../applicationTypes/{applicationTypeName}` */
  applicationTypesGet(
    scope: ClusterScope,
    applicationTypeName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeResource> {
    return this.request(
      "GET",
      `${CLUSTERS}/applicationTypes/{applicationTypeName}`,
      { ...this.scopeParams(scope), applicationTypeName },
      undefined,
      options
    );
  }

  /** `PUT .../applicationTypes/{applicationTypeName}` */
  applicationTypesCreateOrUpdate(
    scope: ClusterScope,
    applicationTypeName: string,
    body: ApplicationTypeResource,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeResource> {
    return this.request(
      "PUT",
      `${CLUSTERS}/applicationTypes/{applicationTypeName}`,
      { ...this.scopeParams(scope), applicationTypeName },
      body,
      options
    );
  }

  /** `DELETE .../applicationTypes/{applicationTypeName}` */
  applicationTypesDelete(scope: ClusterScope, applicationTypeName: string, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      `${CLUSTERS}/applicationTypes/{applicationTypeName}`,
      { ...this.scopeParams(scope), applicationTypeName },
      undefined,
      options
    );
  }

  /** `GET .../applicationTypes/{applicationTypeName}/versions` */
  applicationTypeVersionsList(
    scope: ClusterScope,
    applicationTypeName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<ApplicationTypeVersionResource>> {
    return this.request(
      "GET",
      `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions`,
      { ...this.scopeParams(scope), applicationTypeName },
      undefined,
      options
    );
  }

  /** `GET .../applicationTypes/{applicationTypeName}/versions/{version}` */
  applicationTypeVersionsGet(
    scope: ClusterScope,
    applicationTypeName: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeVersionResource> {
    return this.request(
      "GET",
      `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
      { ...this.scopeParams(scope), applicationTypeName, version },
      undefined,
      options
    );
  }

  /** `PUT .../applicationTypes/{applicationTypeName}/versions/{version}` */
  applicationTypeVersionsCreateOrUpdate(
    scope: ClusterScope,
    applicationTypeName: string,
    version: string,
    body: ApplicationTypeVersionResource,
    options: RequestOptions = {}
  ): Promise<ApplicationTypeVersionResource> {
    return this.request(
      "PUT",
      `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
      { ...this.scopeParams(scope), applicationTypeName, version },
      body,
      options
    );
  }

  /** `DELETE .../applicationTypes/{applicationTypeName}/versions/{version}` */
  applicationTypeVersionsDelete(
    scope: ClusterScope,
    applicationTypeName: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      `${CLUSTERS}/applicationTypes/{applicationTypeName}/versions/{version}`,
      { ...this.scopeParams(scope), applicationTypeName, version },
      undefined,
      options
    );
  }

  /** `GET .../applications` */
  applicationsList(scope: ClusterScope, options: RequestOptions = {}): Promise<ListResult<ApplicationResource>> {
    return this.request("GET", `${CLUSTERS}/applications`, this.scopeParams(scope), undefined, options);
  }

  /** `GET .../applications/{applicationName}` */
  applicationsGet(scope: ClusterScope, applicationName: string, options: RequestOptions = {}): Promise<ApplicationResource> {
    return this.request(
      "GET",
      `${CLUSTERS}/applications/{applicationName}`,
      { ...this.scopeParams(scope), applicationName },
      undefined,
      options
    );
  }

  /** `PUT .../applications/{applicationName}` */
  applicationsCreateOrUpdate(
    scope: ClusterScope,
    applicationName: string,
    body: ApplicationResource,
    options: RequestOptions = {}
  ): Promise<ApplicationResource> {
    return this.request(
      "PUT",
      `${CLUSTERS}/applications/{applicationName}`,
      { ...this.scopeParams(scope), applicationName },
      body,
      options
    );
  }

  /** `PATCH .../applications/{applicationName}` */
  applicationsUpdate(
    scope: ClusterScope,
    applicationName: string,
    body: ApplicationResourceUpdate,
    options: RequestOptions = {}
  ): Promise<ApplicationResource> {
    return this.request(
      "PATCH",
      `${CLUSTERS}/applications/{applicationName}`,
      { ...this.scopeParams(scope), applicationName },
      body,
      options
    );
  }

  /** `DELETE .../applications/{applicationName}` */
  applicationsDelete(scope: ClusterScope, applicationName: string, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      `${CLUSTERS}/applications/{applicationName}`,
      { ...this.scopeParams(scope), applicationName },
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationName}/services` */
  servicesList(
    scope: ClusterScope,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<ServiceResource>> {
    return this.request(
      "GET",
      `${CLUSTERS}/applications/{applicationName}/services`,
      { ...this.scopeParams(scope), applicationName },
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationName}/services/{serviceName}` */
  servicesGet(
    scope: ClusterScope,
    applicationName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request(
      "GET",
      `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
      { ...this.scopeParams(scope), applicationName, serviceName },
      undefined,
      options
    );
  }

  /** `PUT .../applications/{applicationName}/services/{serviceName}` */
  servicesCreateOrUpdate(
    scope: ClusterScope,
    applicationName: string,
    serviceName: string,
    body: ServiceResource,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request(
      "PUT",
      `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
      { ...this.scopeParams(scope), applicationName, serviceName },
      body,
      options
    );
  }

  /** `PATCH .../applications/{applicationName}/services/{serviceName}` */
  servicesUpdate(
    scope: ClusterScope,
    applicationName: string,
    serviceName: string,
    body: ServiceResourceUpdate,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request(
      "PATCH",
      `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
      { ...this.scopeParams(scope), applicationName, serviceName },
      body,
      options
    );
  }

  /** `DELETE .../applications/{applicationName}/services/{serviceName}` */
  servicesDelete(
    scope: ClusterScope,
    applicationName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      `${CLUSTERS}/applications/{applicationName}/services/{serviceName}`,
      { ...this.scopeParams(scope), applicationName, serviceName },
      undefined,
      options
    );
  }

  private scopeParams(scope: ClusterScope): Record<string, string | undefined> {
    return {
      subscriptionId: scope.subscriptionId ?? this.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      clusterName: scope.clusterName,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    params: Record<string, string | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, params, { "api-version": options.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
