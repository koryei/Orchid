/**
 * Zero-dependency TypeScript SDK for the Azure MariaDB Private Link Resources
 * API (`apisguru-apis-azure.com-mariadb-privatelinkresources-2018-06-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateLinkResources",
    operationId: "PrivateLinkResources_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateLinkResources/{groupName}",
    operationId: "PrivateLinkResources_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of a private link resource. */
export interface PrivateLinkResourceProperties {
  readonly groupId?: string;
  readonly requiredMembers?: readonly string[];
}

/** A private link resource of a MariaDB server. */
export interface PrivateLinkResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PrivateLinkResourceProperties;
}

/** Paged list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly value?: readonly PrivateLinkResource[];
  readonly nextLink?: string;
}

/** ARM error payload returned on failures. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** ARM error envelope returned on failures. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (2018-06-01). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

/** Path parameters shared by every operation of this API. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.listByServer}. */
export interface ListByServerParams extends ScopeParams {
  /** Extra query parameters forwarded verbatim. */
  query?: Record<string, QueryValue>;
}

/** Parameters accepted by {@link OrchidClient.get}. */
export interface GetParams extends ScopeParams {
  groupName: string;
  query?: Record<string, QueryValue>;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RESOURCE_GROUP_PATTERN = /^[-\w._()]{1,90}$/;
const PATH_PARAM_PATTERN = /\{([^{}]+)\}/g;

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

function requireNonEmpty(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
}

function assertResourceGroup(value: string): string {
  if (!RESOURCE_GROUP_PATTERN.test(value)) {
    throw new Error("Invalid resourceGroupName (must match ^[-\\w._()]+$, 1-90 chars)");
  }
  return value;
}

/** Fill `{param}` placeholders of an OpenAPI path template. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(PATH_PARAM_PATTERN, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      return match;
    }
    return encodeURIComponent(requireNonEmpty(name, value));
  });
}

/**
 * Typed client for the Azure MariaDB Private Link Resources API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listByServer({
 *   subscriptionId: "00000000-1111-2222-3333-444444444444",
 *   resourceGroupName: "Default",
 *   serverName: "test-svr",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /**
   * `GET .../servers/{serverName}/privateLinkResources` —
   * gets the private link resources for a MariaDB server.
   */
  async listByServer(
    params: ListByServerParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    const path = expandPath(SDK_ENDPOINTS[0]?.path ?? "", {
      subscriptionId: params.subscriptionId,
      resourceGroupName: assertResourceGroup(params.resourceGroupName),
      serverName: params.serverName,
    });
    return this.request<PrivateLinkResourceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, ...params.query },
      options
    );
  }

  /**
   * `GET .../servers/{serverName}/privateLinkResources/{groupName}` —
   * gets a single private link resource for a MariaDB server.
   */
  async get(params: GetParams, options: RequestOptions = {}): Promise<PrivateLinkResource> {
    const path = expandPath(SDK_ENDPOINTS[1]?.path ?? "", {
      subscriptionId: params.subscriptionId,
      resourceGroupName: assertResourceGroup(params.resourceGroupName),
      serverName: params.serverName,
      groupName: params.groupName,
    });
    return this.request<PrivateLinkResource>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, ...params.query },
      options
    );
  }

  /** Follow `nextLink` until the whole collection has been read. */
  async listByServerAll(
    params: ListByServerParams,
    options: RequestOptions = {}
  ): Promise<readonly PrivateLinkResource[]> {
    const collected: PrivateLinkResource[] = [];
    let page = await this.listByServer(params, options);
    for (let guard = 0; guard < 100; guard += 1) {
      for (const item of page.value ?? []) {
        collected.push(item);
      }
      const next = page.nextLink;
      if (!next) {
        return collected;
      }
      page = await this.requestPage(next, options);
    }
    return collected;
  }

  private async requestPage(nextLink: string, options: RequestOptions): Promise<PrivateLinkResourceListResult> {
    const url = new URL(nextLink, this.baseUrl);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    return this.request<PrivateLinkResourceListResult>("GET", `${url.pathname}${url.search}`, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
