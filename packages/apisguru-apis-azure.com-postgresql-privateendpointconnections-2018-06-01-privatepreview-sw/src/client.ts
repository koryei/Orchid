/**
 * Zero-dependency TypeScript SDK for the Azure PostgreSQL Private Endpoint
 * Connections API (`apisguru-apis-azure.com-postgresql-privateendpointconnections-2018-06-01-privatepreview-sw`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections",
    operationId: "PrivateEndpointConnections_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by private endpoint connections. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Private endpoint reference attached to a connection. */
export interface PrivateEndpointProperty {
  readonly id?: string;
}

/** Connection state of the private link service connection. */
export interface PrivateLinkServiceConnectionStateProperty {
  readonly status: string;
  readonly description: string;
  readonly actionsRequired?: string;
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpointProperty;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionStateProperty;
  readonly provisioningState?: string;
}

/** A private endpoint connection resource. */
export interface PrivateEndpointConnection extends Resource {
  readonly properties?: PrivateEndpointConnectionProperties;
}

/** Paged list of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  readonly value?: readonly PrivateEndpointConnection[];
  readonly nextLink?: string;
}

/** Tags object used by patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** A body of an Azure Resource Manager error response. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** An error response from the Azure Resource Manager service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Path parameters shared by every operation of this API. */
export interface ResourcePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
}

/** Path parameters for operations addressing a single connection. */
export interface ConnectionPathParams extends ResourcePathParams {
  privateEndpointConnectionName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Subscription id used when a call does not pass one. */
  subscriptionId?: string;
  /** API version query value (default `2018-06-01-privatepreview`). */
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
const DEFAULT_API_VERSION = "2018-06-01-privatepreview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PARAM_PATTERN = /\{([^}]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === "..") {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encoded;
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
 * Typed client for the Azure PostgreSQL Private Endpoint Connections API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
 * const list = await client.listByServer({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "Default",
 *   serverName: "test-svr",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a templated endpoint path with URL-encoded parameter values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(PARAM_PATTERN, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeSegment(value);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../privateEndpointConnections` — all connections on a server. */
  async listByServer(
    params: ResourcePathParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    const sub = this.resolveSubscription(params.subscriptionId);
    const path = this.buildPath(SDK_ENDPOINTS[0]!.path, {
      subscriptionId: sub,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
    });
    return this.request<PrivateEndpointConnectionListResult>("GET", path, undefined, options);
  }

  /** `DELETE .../privateEndpointConnections/{name}` — delete a connection. */
  async delete(
    params: ConnectionPathParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection | undefined> {
    const sub = this.resolveSubscription(params.subscriptionId);
    const path = this.buildPath(SDK_ENDPOINTS[1]!.path, {
      subscriptionId: sub,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
      privateEndpointConnectionName: params.privateEndpointConnectionName,
    });
    return this.request<PrivateEndpointConnection | undefined>("DELETE", path, undefined, options);
  }

  /** `GET .../privateEndpointConnections/{name}` — a single connection. */
  async get(
    params: ConnectionPathParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    const sub = this.resolveSubscription(params.subscriptionId);
    const path = this.buildPath(SDK_ENDPOINTS[2]!.path, {
      subscriptionId: sub,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
      privateEndpointConnectionName: params.privateEndpointConnectionName,
    });
    return this.request<PrivateEndpointConnection>("GET", path, undefined, options);
  }

  /** `PATCH .../privateEndpointConnections/{name}` — update tags. */
  async updateTags(
    params: ConnectionPathParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    const sub = this.resolveSubscription(params.subscriptionId);
    const path = this.buildPath(SDK_ENDPOINTS[3]!.path, {
      subscriptionId: sub,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
      privateEndpointConnectionName: params.privateEndpointConnectionName,
    });
    return this.request<PrivateEndpointConnection>("PATCH", path, body, options);
  }

  /** `PUT .../privateEndpointConnections/{name}` — approve or reject. */
  async createOrUpdate(
    params: ConnectionPathParams,
    body: PrivateEndpointConnection,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    const sub = this.resolveSubscription(params.subscriptionId);
    const path = this.buildPath(SDK_ENDPOINTS[4]!.path, {
      subscriptionId: sub,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
      privateEndpointConnectionName: params.privateEndpointConnectionName,
    });
    return this.request<PrivateEndpointConnection>("PUT", path, body, options);
  }

  private resolveSubscription(subscriptionId: string | undefined): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("Missing subscriptionId");
    }
    return value;
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        if (this.accessToken) {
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
