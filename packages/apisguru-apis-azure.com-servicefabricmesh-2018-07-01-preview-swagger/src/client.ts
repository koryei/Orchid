/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Mesh management API
 * (`apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Service Fabric Mesh OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ServiceFabricMesh/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications",
    operationId: "Application_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks",
    operationId: "Network_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes",
    operationId: "Volume_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications",
    operationId: "Application_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
    operationId: "Application_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
    operationId: "Application_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
    operationId: "Application_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services",
    operationId: "Service_ListByApplicationName",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}",
    operationId: "Service_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas",
    operationId: "Replica_ListByServiceName",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}",
    operationId: "Replica_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}/codePackages/{codePackageName}/logs",
    operationId: "CodePackage_GetContainerLog",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks",
    operationId: "Network_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
    operationId: "Network_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
    operationId: "Network_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
    operationId: "Network_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes",
    operationId: "Volume_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
    operationId: "Volume_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
    operationId: "Volume_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
    operationId: "Volume_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object map used for free-form specification sections. */
export type JsonMap = Readonly<Record<string, unknown>>;

/** Common Azure resource envelope shared by mesh resources. */
export interface MeshResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: JsonMap;
}

/** Application resource description. */
export type ApplicationResourceDescription = MeshResource;
/** Network resource description. */
export type NetworkResourceDescription = MeshResource;
/** Volume resource description. */
export type VolumeResourceDescription = MeshResource;
/** Service resource description. */
export type ServiceResourceDescription = MeshResource;
/** Service replica description. */
export type ServiceReplicaDescription = MeshResource;

/** Generic pageable list envelope. */
export interface PageableList<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Pageable list of application resources. */
export type ApplicationResourceDescriptionList = PageableList<ApplicationResourceDescription>;
/** Pageable list of network resources. */
export type NetworkResourceDescriptionList = PageableList<NetworkResourceDescription>;
/** Pageable list of volume resources. */
export type VolumeResourceDescriptionList = PageableList<VolumeResourceDescription>;
/** Pageable list of services. */
export type ServiceList = PageableList<ServiceResourceDescription>;
/** Pageable list of service replicas. */
export type ServiceReplicaList = PageableList<ServiceReplicaDescription>;

/** Display metadata of an available operation. */
export interface AvailableOperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** One operation available at the resource provider. */
export interface OperationResult {
  readonly name?: string;
  readonly display?: AvailableOperationDisplay;
  readonly origin?: string;
  readonly nextLink?: string;
}

/** Result of the operations list request. */
export interface OperationListResult {
  readonly value?: readonly OperationResult[];
  readonly nextLink?: string;
}

/** Container log payload. */
export interface ContainerLogs {
  readonly content?: string;
}

/** Azure resource provider error payload. */
export interface ErrorModel {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link ServiceFabricMeshClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-07-01-preview`. */
  apiVersion?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-07-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Service Fabric Mesh management API.
 *
 * @example
 * const client = new ServiceFabricMeshClient({ token: process.env.AZURE_TOKEN });
 * const applications = await client.listApplicationsBySubscription(subscriptionId);
 */
export class ServiceFabricMeshClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.ServiceFabricMesh/operations` - lists all available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.ServiceFabricMesh/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications`. */
  async listApplicationsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescriptionList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications", {
      subscriptionId,
    });
    return this.send<ApplicationResourceDescriptionList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks`. */
  async listNetworksBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescriptionList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks", {
      subscriptionId,
    });
    return this.send<NetworkResourceDescriptionList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  async listVolumesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescriptionList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes", {
      subscriptionId,
    });
    return this.send<VolumeResourceDescriptionList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications`. */
  async listApplicationsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescriptionList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ApplicationResourceDescriptionList>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}`. */
  async deleteApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      { subscriptionId, resourceGroupName, applicationName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}`. */
  async getApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      { subscriptionId, resourceGroupName, applicationName }
    );
    return this.send<ApplicationResourceDescription>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}`. */
  async createApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    body: ApplicationResourceDescription,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
      { subscriptionId, resourceGroupName, applicationName }
    );
    return this.send<ApplicationResourceDescription>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../applications/{applicationName}/services` - lists services of an application. */
  async listServices(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<ServiceList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services",
      { subscriptionId, resourceGroupName, applicationName }
    );
    return this.send<ServiceList>("GET", path, { signal: options.signal });
  }

  /** `GET .../applications/{applicationName}/services/{serviceName}` - gets a service. */
  async getService(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceResourceDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}",
      { subscriptionId, resourceGroupName, applicationName, serviceName }
    );
    return this.send<ServiceResourceDescription>("GET", path, { signal: options.signal });
  }

  /** `GET .../services/{serviceName}/replicas` - lists replicas of a service. */
  async listReplicas(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceReplicaList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas",
      { subscriptionId, resourceGroupName, applicationName, serviceName }
    );
    return this.send<ServiceReplicaList>("GET", path, { signal: options.signal });
  }

  /** `GET .../services/{serviceName}/replicas/{replicaName}` - gets one replica. */
  async getReplica(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    serviceName: string,
    replicaName: string,
    options: RequestOptions = {}
  ): Promise<ServiceReplicaDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}",
      { subscriptionId, resourceGroupName, applicationName, serviceName, replicaName }
    );
    return this.send<ServiceReplicaDescription>("GET", path, { signal: options.signal });
  }

  /** `GET .../replicas/{replicaName}/codePackages/{codePackageName}/logs` - container logs. */
  async getContainerLog(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    serviceName: string,
    replicaName: string,
    codePackageName: string,
    params: { tail?: number } = {},
    options: RequestOptions = {}
  ): Promise<ContainerLogs> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}/codePackages/{codePackageName}/logs",
      { subscriptionId, resourceGroupName, applicationName, serviceName, replicaName, codePackageName }
    );
    return this.send<ContainerLogs>("GET", path, { query: { tail: params.tail }, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks`. */
  async listNetworksByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescriptionList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks",
      { subscriptionId, resourceGroupName }
    );
    return this.send<NetworkResourceDescriptionList>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../networks/{networkName}` - deletes a network. */
  async deleteNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    networkName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      { subscriptionId, resourceGroupName, networkName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../networks/{networkName}` - gets a network. */
  async getNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    networkName: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      { subscriptionId, resourceGroupName, networkName }
    );
    return this.send<NetworkResourceDescription>("GET", path, { signal: options.signal });
  }

  /** `PUT .../networks/{networkName}` - creates or updates a network. */
  async createNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    networkName: string,
    body: NetworkResourceDescription,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
      { subscriptionId, resourceGroupName, networkName }
    );
    return this.send<NetworkResourceDescription>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  async listVolumesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescriptionList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes",
      { subscriptionId, resourceGroupName }
    );
    return this.send<VolumeResourceDescriptionList>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../volumes/{volumeName}` - deletes a volume. */
  async deleteVolume(
    subscriptionId: string,
    resourceGroupName: string,
    volumeName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
      { subscriptionId, resourceGroupName, volumeName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../volumes/{volumeName}` - gets a volume. */
  async getVolume(
    subscriptionId: string,
    resourceGroupName: string,
    volumeName: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
      { subscriptionId, resourceGroupName, volumeName }
    );
    return this.send<VolumeResourceDescription>("GET", path, { signal: options.signal });
  }

  /** `PUT .../volumes/{volumeName}` - creates or updates a volume. */
  async createVolume(
    subscriptionId: string,
    resourceGroupName: string,
    volumeName: string,
    body: VolumeResourceDescription,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
      { subscriptionId, resourceGroupName, volumeName }
    );
    return this.send<VolumeResourceDescription>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ServiceFabricMeshClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceFabricMeshClient {
  return new ServiceFabricMeshClient(options);
}
