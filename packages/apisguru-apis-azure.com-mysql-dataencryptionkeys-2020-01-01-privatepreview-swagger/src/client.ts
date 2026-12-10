/**
 * Zero-dependency TypeScript SDK for the Azure MySQL Server Keys API
 * (`apisguru-apis-azure.com-mysql-dataencryptionkeys-2020-01-01-privatepreview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys",
    operationId: "ServerKeys_ListByInstance",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys/{keyName}",
    operationId: "ServerKeys_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys/{keyName}",
    operationId: "ServerKeys_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys/{keyName}",
    operationId: "ServerKeys_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager proxy resource. */
export interface ProxyResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Key type enum as modelled by the service. */
export type ServerKeyType = "AzureKeyVault";

/** Properties for a key execution. */
export interface ServerKeyProperties {
  creationDate?: string;
  serverKeyType: ServerKeyType;
  uri?: string;
}

/** A MySQL Server key. */
export interface ServerKey extends ProxyResource {
  kind?: string;
  properties?: ServerKeyProperties;
}

/** A list of MySQL Server keys. */
export interface ServerKeyListResult {
  nextLink?: string;
  value?: ServerKey[];
}

/** An error response from the service. */
export interface CloudErrorBody {
  code?: string;
  details?: CloudErrorBody[];
  message?: string;
  target?: string;
}

/** An error envelope returned for failed requests. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01-privatepreview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Path parameters addressing one MySQL server. */
export interface ServerScope {
  subscriptionId?: string;
  resourceGroupName: string;
  serverName: string;
}

/** Path parameters addressing one MySQL server key. */
export interface ServerKeyScope extends ServerScope {
  keyName: string;
}

/** Options accepted by `ServerKeys_ListByInstance`. */
export interface ListServerKeysParams {
  subscriptionId?: string;
  resourceGroupName: string;
  serverName: string;
}

/** Options accepted by `ServerKeys_Get`. */
export interface GetServerKeyParams extends ListServerKeysParams {
  keyName: string;
}

/** Options accepted by `ServerKeys_Delete`. */
export interface DeleteServerKeyParams extends ListServerKeysParams {
  keyName: string;
}

/** Options accepted by `ServerKeys_CreateOrUpdate`. */
export interface CreateOrUpdateServerKeyParams extends ListServerKeysParams {
  keyName: string;
  body: ServerKey;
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
const DEFAULT_API_VERSION = "2020-01-01-privatepreview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVERS_SEGMENT = "/providers/Microsoft.DBforMySQL/servers";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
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
 * Typed client for the Azure MySQL Server Keys API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const keys = await client.listByInstance({ resourceGroupName: "testrg", serverName: "testserver" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private serverPath(scope: ServerScope): string {
    const subscription = encodeSegment(this.subscriptionOf(scope.subscriptionId));
    return `/subscriptions/${subscription}/resourceGroups/${encodeSegment(
      scope.resourceGroupName
    )}${SERVERS_SEGMENT}/${encodeSegment(scope.serverName)}/keys`;
  }

  /** `GET .../servers/{serverName}/keys` — list the keys of a MySQL server. */
  async listByInstance(params: ListServerKeysParams, options: RequestOptions = {}): Promise<ServerKeyListResult> {
    return this.request<ServerKeyListResult>("GET", this.serverPath(params), {}, undefined, options);
  }

  /** `DELETE .../servers/{serverName}/keys/{keyName}` — delete a server key. */
  async delete(params: DeleteServerKeyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.serverPath(params)}/${encodeSegment(params.keyName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}/keys/{keyName}` — get a server key. */
  async get(params: GetServerKeyParams, options: RequestOptions = {}): Promise<ServerKey> {
    return this.request<ServerKey>(
      "GET",
      `${this.serverPath(params)}/${encodeSegment(params.keyName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT .../servers/{serverName}/keys/{keyName}` — create or update a server key. */
  async createOrUpdate(params: CreateOrUpdateServerKeyParams, options: RequestOptions = {}): Promise<ServerKey> {
    return this.request<ServerKey>(
      "PUT",
      `${this.serverPath(params)}/${encodeSegment(params.keyName)}`,
      {},
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
