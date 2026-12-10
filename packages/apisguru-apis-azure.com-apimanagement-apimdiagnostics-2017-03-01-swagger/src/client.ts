/**
 * Zero-dependency TypeScript SDK for the Azure API Management Diagnostics
 * REST API (2017-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface DiagnosticContractProperties {
  enabled: boolean;
}

export interface DiagnosticContract extends Resource {
  properties?: DiagnosticContractProperties;
}

export interface DiagnosticCollection {
  nextLink?: string;
  value?: DiagnosticContract[];
}

export interface LoggerContractProperties {
  loggerType: "azureEventHub" | "applicationInsights" | string;
  description?: string;
  credentials: Record<string, string>;
  isBuffered?: boolean;
}

export interface LoggerContract extends Resource {
  properties?: LoggerContractProperties;
}

export interface LoggerCollection {
  count?: number;
  nextLink?: string;
  value?: LoggerContract[];
}

export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

export interface ErrorBodyContract {
  code?: string;
  message?: string;
  details?: ErrorFieldContract[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface DiagnosticScope extends SubscriptionScope {
  diagnosticId: string;
}

export interface DiagnosticLoggerScope extends DiagnosticScope {
  loggerid: string;
}

export interface PagingParams {
  filter?: string;
  top?: number;
  skip?: number;
}

export interface ListDiagnosticsParams extends SubscriptionScope, PagingParams {}

export interface ListDiagnosticLoggersParams extends DiagnosticScope, PagingParams {}

export interface CreateOrUpdateDiagnosticParams extends DiagnosticScope {
  body: DiagnosticContract;
  ifMatch?: string;
}

export interface UpdateDiagnosticParams extends DiagnosticScope {
  body: DiagnosticContract;
  ifMatch: string;
}

export interface DeleteDiagnosticParams extends DiagnosticScope {
  ifMatch: string;
}

export interface AttachLoggerParams extends DiagnosticLoggerScope {}

export interface DetachLoggerParams extends DiagnosticLoggerScope {}

export interface EntityTagResult {
  etag: string | null;
}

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

const DIAGNOSTICS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_BASE = `${DIAGNOSTICS_BASE}/{diagnosticId}`;
const LOGGERS_BASE = `${DIAGNOSTIC_BASE}/loggers`;
const LOGGER_BASE = `${LOGGERS_BASE}/{loggerid}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: DIAGNOSTICS_BASE, operationId: "Diagnostic_ListByService" },
  { method: "DELETE", path: DIAGNOSTIC_BASE, operationId: "Diagnostic_Delete" },
  { method: "GET", path: DIAGNOSTIC_BASE, operationId: "Diagnostic_Get" },
  { method: "HEAD", path: DIAGNOSTIC_BASE, operationId: "Diagnostic_Head" },
  { method: "PATCH", path: DIAGNOSTIC_BASE, operationId: "Diagnostic_Update" },
  { method: "PUT", path: DIAGNOSTIC_BASE, operationId: "Diagnostic_CreateOrUpdate" },
  { method: "GET", path: LOGGERS_BASE, operationId: "DiagnosticLogger_ListByService" },
  { method: "DELETE", path: LOGGER_BASE, operationId: "DiagnosticLogger_Delete" },
  { method: "HEAD", path: LOGGER_BASE, operationId: "DiagnosticLogger_CheckEntityExists" },
  { method: "PUT", path: LOGGER_BASE, operationId: "DiagnosticLogger_CreateOrUpdate" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";

const DIAGNOSTIC_ID_PATTERN = /^[^*#&+:<>?]+$/;
const LOGGER_ID_PATTERN = /^[^*#&+:<>?]+$/;
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function requireServiceName(value: string): string {
  const serviceName = requireValue("serviceName", value);
  if (serviceName.length > 50 || !SERVICE_NAME_PATTERN.test(serviceName)) {
    throw new Error(`serviceName does not match the required pattern: ${serviceName}`);
  }
  return serviceName;
}

function requireDiagnosticId(value: string): string {
  const diagnosticId = requireValue("diagnosticId", value);
  if (diagnosticId.length > 256 || !DIAGNOSTIC_ID_PATTERN.test(diagnosticId)) {
    throw new Error(`diagnosticId does not match the required pattern: ${diagnosticId}`);
  }
  return diagnosticId;
}

function requireLoggerId(value: string): string {
  const loggerid = requireValue("loggerid", value);
  if (loggerid.length > 256 || !LOGGER_ID_PATTERN.test(loggerid)) {
    throw new Error(`loggerid does not match the required pattern: ${loggerid}`);
  }
  return loggerid;
}

function requireHeaderSafe(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${name} header value`);
  }
  return value;
}

function scopeParams(scope: SubscriptionScope): Record<string, string> {
  return {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    serviceName: requireServiceName(scope.serviceName),
  };
}

function diagnosticParams(scope: DiagnosticScope): Record<string, string> {
  return { ...scopeParams(scope), diagnosticId: requireDiagnosticId(scope.diagnosticId) };
}

function loggerParams(scope: DiagnosticLoggerScope): Record<string, string> {
  return { ...diagnosticParams(scope), loggerid: requireLoggerId(scope.loggerid) };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RawResult<T> {
  data: T;
  etag: string | null;
  status: number;
}

type QueryParams = Record<string, string | number | undefined>;

export class ApiManagementDiagnosticsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: QueryParams): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async send<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<RawResult<T>> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, requireHeaderSafe(key, value));
      }
      for (const [key, value] of Object.entries(extraHeaders ?? {})) {
        headers.set(key, requireHeaderSafe(key, value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const etag = response.headers.get("ETag");
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return { data: parsed as T, etag, status: response.status };
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const result = await this.send<T>(method, path, query, body, extraHeaders);
    return result.data;
  }

  /** Lists all diagnostics of the API Management service instance. */
  async listByService(params: ListDiagnosticsParams): Promise<DiagnosticCollection | undefined> {
    return this.request<DiagnosticCollection | undefined>(
      "GET",
      buildPath(DIAGNOSTICS_BASE, scopeParams(params)),
      { $filter: params.filter, $top: params.top, $skip: params.skip }
    );
  }

  /** Deletes the specified Diagnostic. */
  async delete(params: DeleteDiagnosticParams): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(DIAGNOSTIC_BASE, diagnosticParams(params)), {}, undefined, {
      "If-Match": requireValue("If-Match", params.ifMatch),
    });
  }

  /** Gets the details of the Diagnostic specified by its identifier. */
  async get(params: DiagnosticScope): Promise<DiagnosticContract | undefined> {
    return this.request<DiagnosticContract | undefined>(
      "GET",
      buildPath(DIAGNOSTIC_BASE, diagnosticParams(params)),
      {}
    );
  }

  /** Gets the entity state (Etag) version of the Diagnostic specified by its identifier. */
  async head(params: DiagnosticScope): Promise<EntityTagResult> {
    const result = await this.send<undefined>("HEAD", buildPath(DIAGNOSTIC_BASE, diagnosticParams(params)), {});
    return { etag: result.etag };
  }

  /** Updates the details of the Diagnostic specified by its identifier. */
  async update(params: UpdateDiagnosticParams): Promise<void> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.request<undefined>("PATCH", buildPath(DIAGNOSTIC_BASE, diagnosticParams(params)), {}, params.body, {
      "If-Match": requireValue("If-Match", params.ifMatch),
    });
  }

  /** Creates a new Diagnostic or updates an existing one. */
  async createOrUpdate(params: CreateOrUpdateDiagnosticParams): Promise<DiagnosticContract | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extraHeaders["If-Match"] = requireValue("If-Match", params.ifMatch);
    }
    return this.request<DiagnosticContract | undefined>(
      "PUT",
      buildPath(DIAGNOSTIC_BASE, diagnosticParams(params)),
      {},
      params.body,
      extraHeaders
    );
  }

  /** Lists all loggers associated with the specified Diagnostic. */
  async listLoggers(params: ListDiagnosticLoggersParams): Promise<LoggerCollection | undefined> {
    return this.request<LoggerCollection | undefined>(
      "GET",
      buildPath(LOGGERS_BASE, diagnosticParams(params)),
      { $filter: params.filter, $top: params.top, $skip: params.skip }
    );
  }

  /** Deletes the specified Logger from Diagnostic. */
  async detachLogger(params: DetachLoggerParams): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(LOGGER_BASE, loggerParams(params)), {});
  }

  /** Checks that logger entity specified by identifier is associated with the diagnostics entity. */
  async checkLoggerEntityExists(params: DiagnosticLoggerScope): Promise<boolean> {
    await this.request<undefined>("HEAD", buildPath(LOGGER_BASE, loggerParams(params)), {});
    return true;
  }

  /** Attaches a logger to a diagnostic. */
  async attachLogger(params: AttachLoggerParams): Promise<LoggerContract | undefined> {
    return this.request<LoggerContract | undefined>("PUT", buildPath(LOGGER_BASE, loggerParams(params)), {});
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementDiagnosticsClient {
  return new ApiManagementDiagnosticsClient(options);
}
