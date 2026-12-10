/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-10`,
 * API version `2020-06-01-preview`).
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Logger sink kind supported by API Management. */
export type LoggerType = "azureEventHub" | "applicationInsights";

/** Properties of a logger entity. */
export interface LoggerContractProperties {
  loggerType: LoggerType;
  description?: string;
  credentials: Record<string, string>;
  isBuffered?: boolean;
  resourceId?: string;
}

/** Logger entity as returned by the service. */
export interface LoggerContract {
  id?: string;
  type?: string;
  name?: string;
  properties?: LoggerContractProperties;
}

/** Mutable logger fields accepted by `PATCH`. */
export interface LoggerUpdateProperties {
  loggerType?: LoggerType;
  description?: string;
  credentials?: Record<string, string>;
  isBuffered?: boolean;
}

/** Update payload accepted by `PATCH`. */
export interface LoggerUpdateContract {
  properties?: LoggerUpdateProperties;
}

/** Paged collection of logger entities. */
export interface LoggerCollection {
  value?: LoggerContract[];
  nextLink?: string;
  count?: number;
}

/** Standard ARM error payload. */
export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: { code?: string; message?: string }[];
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query parameter (default `2020-06-01-preview`). */
  apiVersion?: string;
  /** Default subscription id used by every operation. */
  subscriptionId?: string;
  /** Default resource group used by every operation. */
  resourceGroupName?: string;
  /** Default API Management service name used by every operation. */
  serviceName?: string;
  /** Default logger id used by logger-scoped operations. */
  loggerId?: string;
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

/** Path parameters shared by every logger operation. */
export interface LoggerScopeParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
}

/** Path parameters for operations addressing a single logger. */
export interface LoggerParams extends LoggerScopeParams {
  loggerId?: string;
}

/** Query parameters accepted by the list operation. */
export interface ListLoggersParams extends LoggerScopeParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Parameters accepted by {@link OrchidClient.createOrUpdateLogger}. */
export interface CreateOrUpdateLoggerParams extends LoggerParams {
  body: LoggerContract;
  ifMatch?: string;
}

/** Parameters accepted by {@link OrchidClient.updateLogger}. */
export interface UpdateLoggerParams extends LoggerParams {
  body: LoggerUpdateContract;
  ifMatch: string;
}

/** Parameters accepted by {@link OrchidClient.deleteLogger}. */
export interface DeleteLoggerParams extends LoggerParams {
  ifMatch: string;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n]/.test(raw) || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure API Management REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
 * const loggers = await client.listLoggers();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly defaults: LoggerParams;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.defaults = {
      subscriptionId: options.subscriptionId,
      resourceGroupName: options.resourceGroupName,
      serviceName: options.serviceName,
      loggerId: options.loggerId,
    };
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /.../service/{serviceName}/loggers` — lists a collection of loggers. */
  async listLoggers(params: ListLoggersParams = {}, options: RequestOptions = {}): Promise<LoggerCollection> {
    return this.request<LoggerCollection>(
      "GET",
      LOGGERS_PATH,
      this.scopePath(params),
      { $filter: params.$filter, $top: params.$top, $skip: params.$skip },
      undefined,
      undefined,
      options
    );
  }

  /** `HEAD /.../loggers/{loggerId}` — returns the entity state (ETag) of a logger. */
  async getLoggerEntityTag(params: LoggerParams = {}, options: RequestOptions = {}): Promise<string | undefined> {
    const response = await this.send("HEAD", LOGGER_PATH, this.loggerPath(params), {}, {});
    return response.headers.get("ETag") ?? undefined;
  }

  /** `GET /.../loggers/{loggerId}` — gets a logger by identifier. */
  async getLogger(params: LoggerParams = {}, options: RequestOptions = {}): Promise<LoggerContract> {
    return this.request<LoggerContract>(
      "GET",
      LOGGER_PATH,
      this.loggerPath(params),
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /.../loggers/{loggerId}` — creates or updates a logger. */
  async createOrUpdateLogger(params: CreateOrUpdateLoggerParams, options: RequestOptions = {}): Promise<LoggerContract> {
    return this.request<LoggerContract>(
      "PUT",
      LOGGER_PATH,
      this.loggerPath(params),
      {},
      params.body,
      params.ifMatch ? { "If-Match": params.ifMatch } : undefined,
      options
    );
  }

  /** `PATCH /.../loggers/{loggerId}` — updates an existing logger. */
  async updateLogger(params: UpdateLoggerParams, options: RequestOptions = {}): Promise<LoggerContract> {
    return this.request<LoggerContract>(
      "PATCH",
      LOGGER_PATH,
      this.loggerPath(params),
      {},
      params.body,
      { "If-Match": params.ifMatch },
      options
    );
  }

  /** `DELETE /.../loggers/{loggerId}` — deletes a logger. */
  async deleteLogger(params: DeleteLoggerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      LOGGER_PATH,
      this.loggerPath(params),
      {},
      undefined,
      { "If-Match": params.ifMatch },
      options
    );
  }

  private scopePath(params: LoggerScopeParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId ?? this.requireDefault("subscriptionId"),
      resourceGroupName: params.resourceGroupName ?? this.requireDefault("resourceGroupName"),
      serviceName: params.serviceName ?? this.requireDefault("serviceName"),
    };
  }

  private loggerPath(params: LoggerParams): Record<string, PathValue> {
    return { ...this.scopePath(params), loggerId: params.loggerId ?? this.requireDefault("loggerId") };
  }

  private requireDefault(key: keyof LoggerParams): string {
    const value = this.defaults[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return value;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    headers: Record<string, string> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, { body, headers, signal: options.signal });
    const text = await response.text();
    const parsed = parseBody(text, response.ok, response.status);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
    }
    return parsed as T;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    extras: { body?: unknown; headers?: Record<string, string>; signal?: AbortSignal }
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      extras.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extras.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (extras.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(extras.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        return response;
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        extras.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerId}`;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
