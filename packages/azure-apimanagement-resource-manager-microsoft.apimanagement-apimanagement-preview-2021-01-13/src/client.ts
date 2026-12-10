/**
 * Zero-dependency TypeScript SDK for the Azure API Management logger service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-13`).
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
const LOGGERS = `${SERVICE_BASE}/loggers`;
const LOGGER = `${LOGGERS}/{loggerId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LOGGERS, operationId: "Logger_ListByService" },
  { method: "HEAD", path: LOGGER, operationId: "Logger_GetEntityTag" },
  { method: "GET", path: LOGGER, operationId: "Logger_Get" },
  { method: "PUT", path: LOGGER, operationId: "Logger_CreateOrUpdate" },
  { method: "PATCH", path: LOGGER, operationId: "Logger_Update" },
  { method: "DELETE", path: LOGGER, operationId: "Logger_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Logger type discriminator. */
export type LoggerType = "azureEventHub" | "applicationInsights" | "azureMonitor";

/** Logger entity contract. */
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
  readonly credentials?: Readonly<Record<string, string>>;
  readonly isBuffered?: boolean;
  readonly resourceId?: string;
}

/** Paged collection of logger entities. */
export interface LoggerCollection {
  readonly value?: readonly LoggerContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Logger update contract. */
export interface LoggerUpdateContract {
  readonly properties?: LoggerUpdateParameters;
}

/** Mutable logger properties. */
export interface LoggerUpdateParameters {
  readonly loggerType?: LoggerType;
  readonly description?: string;
  readonly credentials?: Readonly<Record<string, string>>;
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
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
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

/** Parameters identifying one logger. */
export interface LoggerParams extends ServiceParams {
  loggerId: string;
}

/** Parameters for the logger listing operation. */
export interface LoggerListParams extends ServiceParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Response envelope carrying status, headers and parsed body. */
export interface ApiResponse<T> {
  readonly status: number;
  readonly etag?: string;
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
const DEFAULT_API_VERSION = "2021-01-01-preview";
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

/**
 * Typed client for the Azure API Management logger entity.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const loggers = await client.loggerListByService({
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
  async loggerListByService(
    params: LoggerListParams,
    options: RequestOptions = {}
  ): Promise<LoggerCollection> {
    const result = await this.execute<LoggerCollection>(
      "GET",
      LOGGERS,
      this.servicePath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      undefined,
      options
    );
    return result.data;
  }

  /** `HEAD .../loggers/{loggerId}` — gets the entity state (Etag) version of a logger. */
  async loggerGetEntityTag(params: LoggerParams, options: RequestOptions = {}): Promise<string | undefined> {
    const result = await this.execute<undefined>(
      "HEAD",
      LOGGER,
      this.loggerPath(params),
      {},
      undefined,
      undefined,
      options
    );
    return result.etag;
  }

  /** `GET .../loggers/{loggerId}` — gets the details of a logger. */
  async loggerGet(params: LoggerParams, options: RequestOptions = {}): Promise<LoggerContract> {
    const result = await this.execute<LoggerContract>(
      "GET",
      LOGGER,
      this.loggerPath(params),
      {},
      undefined,
      undefined,
      options
    );
    return result.data;
  }

  /** `PUT .../loggers/{loggerId}` — creates or updates a logger. */
  async loggerCreateOrUpdate(
    params: LoggerParams & { body: LoggerContract; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<LoggerContract> {
    const result = await this.execute<LoggerContract>(
      "PUT",
      LOGGER,
      this.loggerPath(params),
      {},
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      options
    );
    return result.data;
  }

  /** `PATCH .../loggers/{loggerId}` — updates an existing logger. */
  async loggerUpdate(
    params: LoggerParams & { body: LoggerUpdateContract; ifMatch: string },
    options: RequestOptions = {}
  ): Promise<LoggerContract> {
    const result = await this.execute<LoggerContract>(
      "PATCH",
      LOGGER,
      this.loggerPath(params),
      {},
      params.body,
      { "If-Match": params.ifMatch },
      options
    );
    return result.data;
  }

  /** `DELETE .../loggers/{loggerId}` — deletes the specified logger. */
  async loggerDelete(
    params: LoggerParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<ApiResponse<undefined>> {
    return this.execute<undefined>(
      "DELETE",
      LOGGER,
      this.loggerPath(params),
      {},
      undefined,
      { "If-Match": params.ifMatch },
      options
    );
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

  private async execute<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string> | undefined,
    options: RequestOptions
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const etag = response.headers.get("ETag") ?? undefined;

        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
