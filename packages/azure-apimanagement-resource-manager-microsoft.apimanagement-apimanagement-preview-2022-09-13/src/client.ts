/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`Microsoft.ApiManagement`, `2022-09-01-preview`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions",
    operationId: "PortalRevision_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
    operationId: "PortalRevision_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
    operationId: "PortalRevision_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
    operationId: "PortalRevision_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
    operationId: "PortalRevision_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Record<string, string | number>;

/** Developer portal revision state. */
export type PortalRevisionStatus = "pending" | "publishing" | "completed" | "failed";

/** A developer portal revision resource. */
export interface PortalRevisionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly description?: string;
    readonly status?: PortalRevisionStatus;
    readonly isCurrent?: boolean;
    readonly createdDateTime?: string;
    readonly updatedDateTime?: string;
  };
}

/** Paged collection of portal revisions. */
export interface PortalRevisionCollection {
  readonly value: readonly PortalRevisionContract[];
  readonly nextLink?: string;
}

/** Scope shared by every portal revision operation. */
export interface ServiceScope {
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters of `PortalRevision_ListByService`. */
export interface ListPortalRevisionsParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters addressing a single portal revision. */
export interface PortalRevisionParams extends ServiceScope {
  portalRevisionId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** ARM api-version, defaults to `2022-09-01-preview`. */
  apiVersion?: string;
  /** Static bearer token sent as `Authorization`. */
  token?: string;
  /** Async bearer token source (refreshed per request, race-safe). */
  tokenProvider?: () => string | Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  /** Per-call headers merged over the client headers (e.g. `If-Match`). */
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const REVISIONS_PATH = `${SERVICE_PATH}/portalRevisions`;
const REVISION_PATH = `${REVISIONS_PATH}/{portalRevisionId}`;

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

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new Error(`Illegal path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const revisions = await client.listPortalRevisions({ resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{placeholder}` segments of a path template. */
  expandPath(template: string, params: PathParams): string {
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(String(value));
    });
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

  /** `GET /portalRevisions` — lists developer portal revisions. */
  async listPortalRevisions(
    params: ListPortalRevisionsParams,
    options: RequestOptions = {}
  ): Promise<PortalRevisionCollection> {
    const path = this.expandPath(REVISIONS_PATH, this.scope(params));
    return this.request<PortalRevisionCollection>(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": this.apiVersion,
      },
      options
    );
  }

  /** `HEAD /portalRevisions/{portalRevisionId}` — reads the entity ETag. */
  async getPortalRevisionEntityTag(
    params: PortalRevisionParams,
    options: RequestOptions = {}
  ): Promise<string | null> {
    const path = this.expandPath(REVISION_PATH, this.revision(params));
    return this.request<string | null>(
      "HEAD",
      path,
      { "api-version": this.apiVersion },
      options,
      undefined,
      (response) => response.headers.get("ETag")
    );
  }

  /** `GET /portalRevisions/{portalRevisionId}` — reads one revision. */
  async getPortalRevision(
    params: PortalRevisionParams,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    const path = this.expandPath(REVISION_PATH, this.revision(params));
    return this.request<PortalRevisionContract>("GET", path, { "api-version": this.apiVersion }, options);
  }

  /** `PUT /portalRevisions/{portalRevisionId}` — creates or replaces a revision. */
  async createOrUpdatePortalRevision(
    params: PortalRevisionParams,
    body: PortalRevisionContract,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    const path = this.expandPath(REVISION_PATH, this.revision(params));
    return this.request<PortalRevisionContract>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      options,
      body
    );
  }

  /** `PATCH /portalRevisions/{portalRevisionId}` — updates description or makes it current. */
  async updatePortalRevision(
    params: PortalRevisionParams,
    body: PortalRevisionContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    const path = this.expandPath(REVISION_PATH, this.revision(params));
    return this.request<PortalRevisionContract>(
      "PATCH",
      path,
      { "api-version": this.apiVersion },
      { ...options, headers: { "If-Match": ifMatch, ...options.headers } },
      body
    );
  }

  private scope(params: ServiceScope): PathParams {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private revision(params: PortalRevisionParams): PathParams {
    return { ...this.scope(params), portalRevisionId: params.portalRevisionId };
  }

  private async authHeader(): Promise<string | undefined> {
    if (this.tokenProvider) {
      return `Bearer ${sanitizeHeaderValue(await this.tokenProvider())}`;
    }
    if (this.token) {
      return `Bearer ${sanitizeHeaderValue(this.token)}`;
    }
    return undefined;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    map: (response: Response, parsed: unknown) => T = (_response, parsed) => parsed as T
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const authorization = await this.authHeader();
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (authorization) {
          headers.set("Authorization", authorization);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return map(response, parsed);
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
