/**
 * Zero-dependency TypeScript SDK for the Azure API Management Logger API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-13`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the logger collection operations. */
export const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";

/** Path of the single logger operations. */
export const LOGGER_PATH = `${LOGGERS_PATH}/{loggerId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LOGGERS_PATH, operationId: "Logger_ListByService" },
  { method: "HEAD", path: LOGGER_PATH, operationId: "Logger_GetEntityTag" },
  { method: "GET", path: LOGGER_PATH, operationId: "Logger_Get" },
  { method: "PUT", path: LOGGER_PATH, operationId: "Logger_CreateOrUpdate" },
  { method: "PATCH", path: LOGGER_PATH, operationId: "Logger_Update" },
  { method: "DELETE", path: LOGGER_PATH, operationId: "Logger_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Credentials of a logger (Event Hub connection string or application insights key). */
export interface LoggerCredentials {
  readonly [name: string]: string;
}

/** Properties of a {@link LoggerContract}. */
export interface LoggerContractProperties {
  readonly loggerType?: string;
  readonly description?: string;
  readonly credentials?: LoggerCredentials;
  readonly isBuffered?: boolean;
  readonly resourceId?: string;
}

/** Logger entity as returned by the service. */
export interface LoggerContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: LoggerContractProperties;
}

/** Paged logger collection. */
export interface LoggerCollection {
  readonly value?: readonly LoggerContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Mutable subset accepted by the update operation. */
export interface LoggerUpdateProperties {
  readonly loggerType?: string;
  readonly description?: string;
  readonly credentials?: LoggerCredentials;
  readonly isBuffered?: boolean;
}

/** Body accepted by `PATCH` on a logger. */
export interface LoggerUpdateContract {
  readonly properties?: LoggerUpdateProperties;
}

/** Path parameters shared by every logger operation. */
export interface LoggerPathParams {
  /** Falls back to the client default subscription id when omitted. */
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly loggerId: string;
}

/** Parameters accepted by {@link OrchidClient.listLoggersByService}. */
export interface ListLoggersParams {
  /** Falls back to the client default subscription id when omitted. */
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2021-04-01-preview`. */
  apiVersion?: string;
  /** Default subscription id applied when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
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

/** Options for operations that require an `If-Match` precondition. */
export interface ConditionalOptions extends RequestOptions {
  readonly ifMatch?: string;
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

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";
/** Default API version of this preview API. */
export const DEFAULT_API_VERSION = "2021-04-01-preview";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_VALUE_PATTERN = /^[^/\\?#%\u0000-\u001f]+$/;

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return value;
}

function sanitizePathValue(name: string, value: string): string {
  if (typeof value !== "string" || !PATH_VALUE_PATTERN.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter ${name}`);
    }
    return sanitizePathValue(name, value);
  });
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
 * Typed client for the Azure API Management Logger API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const loggers = await client.listLoggersByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Subscription id used when a call does not pass one explicitly. */
  get defaultSubscriptionId(): string | undefined {
    return this.subscriptionId;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  private resolveSubscription(subscriptionId: string | undefined): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("Missing subscriptionId");
    }
    return value;
  }

  private loggerPath(params: LoggerPathParams): string {
    return expandPath(LOGGER_PATH, {
      subscriptionId: this.resolveSubscription(params.subscriptionId),
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      loggerId: params.loggerId,
    });
  }

  /** `GET /loggers` — lists a collection of loggers in the service instance. */
  async listLoggersByService(
    params: ListLoggersParams,
    options: RequestOptions = {}
  ): Promise<LoggerCollection> {
    const path = expandPath(LOGGERS_PATH, {
      subscriptionId: this.resolveSubscription(params.subscriptionId),
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<LoggerCollection>("GET", path, {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      options,
    });
  }

  /** `HEAD /loggers/{loggerId}` — returns the entity tag of a logger. */
  async getLoggerEntityTag(params: LoggerPathParams, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.send("HEAD", this.loggerPath(params), { options });
    return response.headers.get("ETag");
  }

  /** `GET /loggers/{loggerId}` — returns a single logger. */
  async getLogger(params: LoggerPathParams, options: RequestOptions = {}): Promise<LoggerContract> {
    return this.request<LoggerContract>("GET", this.loggerPath(params), { options });
  }

  /** `PUT /loggers/{loggerId}` — creates or replaces a logger. */
  async createOrUpdateLogger(
    params: LoggerPathParams,
    body: LoggerContract,
    options: ConditionalOptions = {}
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>("PUT", this.loggerPath(params), {
      body,
      options,
      conditional: options.ifMatch,
    });
  }

  /** `PATCH /loggers/{loggerId}` — updates an existing logger. */
  async updateLogger(
    params: LoggerPathParams,
    body: LoggerUpdateContract,
    options: ConditionalOptions = {}
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>("PATCH", this.loggerPath(params), {
      body,
      options,
      conditional: options.ifMatch,
      requireConditional: true,
    });
  }

  /** `DELETE /loggers/{loggerId}` — deletes a logger. */
  async deleteLogger(params: LoggerPathParams, options: ConditionalOptions = {}): Promise<void> {
    await this.send("DELETE", this.loggerPath(params), {
      options,
      conditional: options.ifMatch,
      requireConditional: true,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    init: {
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
      conditional?: string;
      requireConditional?: boolean;
    }
  ): Promise<T> {
    const response = await this.send(method, path, init);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    init: {
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
      conditional?: string;
      requireConditional?: boolean;
    }
  ): Promise<Response> {
    const url = this.buildUrl(path, { ...init.query, "api-version": this.apiVersion });
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(key, value));
    }
    headers.set("Accept", "application/json");
    if (this.token) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", this.token)}`);
    }
    if (init.conditional !== undefined) {
      headers.set("If-Match", sanitizeHeaderValue("If-Match", init.conditional));
    } else if (init.requireConditional) {
      throw new Error("Missing If-Match header for a conditional request");
    }
    let payload: string | undefined;
    if (init.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(init.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, false)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        init.options.signal?.removeEventListener("abort", forwardAbort);
      }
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
