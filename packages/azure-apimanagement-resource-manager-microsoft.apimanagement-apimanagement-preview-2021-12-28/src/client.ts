/**
 * Zero-dependency TypeScript SDK for the Azure API Management private endpoint
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-28`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONNECTIONS = `${SERVICE}/privateEndpointConnections`;
const CONNECTION = `${CONNECTIONS}/{privateEndpointConnectionName}`;
const LINK_RESOURCES = `${SERVICE}/privateLinkResources`;
const LINK_RESOURCE = `${LINK_RESOURCES}/{privateLinkSubResourceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "PrivateEndpointConnection_ListByService" },
  { method: "GET", path: CONNECTION, operationId: "PrivateEndpointConnection_GetByName" },
  { method: "PUT", path: CONNECTION, operationId: "PrivateEndpointConnection_CreateOrUpdate" },
  { method: "DELETE", path: CONNECTION, operationId: "PrivateEndpointConnection_Delete" },
  { method: "GET", path: LINK_RESOURCES, operationId: "PrivateEndpointConnection_ListPrivateLinkResources" },
  { method: "GET", path: LINK_RESOURCE, operationId: "PrivateEndpointConnection_GetPrivateLinkResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by every API Management resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Reference to an Azure private endpoint. */
export interface PrivateEndpoint {
  readonly id?: string;
}

/** Connection state of a private endpoint connection. */
export interface PrivateLinkServiceConnectionState {
  readonly status?: string;
  readonly description?: string;
  readonly actionsRequired?: string;
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpoint;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly provisioningState?: string;
}

/** Private endpoint connection resource. */
export interface PrivateEndpointConnection extends Resource {
  readonly properties?: PrivateEndpointConnectionProperties;
}

/** Paged list of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  readonly value?: readonly PrivateEndpointConnection[];
  readonly nextLink?: string;
}

/** Request body used to approve or reject a private endpoint connection. */
export interface PrivateEndpointConnectionRequest {
  readonly id?: string;
  readonly properties?: {
    readonly privateEndpoint?: PrivateEndpoint;
    readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  };
}

/** A private link resource of the API Management service. */
export interface PrivateLinkResource extends Resource {
  readonly properties?: {
    readonly groupId?: string;
    readonly requiredMembers?: readonly string[];
    readonly requiredZoneNames?: readonly string[];
  };
}

/** Paged list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly value?: readonly PrivateLinkResource[];
  readonly nextLink?: string;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Result of a request that returns no JSON body. */
export interface EmptyResult {
  readonly status: number;
  readonly etag: string | null;
}

/** Result of a long-running operation that may or may not return a body. */
export interface OperationResult<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly value?: T;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2021-12-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single private endpoint connection. */
export interface ConnectionParams extends ServiceParams {
  /** Name of the private endpoint connection. */
  readonly privateEndpointConnectionName: string;
}

/** Parameters identifying a single private link resource. */
export interface PrivateLinkResourceParams extends ServiceParams {
  /** Name of the private link resource. */
  readonly privateLinkSubResourceName: string;
}

/** Parameters of the `CreateOrUpdate` operation. */
export interface CreateOrUpdateConnectionParams extends ConnectionParams {
  /** Approve or reject payload. */
  readonly body: PrivateEndpointConnectionRequest;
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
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
 * Typed client for the Azure API Management private endpoint API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const connections = await client.listPrivateEndpointConnections({
 *   subscriptionId, resourceGroupName, serviceName,
 * });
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

  /** Concrete path of the private endpoint connections collection. */
  connectionsPath(params: ServiceParams): string {
    return CONNECTIONS.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single private endpoint connection. */
  connectionPath(params: ConnectionParams): string {
    const name = segment(params.privateEndpointConnectionName, "privateEndpointConnectionName");
    return `${this.connectionsPath(params)}/${name}`;
  }

  /** Concrete path of the private link resources collection. */
  linkResourcesPath(params: ServiceParams): string {
    return this.connectionsPath(params).replace(/privateEndpointConnections$/, "privateLinkResources");
  }

  /** Concrete path of a single private link resource. */
  linkResourcePath(params: PrivateLinkResourceParams): string {
    const name = segment(params.privateLinkSubResourceName, "privateLinkSubResourceName");
    return `${this.linkResourcesPath(params)}/${name}`;
  }

  /** `GET .../privateEndpointConnections` */
  async listPrivateEndpointConnections(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    return this.request<PrivateEndpointConnectionListResult>("GET", this.connectionsPath(params), options);
  }

  /** `GET .../privateEndpointConnections/{privateEndpointConnectionName}` */
  async getPrivateEndpointConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>("GET", this.connectionPath(params), options);
  }

  /** `PUT .../privateEndpointConnections/{privateEndpointConnectionName}` */
  async createOrUpdatePrivateEndpointConnection(
    params: CreateOrUpdateConnectionParams,
    options: RequestOptions = {}
  ): Promise<OperationResult<PrivateEndpointConnection>> {
    const response = await this.send("PUT", this.connectionPath(params), options, params.body);
    const text = await response.text();
    const value = parseBody(text, true) as PrivateEndpointConnection | undefined;
    return { status: response.status, etag: response.headers.get("ETag"), value };
  }

  /** `DELETE .../privateEndpointConnections/{privateEndpointConnectionName}` */
  async deletePrivateEndpointConnection(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    const response = await this.send("DELETE", this.connectionPath(params), options);
    await response.text();
    return { status: response.status, etag: response.headers.get("ETag") };
  }

  /** `GET .../privateLinkResources` */
  async listPrivateLinkResources(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    return this.request<PrivateLinkResourceListResult>("GET", this.linkResourcesPath(params), options);
  }

  /** `GET .../privateLinkResources/{privateLinkSubResourceName}` */
  async getPrivateLinkResource(
    params: PrivateLinkResourceParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResource> {
    return this.request<PrivateLinkResource>("GET", this.linkResourcePath(params), options);
  }

  private async send(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
    const response = await this.send(method, path, options);
    const text = await response.text();
    return parseBody(text, true) as T;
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
