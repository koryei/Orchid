/**
 * Zero-dependency TypeScript SDK for the Azure API Management Logger API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-18`).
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

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** ARM error body. */
export interface ErrorResponseBody {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorResponseBody[];
}

/** ARM error envelope. */
export interface ErrorResponse {
  error?: ErrorResponseBody;
}

/** Logger credential properties. */
export interface LoggerContractProperties {
  loggerType?: string;
  description?: string;
  credentials?: Record<string, string>;
  isBuffered?: boolean;
  resourceId?: string;
}

/** A logger entity. */
export interface LoggerContract extends ArmResource {
  properties?: LoggerContractProperties;
}

/** A page of logger entities. */
export interface LoggerCollection {
  value?: LoggerContract[];
  nextLink?: string;
  count?: number;
}

/** Payload for updating an existing logger. */
export interface LoggerUpdateContract {
  properties?: {
    loggerType?: string;
    description?: string;
    credentials?: Record<string, string>;
    isBuffered?: boolean;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2022-09-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Default resource group name. */
  resourceGroupName?: string;
  /** Default API Management service name. */
  serviceName?: string;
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

/** Options accepted by {@link OrchidClient.listLoggersByService}. */
export interface ListLoggersParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  filter?: string;
  top?: number;
  skip?: number;
}

/** Options accepted by {@link OrchidClient.getLoggerEntityTag}. */
export interface LoggerEntityTagParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  loggerId: string;
}

/** Options accepted by {@link OrchidClient.getLogger}. */
export interface GetLoggerParams extends LoggerEntityTagParams {
  ifMatch?: string;
}

/** Options accepted by {@link OrchidClient.createOrUpdateLogger}. */
export interface CreateOrUpdateLoggerParams extends LoggerEntityTagParams {
  body: LoggerContract;
  ifMatch?: string;
}

/** Options accepted by {@link OrchidClient.updateLogger}. */
export interface UpdateLoggerParams extends LoggerEntityTagParams {
  body: LoggerUpdateContract;
  ifMatch: string;
}

/** Options accepted by {@link OrchidClient.deleteLogger}. */
export interface DeleteLoggerParams extends LoggerEntityTagParams {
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Raw response pair returned by the internal transport. */
interface TransportResult {
  readonly data: unknown;
  readonly etag: string | null;
}

/**
 * Typed client for the Azure API Management Logger API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, resourceGroupName: "rg", serviceName: "apim" });
 * const loggers = await client.listLoggersByService({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  readonly serviceName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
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

  private required(value: string | undefined, label: string): string {
    if (!value) {
      throw new Error(`Missing required path parameter: ${label}`);
    }
    return value;
  }

  private servicePath(params: {
    subscriptionId?: string;
    resourceGroupName?: string;
    serviceName?: string;
  }): string {
    const sub = this.required(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const rg = this.required(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    const service = this.required(params.serviceName ?? this.serviceName, "serviceName");
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      rg
    )}/providers/Microsoft.ApiManagement/service/${encodeSegment(service)}/loggers`;
  }

  private loggerPath(params: LoggerEntityTagParams): string {
    return `${this.servicePath(params)}/${encodeSegment(params.loggerId)}`;
  }

  /** `GET .../loggers` — list the loggers of a service instance. */
  async listLoggersByService(
    params: ListLoggersParams = {},
    options: RequestOptions = {}
  ): Promise<LoggerCollection> {
    const result = await this.send(
      "GET",
      this.servicePath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      options
    );
    return result.data as LoggerCollection;
  }

  /** `HEAD .../loggers/{loggerId}` — get the entity tag of a logger. */
  async getLoggerEntityTag(params: LoggerEntityTagParams, options: RequestOptions = {}): Promise<string | null> {
    const result = await this.send("HEAD", this.loggerPath(params), {}, undefined, options);
    return result.etag;
  }

  /** `GET .../loggers/{loggerId}` — get a logger by id. */
  async getLogger(params: GetLoggerParams, options: RequestOptions = {}): Promise<LoggerContract> {
    const result = await this.send(
      "GET",
      this.loggerPath(params),
      {},
      undefined,
      options,
      params.ifMatch ? { "If-Match": params.ifMatch } : {}
    );
    return result.data as LoggerContract;
  }

  /** `PUT .../loggers/{loggerId}` — create or update a logger. */
  async createOrUpdateLogger(
    params: CreateOrUpdateLoggerParams,
    options: RequestOptions = {}
  ): Promise<LoggerContract> {
    const result = await this.send(
      "PUT",
      this.loggerPath(params),
      {},
      params.body,
      options,
      params.ifMatch ? { "If-Match": params.ifMatch } : {}
    );
    return result.data as LoggerContract;
  }

  /** `PATCH .../loggers/{loggerId}` — update an existing logger. */
  async updateLogger(params: UpdateLoggerParams, options: RequestOptions = {}): Promise<LoggerContract> {
    const result = await this.send("PATCH", this.loggerPath(params), {}, params.body, options, {
      "If-Match": params.ifMatch,
    });
    return result.data as LoggerContract;
  }

  /** `DELETE .../loggers/{loggerId}` — delete a logger. */
  async deleteLogger(params: DeleteLoggerParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", this.loggerPath(params), {}, undefined, options, { "If-Match": params.ifMatch });
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<TransportResult> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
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

        if (response.ok) {
          return { data: parseBody(text, true), etag: response.headers.get("ETag") };
        }

        const parsed = parseBody(text, false);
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
