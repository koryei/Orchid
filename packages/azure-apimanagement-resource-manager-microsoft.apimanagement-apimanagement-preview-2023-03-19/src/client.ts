/**
 * Zero-dependency TypeScript SDK for the Azure API Management Logger API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-19`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers",
    operationId: "Logger_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    operationId: "Logger_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Logger entity as returned by the Azure API Management service. */
export interface LoggerContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: LoggerContractProperties;
}

/** Mutable properties of a {@link LoggerContract}. */
export interface LoggerContractProperties {
  readonly loggerType: string;
  readonly description?: string;
  readonly credentials?: Record<string, string>;
  readonly isBuffered?: boolean;
  readonly resourceId?: string;
}

/** Payload accepted by the update operation. */
export interface LoggerUpdateContract {
  readonly properties?: LoggerUpdateProperties;
}

/** Mutable subset of logger properties used by PATCH. */
export interface LoggerUpdateProperties {
  readonly loggerType?: string;
  readonly description?: string;
  readonly credentials?: Record<string, string>;
  readonly isBuffered?: boolean;
}

/** Paged collection of logger entities. */
export interface LoggerCollection {
  readonly value?: readonly LoggerContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Error envelope returned by the Azure management plane. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** Detailed error payload. */
export interface ErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorBody[];
}

/** Scoping identifiers shared by every operation. */
export interface ScopeParams {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Resource group that owns the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Scope plus the logger identifier. */
export interface LoggerParams extends ScopeParams {
  /** Logger identifier. */
  loggerId: string;
}

/** Filters accepted by the list operation. */
export interface ListLoggersParams extends ScopeParams {
  /** OData filter expression. */
  filter?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management-plane root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** API version query value, defaults to `2023-03-01-preview`. */
  apiVersion?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
  /** Azure subscription identifier used when a call omits one. */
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
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
  /** `If-Match` header value for conditional writes. */
  ifMatch?: string;
}

/** Result of a raw request, including the ETag header. */
export interface ApiResponse<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerId}`;

function sanitizeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path traversal sequence in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizeSegment(key, value);
  });
}

/**
 * Typed client for the Azure API Management Logger API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const loggers = await client.listLoggers({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve a path template with concrete identifiers. */
  resolvePath(template: string, params: Record<string, string>): string {
    return fillPath(template, params);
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

  /** `GET /loggers` — lists the loggers of a service instance. */
  async listLoggers(params: ListLoggersParams, options: RequestOptions = {}): Promise<LoggerCollection> {
    const result = await this.send(
      "GET",
      LOGGERS_PATH,
      this.scopePath(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
    return result.data as LoggerCollection;
  }

  /** `HEAD /loggers/{loggerId}` — returns the entity tag of a logger. */
  async getLoggerEntityTag(params: LoggerParams, options: RequestOptions = {}): Promise<ApiResponse<undefined>> {
    const result = await this.send("HEAD", LOGGER_PATH, this.loggerPath(params), {}, undefined, options);
    return { status: result.status, etag: result.etag, data: undefined };
  }

  /** `GET /loggers/{loggerId}` — returns a single logger entity. */
  async getLogger(params: LoggerParams, options: RequestOptions = {}): Promise<LoggerContract> {
    const result = await this.send("GET", LOGGER_PATH, this.loggerPath(params), {}, undefined, options);
    return result.data as LoggerContract;
  }

  /** `PUT /loggers/{loggerId}` — creates or replaces a logger. */
  async createOrUpdateLogger(
    params: LoggerParams,
    body: LoggerContract,
    options: RequestOptions = {}
  ): Promise<ApiResponse<LoggerContract>> {
    const result = await this.send("PUT", LOGGER_PATH, this.loggerPath(params), {}, body, options);
    return { status: result.status, etag: result.etag, data: result.data as LoggerContract };
  }

  /** `PATCH /loggers/{loggerId}` — updates an existing logger. */
  async updateLogger(
    params: LoggerParams,
    body: LoggerUpdateContract,
    options: RequestOptions = {}
  ): Promise<ApiResponse<LoggerContract>> {
    const result = await this.send("PATCH", LOGGER_PATH, this.loggerPath(params), {}, body, options);
    return { status: result.status, etag: result.etag, data: result.data as LoggerContract };
  }

  /** `DELETE /loggers/{loggerId}` — deletes a logger. */
  async deleteLogger(params: LoggerParams, options: RequestOptions = {}): Promise<number> {
    const result = await this.send("DELETE", LOGGER_PATH, this.loggerPath(params), {}, undefined, options);
    return result.status;
  }

  private scopePath(params: ScopeParams): Record<string, string> {
    const subscriptionId = params.subscriptionId || this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private loggerPath(params: LoggerParams): Record<string, string> {
    return { ...this.scopePath(params), loggerId: params.loggerId };
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<ApiResponse<unknown>> {
    const path = fillPath(template, pathParams);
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), data: parsed };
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
