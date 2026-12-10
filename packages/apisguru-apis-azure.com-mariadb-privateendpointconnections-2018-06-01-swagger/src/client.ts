/**
 * Zero-dependency TypeScript SDK for the Azure MariaDB Private Endpoint
 * Connections API (`apisguru-apis-azure.com-mariadb-privateendpointconnections-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Private Endpoint Connections OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections",
    operationId: "PrivateEndpointConnections_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource id of a private endpoint. */
export interface PrivateEndpointProperty {
  readonly id?: string;
}

/** State of the private link service connection. */
export interface PrivateLinkServiceConnectionStateProperty {
  readonly actionsRequired?: string;
  readonly description: string;
  readonly status: string;
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpointProperty;
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionStateProperty;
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
  readonly nextLink?: string;
  readonly value?: readonly PrivateEndpointConnection[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Error payload returned by the Azure management plane. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Error response from the Azure management plane. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Common path parameters of every operation in this API. */
export interface ServerScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
}

/** Path parameters identifying one private endpoint connection. */
export interface ConnectionScope extends ServerScope {
  readonly privateEndpointConnectionName: string;
}

/** Constructor options for {@link PrivateEndpointConnectionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01`. */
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
const DEFAULT_API_VERSION = "2018-06-01";
const PROVIDER_PATH = "/providers/Microsoft.DBforMariaDB/servers";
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
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function connectionPath(scope: ConnectionScope): string {
  return fillPath(
    `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER_PATH}/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}`,
    {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serverName: scope.serverName,
      privateEndpointConnectionName: scope.privateEndpointConnectionName,
    }
  );
}

function serverPath(scope: ServerScope): string {
  return fillPath(
    `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER_PATH}/{serverName}/privateEndpointConnections`,
    {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serverName: scope.serverName,
    }
  );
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
 * Typed client for the Azure MariaDB private endpoint connections API.
 *
 * @example
 * const client = new PrivateEndpointConnectionsClient({ token: process.env.AZURE_TOKEN });
 * const list = await client.listByServer({ subscriptionId, resourceGroupName, serverName });
 */
export class PrivateEndpointConnectionsClient {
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

  /** `GET .../privateEndpointConnections` - gets all private endpoint connections on a server. */
  async listByServer(
    scope: ServerScope,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    return this.send<PrivateEndpointConnectionListResult>("GET", serverPath(scope), {
      signal: options.signal,
    });
  }

  /** `GET .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async get(
    scope: ConnectionScope,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.send<PrivateEndpointConnection>("GET", connectionPath(scope), {
      signal: options.signal,
    });
  }

  /** `PUT .../privateEndpointConnections/{privateEndpointConnectionName}` - approve or reject. */
  async createOrUpdate(
    scope: ConnectionScope,
    body: PrivateEndpointConnection,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.send<PrivateEndpointConnection>("PUT", connectionPath(scope), {
      body,
      signal: options.signal,
    });
  }

  /** `PATCH .../privateEndpointConnections/{privateEndpointConnectionName}` - update tags. */
  async updateTags(
    scope: ConnectionScope,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.send<PrivateEndpointConnection>("PATCH", connectionPath(scope), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async delete(scope: ConnectionScope, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", connectionPath(scope), { signal: options.signal });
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

/** Convenience factory mirroring `new PrivateEndpointConnectionsClient(options)`. */
export function createClient(options: ClientOptions = {}): PrivateEndpointConnectionsClient {
  return new PrivateEndpointConnectionsClient(options);
}
