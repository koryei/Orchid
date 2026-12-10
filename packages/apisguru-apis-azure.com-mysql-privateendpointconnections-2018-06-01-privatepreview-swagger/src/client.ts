/**
 * Zero-dependency TypeScript SDK for the Azure MySQL Private Endpoint
 * Connections API (`2018-06-01-privatepreview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONNECTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateEndpointConnections";
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{privateEndpointConnectionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS_PATH, operationId: "PrivateEndpointConnections_ListByServer" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "PrivateEndpointConnections_Delete" },
  { method: "GET", path: CONNECTION_PATH, operationId: "PrivateEndpointConnections_Get" },
  { method: "PATCH", path: CONNECTION_PATH, operationId: "PrivateEndpointConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "PrivateEndpointConnections_CreateOrUpdate" },
];

/** Default API version sent as the `api-version` query parameter. */
export const API_VERSION = "2018-06-01-privatepreview";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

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
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
}

/** A page of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  readonly value?: readonly PrivateEndpointConnection[];
  readonly nextLink?: string;
}

/** Tags payload for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Body of an ARM error response. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** An error response from the Azure management API. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Resource group used to fill `{resourceGroupName}`. */
  resourceGroupName?: string;
  /** MySQL server name used to fill `{serverName}`. */
  serverName?: string;
  /** API version, defaults to `2018-06-01-privatepreview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** Path parameters shared by every operation. */
export interface ScopeParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  serverName?: string;
}

/** Path parameters of a single private endpoint connection. */
export interface ConnectionParams extends ScopeParams {
  privateEndpointConnectionName: string;
}

/** Parameters of `PATCH` (update tags). */
export interface UpdateTagsParams extends ConnectionParams {
  body: TagsObject;
}

/** Parameters of `PUT` (approve or reject). */
export interface CreateOrUpdateParams extends ConnectionParams {
  body: PrivateEndpointConnection;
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

function required(value: string | undefined, name: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure MySQL Private Endpoint Connections API.
 *
 * @example
 * const client = new OrchidClient({
 *   subscriptionId: "00000000-1111-2222-3333-444444444444",
 *   resourceGroupName: "Default",
 *   serverName: "test-svr",
 *   accessToken: process.env.AZURE_TOKEN,
 * });
 * const page = await client.listByServer();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serverName: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serverName = options.serverName;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL, substituting `{param}` placeholders. */
  buildUrl(
    path: string,
    params: Record<string, string | undefined>,
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      return encodeURIComponent(required(params[name], name));
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private scope(params: ScopeParams): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName ?? this.resourceGroupName,
      serverName: params.serverName ?? this.serverName,
    };
  }

  private connectionScope(params: ConnectionParams): Record<string, string | undefined> {
    return { ...this.scope(params), privateEndpointConnectionName: params.privateEndpointConnectionName };
  }

  /** `GET .../privateEndpointConnections` — list connections on a server. */
  async listByServer(
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    return this.request<PrivateEndpointConnectionListResult>(
      "GET",
      CONNECTIONS_PATH,
      this.scope(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../privateEndpointConnections/{name}` — get one connection. */
  async get(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "GET",
      CONNECTION_PATH,
      this.connectionScope(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../privateEndpointConnections/{name}` — approve or reject. */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection | undefined> {
    return this.request<PrivateEndpointConnection | undefined>(
      "PUT",
      CONNECTION_PATH,
      this.connectionScope(params),
      {},
      params.body,
      options
    );
  }

  /** `PATCH .../privateEndpointConnections/{name}` — update tags. */
  async updateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PATCH",
      CONNECTION_PATH,
      this.connectionScope(params),
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../privateEndpointConnections/{name}` — delete a connection. */
  async delete(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      CONNECTION_PATH,
      this.connectionScope(params),
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    params: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, params, { "api-version": this.apiVersion, ...query });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
