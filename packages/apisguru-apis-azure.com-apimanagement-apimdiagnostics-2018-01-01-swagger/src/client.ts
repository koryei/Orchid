/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Diagnostic" API
 * (`apisguru-apis-azure.com-apimanagement-apimdiagnostics-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const DIAGNOSTICS_PATH = `${SERVICE_PATH}/diagnostics`;
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/{diagnosticId}`;
const LOGGERS_PATH = `${DIAGNOSTIC_PATH}/loggers`;
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: DIAGNOSTICS_PATH, operationId: "Diagnostic_ListByService" },
  { method: "DELETE", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Delete" },
  { method: "GET", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Get" },
  { method: "HEAD", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_GetEntityTag" },
  { method: "PATCH", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Update" },
  { method: "PUT", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_CreateOrUpdate" },
  { method: "GET", path: LOGGERS_PATH, operationId: "DiagnosticLogger_ListByService" },
  { method: "DELETE", path: LOGGER_PATH, operationId: "DiagnosticLogger_Delete" },
  { method: "HEAD", path: LOGGER_PATH, operationId: "DiagnosticLogger_CheckEntityExists" },
  { method: "PUT", path: LOGGER_PATH, operationId: "DiagnosticLogger_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Logger destination type. */
export type LoggerType = "azureEventHub" | "applicationInsights";

/** Body logging settings. */
export interface BodyDiagnosticSettings {
  /** Number of request body bytes to log. */
  readonly bytes?: number;
}

/** HTTP message diagnostic settings. */
export interface HttpMessageDiagnostic {
  /** Body logging settings. */
  readonly body?: BodyDiagnosticSettings;
  /** Array of HTTP headers to log. */
  readonly headers?: readonly string[];
}

/** Diagnostic settings for incoming/outgoing HTTP messages to the gateway. */
export interface PipelineDiagnosticSettings {
  /** Diagnostic settings for requests. */
  readonly request?: HttpMessageDiagnostic;
  /** Diagnostic settings for responses. */
  readonly response?: HttpMessageDiagnostic;
}

/** Diagnostic entity properties. */
export interface DiagnosticContractProperties {
  /** Indicates whether a diagnostic should receive data or not. */
  readonly enabled: boolean;
}

/** Diagnostic details. */
export interface DiagnosticContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: DiagnosticContractProperties;
}

/** Paged diagnostic list representation. */
export interface DiagnosticCollection {
  readonly value?: readonly DiagnosticContract[];
  readonly nextLink?: string;
}

/** Logger entity properties. */
export interface LoggerContractProperties {
  /** Name and connection string (or instrumentation key) of the event sink. */
  readonly credentials: Readonly<Record<string, string>>;
  /** Logger description. */
  readonly description?: string;
  /** Whether records are buffered before publishing. */
  readonly isBuffered?: boolean;
  /** Logger type. */
  readonly loggerType: LoggerType;
}

/** Logger details. */
export interface LoggerContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: LoggerContractProperties;
}

/** Paged logger list representation. */
export interface LoggerCollection {
  /** Total record count number across all pages. */
  readonly count?: number;
  /** Next page link if any. */
  readonly nextLink?: string;
  readonly value?: readonly LoggerContract[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single diagnostic entity. */
export interface DiagnosticParams extends ServiceParams {
  readonly diagnosticId: string;
  /** `If-Match` entity tag (required for delete/update, optional for create). */
  readonly etag?: string;
}

/** Parameters identifying a logger attached to a diagnostic. */
export interface DiagnosticLoggerParams extends DiagnosticParams {
  readonly loggerid: string;
}

/** Parameters of the `Diagnostic_ListByService` operation. */
export interface ListByServiceParams extends ServiceParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `DiagnosticLogger_ListByService` operation. */
export interface ListLoggersParams extends DiagnosticParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Entity tag returned by a `HEAD` request. */
export interface EntityTag {
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2018-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const IDENTIFIER_PATTERN = /^(?:[\w]+|[\w][\w-]+[\w])$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length === 0 || value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
}

function identifierSegment(value: string, label: string): string {
  if (value.length === 0 || value.length > 80 || !IDENTIFIER_PATTERN.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return segment(value, label);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function requireEtag(params: DiagnosticParams): string {
  if (params.etag === undefined || params.etag.length === 0) {
    throw new Error("If-Match ETag is required for this operation");
  }
  return params.etag;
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
 * Typed client for the Azure API Management "Diagnostic" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** Build a URL for a known endpoint path, rejecting cross-origin results (SSRF). */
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

  /** Concrete path of the diagnostics collection. */
  diagnosticsPath(params: ServiceParams): string {
    return DIAGNOSTICS_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single diagnostic entity. */
  diagnosticPath(params: DiagnosticParams): string {
    return `${this.diagnosticsPath(params)}/${identifierSegment(params.diagnosticId, "diagnosticId")}`;
  }

  /** Concrete path of the loggers attached to a diagnostic. */
  loggersPath(params: DiagnosticParams): string {
    return `${this.diagnosticPath(params)}/loggers`;
  }

  /** Concrete path of a logger attached to a diagnostic. */
  loggerPath(params: DiagnosticLoggerParams): string {
    return `${this.loggersPath(params)}/${identifierSegment(params.loggerid, "loggerid")}`;
  }

  /** `GET .../diagnostics` — lists all diagnostics of the service instance. */
  async listByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticCollection> {
    return this.request<DiagnosticCollection>(
      "GET",
      this.diagnosticsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticId}` — gets a diagnostic by its identifier. */
  async get(params: DiagnosticParams, options: RequestOptions = {}): Promise<DiagnosticContract> {
    return this.request<DiagnosticContract>("GET", this.diagnosticPath(params), {}, options);
  }

  /** `HEAD .../diagnostics/{diagnosticId}` — gets the entity state (ETag) version. */
  async getEntityTag(params: DiagnosticParams, options: RequestOptions = {}): Promise<EntityTag> {
    const result = await this.request<EntityTag | undefined>(
      "HEAD",
      this.diagnosticPath(params),
      {},
      options
    );
    return result ?? { etag: null };
  }

  /** `DELETE .../diagnostics/{diagnosticId}` — deletes the specified diagnostic. */
  async delete(params: DiagnosticParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.diagnosticPath(params), {}, options, undefined, {
      "If-Match": requireEtag(params),
    });
  }

  /** `PATCH .../diagnostics/{diagnosticId}` — updates the specified diagnostic. */
  async update(
    params: DiagnosticParams,
    body: DiagnosticContract,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", this.diagnosticPath(params), {}, options, body, {
      "If-Match": requireEtag(params),
    });
  }

  /** `PUT .../diagnostics/{diagnosticId}` — creates or updates a diagnostic. */
  async createOrUpdate(
    params: DiagnosticParams,
    body: DiagnosticContract,
    options: RequestOptions = {}
  ): Promise<DiagnosticContract> {
    const headers: Record<string, string> = {};
    if (params.etag !== undefined) {
      headers["If-Match"] = params.etag;
    }
    return this.request<DiagnosticContract>(
      "PUT",
      this.diagnosticPath(params),
      {},
      options,
      body,
      headers
    );
  }

  /** `GET .../diagnostics/{diagnosticId}/loggers` — lists loggers of a diagnostic. */
  async listLoggers(
    params: ListLoggersParams,
    options: RequestOptions = {}
  ): Promise<LoggerCollection> {
    return this.request<LoggerCollection>(
      "GET",
      this.loggersPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `DELETE .../diagnostics/{diagnosticId}/loggers/{loggerid}` — detaches a logger. */
  async deleteLogger(params: DiagnosticLoggerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.loggerPath(params), {}, options);
  }

  /** `HEAD .../diagnostics/{diagnosticId}/loggers/{loggerid}` — checks the association. */
  async checkLoggerEntityExists(
    params: DiagnosticLoggerParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    const result = await this.request<EntityTag | undefined>(
      "HEAD",
      this.loggerPath(params),
      {},
      options
    );
    return result ?? { etag: null };
  }

  /** `PUT .../diagnostics/{diagnosticId}/loggers/{loggerid}` — attaches a logger. */
  async createOrUpdateLogger(
    params: DiagnosticLoggerParams,
    options: RequestOptions = {}
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>("PUT", this.loggerPath(params), {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);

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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
          if (method === "HEAD") {
            return { etag: response.headers.get("ETag") } as T;
          }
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
