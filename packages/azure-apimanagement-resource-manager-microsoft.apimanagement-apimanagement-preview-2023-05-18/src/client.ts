/**
 * Zero-dependency TypeScript SDK for the Azure API Management logger service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-18`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const LOGGERS_PATH = `${SERVICE_BASE}/loggers`;

const LOGGER_PATH = `${SERVICE_BASE}/loggers/{loggerId}`;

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

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Logger type discriminator. */
export type LoggerType = "azureEventHub" | "applicationInsights" | "azureMonitor";

/** Logger entity as returned by the service. */
export interface LoggerContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: LoggerContractProperties;
}

/** Logger entity properties. */
export interface LoggerContractProperties {
  readonly loggerType?: LoggerType;
  readonly description?: string;
  readonly credentials?: Record<string, string>;
  readonly isBuffered?: boolean;
  readonly resourceId?: string;
}

/** Paged logger collection. */
export interface LoggerCollection {
  readonly value?: readonly LoggerContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Logger update payload. */
export interface LoggerUpdateContract {
  readonly properties?: LoggerUpdateParameters;
}

/** Logger update parameters. */
export interface LoggerUpdateParameters {
  readonly loggerType?: LoggerType;
  readonly description?: string;
  readonly credentials?: Record<string, string>;
  readonly isBuffered?: boolean;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters addressing one logger entity. */
export interface LoggerParams extends ServiceParams {
  loggerId: string;
}

/** Parameters for the paged logger listing. */
export interface LoggerListParams extends ServiceParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Parameters for logger create/update with an optional optimistic-concurrency header. */
export interface LoggerWriteParams extends LoggerParams {
  ifMatch?: string;
}

/** Parameters for logger update/delete where `If-Match` is mandatory. */
export interface LoggerMutationParams extends LoggerParams {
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

interface RequestInit0 {
  method: string;
  pathTemplate: string;
  pathParams: Record<string, PathValue>;
  query: Record<string, QueryValue>;
  headers: Record<string, string>;
  body?: unknown;
  options: RequestOptions;
}

/**
 * Typed client for the Azure API Management logger service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const loggers = await client.loggersListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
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
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../service/{serviceName}/loggers` — lists a collection of loggers. */
  async loggersListByService(
    params: LoggerListParams,
    options: RequestOptions = {}
  ): Promise<LoggerCollection> {
    const pathParams = this.servicePath(params);
    return this.request<LoggerCollection>({
      method: "GET",
      pathTemplate: LOGGERS_PATH,
      pathParams,
      query: { $filter: params.$filter, $top: params.$top, $skip: params.$skip },
      headers: {},
      options,
    });
  }

  /** `HEAD .../loggers/{loggerId}` — gets the entity state (Etag) version. */
  async loggersGetEntityTag(params: LoggerParams, options: RequestOptions = {}): Promise<Response> {
    return this.requestResponse({
      method: "HEAD",
      pathTemplate: LOGGER_PATH,
      pathParams: this.loggerPath(params),
      query: {},
      headers: {},
      options,
    });
  }

  /** `GET .../loggers/{loggerId}` — gets the details of a logger. */
  async loggersGet(params: LoggerParams, options: RequestOptions = {}): Promise<LoggerContract> {
    return this.request<LoggerContract>({
      method: "GET",
      pathTemplate: LOGGER_PATH,
      pathParams: this.loggerPath(params),
      query: {},
      headers: {},
      options,
    });
  }

  /** `PUT .../loggers/{loggerId}` — creates or updates a logger. */
  async loggersCreateOrUpdate(
    params: LoggerWriteParams,
    body: LoggerContract,
    options: RequestOptions = {}
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>({
      method: "PUT",
      pathTemplate: LOGGER_PATH,
      pathParams: this.loggerPath(params),
      query: {},
      headers: params.ifMatch ? { "If-Match": params.ifMatch } : {},
      body,
      options,
    });
  }

  /** `PATCH .../loggers/{loggerId}` — updates an existing logger. */
  async loggersUpdate(
    params: LoggerMutationParams,
    body: LoggerUpdateContract,
    options: RequestOptions = {}
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>({
      method: "PATCH",
      pathTemplate: LOGGER_PATH,
      pathParams: this.loggerPath(params),
      query: {},
      headers: { "If-Match": params.ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../loggers/{loggerId}` — deletes the specified logger. */
  async loggersDelete(params: LoggerMutationParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>({
      method: "DELETE",
      pathTemplate: LOGGER_PATH,
      pathParams: this.loggerPath(params),
      query: {},
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  private servicePath(params: ServiceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private loggerPath(params: LoggerParams): Record<string, PathValue> {
    return { ...this.servicePath(params), loggerId: params.loggerId };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async requestResponse(init: RequestInit0): Promise<Response> {
    const url = this.buildUrl(init.pathTemplate, init.pathParams, {
      ...init.query,
      "api-version": init.options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const payload: RequestInit = { method: init.method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          payload.body = JSON.stringify(init.body);
        }
        const response = await this.fetchFn(url, payload);
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${init.method} ${init.pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
        );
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
        init.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${init.method} ${init.pathTemplate}`);
  }

  private async request<T>(init: RequestInit0): Promise<T> {
    const response = await this.requestResponse(init);
    const text = await response.text();
    return parseBody(text, true, response.status) as T;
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
