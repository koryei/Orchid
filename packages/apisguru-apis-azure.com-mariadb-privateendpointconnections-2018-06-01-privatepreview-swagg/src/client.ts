/**
 * Zero-dependency TypeScript SDK for the Azure MariaDB
 * Private Endpoint Connections API (`2018-06-01-privatepreview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base path shared by every operation in the OpenAPI document. */
const SERVER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections";
const CONNECTION_PATH = `${SERVER_PATH}/{privateEndpointConnectionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVER_PATH, operationId: "PrivateEndpointConnections_ListByServer" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "PrivateEndpointConnections_Delete" },
  { method: "GET", path: CONNECTION_PATH, operationId: "PrivateEndpointConnections_Get" },
  { method: "PATCH", path: CONNECTION_PATH, operationId: "PrivateEndpointConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "PrivateEndpointConnections_CreateOrUpdate" },
];

/** API version sent as the required `api-version` query parameter. */
export const API_VERSION = "2018-06-01-privatepreview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The private link service connection state of a connection. */
export interface PrivateLinkServiceConnectionState {
  readonly status: string;
  readonly description: string;
  readonly actionsRequired?: string;
}

/** Reference to the private endpoint resource. */
export interface PrivateEndpointProperty {
  readonly id?: string;
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpointProperty;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly provisioningState?: string;
}

/** A private endpoint connection resource. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
}

/** A list of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  readonly value?: readonly PrivateEndpointConnection[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Body of an ARM cloud error. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Error response describing why an operation failed. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link MariaDbPrivateEndpointConnectionsClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** API version query value (default {@link API_VERSION}). */
  apiVersion?: string;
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

/** Parameters identifying a MariaDB server. */
export interface ServerParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
}

/** Parameters identifying one private endpoint connection. */
export interface ConnectionParams extends ServerParams {
  readonly privateEndpointConnectionName: string;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure MariaDB Private Endpoint Connections API.
 *
 * @example
 * const client = new MariaDbPrivateEndpointConnectionsClient();
 * const list = await client.listByServer({
 *   subscriptionId: "00000000-1111-2222-3333-444444444444",
 *   resourceGroupName: "Default",
 *   serverName: "test-svr",
 * });
 */
export class MariaDbPrivateEndpointConnectionsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` on the server connection collection — list all connections. */
  async listByServer(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    return this.request<PrivateEndpointConnectionListResult>(
      "GET",
      SERVER_PATH,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET` on one connection. */
  async get(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "GET",
      CONNECTION_PATH,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT` on one connection — approve or reject it. */
  async createOrUpdate(
    params: ConnectionParams,
    body: PrivateEndpointConnection,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      CONNECTION_PATH,
      { ...params },
      body,
      options
    );
  }

  /** `PATCH` on one connection — update its tags. */
  async updateTags(
    params: ConnectionParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PATCH",
      CONNECTION_PATH,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE` on one connection. */
  async deleteConnection(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CONNECTION_PATH, { ...params }, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new MariaDbPrivateEndpointConnectionsClient(options)`. */
export function createClient(options: ClientOptions = {}): MariaDbPrivateEndpointConnectionsClient {
  return new MariaDbPrivateEndpointConnectionsClient(options);
}
