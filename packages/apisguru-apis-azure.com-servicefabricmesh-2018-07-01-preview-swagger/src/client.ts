/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Mesh management API
 * (`apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request is origin-pinned, path-sanitized, payload-bounded and
 * credential-redacted by the guards in `./security`.
 */
import {
  TokenSource,
  assertSafeBaseUrl,
  assertSafePath,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQuery,
  sanitizeSegment,
  type QueryScalar,
  type TokenProvider,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Service Fabric Mesh OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ServiceFabricMesh/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications", operationId: "Application_ListBySubscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks", operationId: "Network_ListBySubscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes", operationId: "Volume_ListBySubscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications", operationId: "Application_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}", operationId: "Application_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}", operationId: "Application_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}", operationId: "Application_Create" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services", operationId: "Service_ListByApplicationName" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}", operationId: "Service_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas", operationId: "Replica_ListByServiceName" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}", operationId: "Replica_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}/codePackages/{codePackageName}/logs", operationId: "CodePackage_GetContainerLog" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks", operationId: "Network_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}", operationId: "Network_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}", operationId: "Network_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}", operationId: "Network_Create" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes", operationId: "Volume_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}", operationId: "Volume_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}", operationId: "Volume_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}", operationId: "Volume_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = QueryScalar;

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
  /** Async OAuth2 token supplier; concurrent callers share one refresh. */
  tokenProvider?: TokenProvider;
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

/** Method and path template of one OpenAPI operation. */
type Operation = readonly [method: string, path: string];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizeSegment(key, value);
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

const OPERATIONS = {
  operationsList: ["GET", "/providers/Microsoft.ServiceFabricMesh/operations"],
  applicationsBySubscription: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications",
  ],
  networksBySubscription: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks",
  ],
  volumesBySubscription: [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes",
  ],
  applicationsByResourceGroup: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications",
  ],
  application: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}",
  ],
  services: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services",
  ],
  service: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}",
  ],
  replicas: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas",
  ],
  replica: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}",
  ],
  containerLog: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}/codePackages/{codePackageName}/logs",
  ],
  networksByResourceGroup: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks",
  ],
  network: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}",
  ],
  volumesByResourceGroup: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes",
  ],
  volume: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}",
  ],
} satisfies Record<string, Operation>;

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
  private readonly tokenSource: TokenSource;
  private readonly staticToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.origin + (base.pathname.endsWith("/") ? base.pathname.slice(0, -1) : base.pathname);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.staticToken = options.token === undefined ? undefined : sanitizeHeaderValue(options.token);
    this.tokenSource = new TokenSource(this.staticToken, options.tokenProvider);
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(name)] = sanitizeHeaderValue(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Drop the cached OAuth token so the next request refreshes exactly once. */
  invalidateToken(): void {
    this.tokenSource.invalidate();
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const origin = new URL(this.baseUrl).origin;
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(sanitizeQuery(query ?? {}))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /providers/Microsoft.ServiceFabricMesh/operations` - lists all available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>(OPERATIONS.operationsList, {}, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications`. */
  async listApplicationsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescriptionList> {
    return this.call<ApplicationResourceDescriptionList>(
      OPERATIONS.applicationsBySubscription,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks`. */
  async listNetworksBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescriptionList> {
    return this.call<NetworkResourceDescriptionList>(
      OPERATIONS.networksBySubscription,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  async listVolumesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescriptionList> {
    return this.call<VolumeResourceDescriptionList>(
      OPERATIONS.volumesBySubscription,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications`. */
  async listApplicationsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescriptionList> {
    return this.call<ApplicationResourceDescriptionList>(
      OPERATIONS.applicationsByResourceGroup,
      { subscriptionId, resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../applications/{applicationName}` - deletes an application resource. */
  async deleteApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(OPERATIONS.application[1], { subscriptionId, resourceGroupName, applicationName }),
      { signal: options.signal }
    );
  }

  /** `GET .../applications/{applicationName}` - gets an application resource. */
  async getApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescription> {
    return this.call<ApplicationResourceDescription>(
      OPERATIONS.application,
      { subscriptionId, resourceGroupName, applicationName },
      {},
      options
    );
  }

  /** `PUT .../applications/{applicationName}` - creates or updates an application. */
  async createApplication(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    body: ApplicationResourceDescription,
    options: RequestOptions = {}
  ): Promise<ApplicationResourceDescription> {
    return this.send<ApplicationResourceDescription>(
      "PUT",
      fillPath(OPERATIONS.application[1], { subscriptionId, resourceGroupName, applicationName }),
      { body, signal: options.signal }
    );
  }

  /** `GET .../applications/{applicationName}/services` - lists services of an application. */
  async listServices(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    options: RequestOptions = {}
  ): Promise<ServiceList> {
    return this.call<ServiceList>(
      OPERATIONS.services,
      { subscriptionId, resourceGroupName, applicationName },
      {},
      options
    );
  }

  /** `GET .../services/{serviceName}` - gets the properties of a service. */
  async getService(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceResourceDescription> {
    return this.call<ServiceResourceDescription>(
      OPERATIONS.service,
      { subscriptionId, resourceGroupName, applicationName, serviceName },
      {},
      options
    );
  }

  /** `GET .../services/{serviceName}/replicas` - lists replicas of a service. */
  async listReplicas(
    subscriptionId: string,
    resourceGroupName: string,
    applicationName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ServiceReplicaList> {
    return this.call<ServiceReplicaList>(
      OPERATIONS.replicas,
      { subscriptionId, resourceGroupName, applicationName, serviceName },
      {},
      options
    );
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
    return this.call<ServiceReplicaDescription>(
      OPERATIONS.replica,
      { subscriptionId, resourceGroupName, applicationName, serviceName, replicaName },
      {},
      options
    );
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
    return this.call<ContainerLogs>(
      OPERATIONS.containerLog,
      { subscriptionId, resourceGroupName, applicationName, serviceName, replicaName, codePackageName },
      { tail: params.tail },
      options
    );
  }

  /** `GET .../networks` - lists network resources in a resource group. */
  async listNetworksByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescriptionList> {
    return this.call<NetworkResourceDescriptionList>(
      OPERATIONS.networksByResourceGroup,
      { subscriptionId, resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../networks/{networkName}` - deletes a network resource. */
  async deleteNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    networkName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(OPERATIONS.network[1], { subscriptionId, resourceGroupName, networkName }),
      { signal: options.signal }
    );
  }

  /** `GET .../networks/{networkName}` - gets a network resource. */
  async getNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    networkName: string,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescription> {
    return this.call<NetworkResourceDescription>(
      OPERATIONS.network,
      { subscriptionId, resourceGroupName, networkName },
      {},
      options
    );
  }

  /** `PUT .../networks/{networkName}` - creates or updates a network resource. */
  async createNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    networkName: string,
    body: NetworkResourceDescription,
    options: RequestOptions = {}
  ): Promise<NetworkResourceDescription> {
    return this.send<NetworkResourceDescription>(
      "PUT",
      fillPath(OPERATIONS.network[1], { subscriptionId, resourceGroupName, networkName }),
      { body, signal: options.signal }
    );
  }

  /** `GET .../volumes` - lists volume resources in a resource group. */
  async listVolumesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescriptionList> {
    return this.call<VolumeResourceDescriptionList>(
      OPERATIONS.volumesByResourceGroup,
      { subscriptionId, resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../volumes/{volumeName}` - deletes a volume resource. */
  async deleteVolume(
    subscriptionId: string,
    resourceGroupName: string,
    volumeName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(OPERATIONS.volume[1], { subscriptionId, resourceGroupName, volumeName }),
      { signal: options.signal }
    );
  }

  /** `GET .../volumes/{volumeName}` - gets a volume resource. */
  async getVolume(
    subscriptionId: string,
    resourceGroupName: string,
    volumeName: string,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescription> {
    return this.call<VolumeResourceDescription>(
      OPERATIONS.volume,
      { subscriptionId, resourceGroupName, volumeName },
      {},
      options
    );
  }

  /** `PUT .../volumes/{volumeName}` - creates or updates a volume resource. */
  async createVolume(
    subscriptionId: string,
    resourceGroupName: string,
    volumeName: string,
    body: VolumeResourceDescription,
    options: RequestOptions = {}
  ): Promise<VolumeResourceDescription> {
    return this.send<VolumeResourceDescription>(
      "PUT",
      fillPath(OPERATIONS.volume[1], { subscriptionId, resourceGroupName, volumeName }),
      { body, signal: options.signal }
    );
  }

  private async call<T>(
    operation: Operation,
    params: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const [method, template] = operation;
    return this.send<T>(method, fillPath(template, params), { query, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText =
      options.body === undefined ? undefined : JSON.stringify(assertSafePayload(options.body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.tokenSource.get();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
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
        if (response.status === 401) {
          this.tokenSource.invalidate();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        if (response.status === 401 && attempt < this.maxRetries) {
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, this.staticToken, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(redactSecrets(`${method} ${path}: ${message}`, this.staticToken));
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
