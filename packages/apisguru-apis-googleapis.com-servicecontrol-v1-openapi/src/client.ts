/**
 * Zero-dependency TypeScript SDK for the Google Service Control API v1
 * (`apisguru-apis-googleapis.com-servicecontrol-v1-openapi`).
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
  { method: "POST", path: "/v1/services/{serviceName}:allocateQuota", operationId: "servicecontrol.services.allocateQuota" },
  { method: "POST", path: "/v1/services/{serviceName}:check", operationId: "servicecontrol.services.check" },
  { method: "POST", path: "/v1/services/{serviceName}:report", operationId: "servicecontrol.services.report" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object carried inside a request or response payload. */
export type JsonObject = Record<string, unknown>;

/** Google `Status` error model shared by several response messages. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A single metric value. */
export interface MetricValue {
  readonly boolValue?: boolean;
  readonly distributionValue?: JsonObject;
  readonly doubleValue?: number;
  readonly endTime?: string;
  readonly int64Value?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly moneyValue?: JsonObject;
  readonly startTime?: string;
  readonly stringValue?: string;
}

/** A set of metric values sharing one metric name. */
export interface MetricValueSet {
  readonly metricName?: string;
  readonly metricValues?: readonly MetricValue[];
}

/** Describes a quota operation. */
export interface QuotaOperation {
  readonly consumerId?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly methodName?: string;
  readonly operationId?: string;
  readonly quotaMetrics?: readonly MetricValueSet[];
  readonly quotaMode?: string;
}

/** Request body for `POST /v1/services/{serviceName}:allocateQuota`. */
export interface AllocateQuotaRequest {
  readonly allocateOperation?: QuotaOperation;
  readonly serviceConfigId?: string;
}

/** Quota error entry returned by the allocate endpoint. */
export interface QuotaError {
  readonly code?: string;
  readonly description?: string;
  readonly status?: Status;
  readonly subject?: string;
}

/** Response body for `POST /v1/services/{serviceName}:allocateQuota`. */
export interface AllocateQuotaResponse {
  readonly allocateErrors?: readonly QuotaError[];
  readonly allocateInfo?: JsonObject;
  readonly operationId?: string;
  readonly quotaMetrics?: readonly MetricValueSet[];
  readonly serviceConfigId?: string;
}

/** Represents information regarding an operation. */
export interface Operation {
  readonly consumerId?: string;
  readonly endTime?: string;
  readonly importance?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly logEntries?: readonly JsonObject[];
  readonly metricValueSets?: readonly MetricValueSet[];
  readonly operationId?: string;
  readonly operationName?: string;
  readonly quotaProperties?: JsonObject;
  readonly resources?: readonly JsonObject[];
  readonly startTime?: string;
  readonly traceSpans?: readonly JsonObject[];
  readonly userLabels?: Readonly<Record<string, string>>;
}

/** Request body for `POST /v1/services/{serviceName}:check`. */
export interface CheckRequest {
  readonly operation?: Operation;
  readonly requestProjectSettings?: boolean;
  readonly serviceConfigId?: string;
  readonly skipActivationCheck?: boolean;
}

/** Error entry returned by the check endpoint. */
export interface CheckError {
  readonly code?: string;
  readonly detail?: string;
  readonly status?: Status;
  readonly subject?: string;
}

/** Response body for `POST /v1/services/{serviceName}:check`. */
export interface CheckResponse {
  readonly checkErrors?: readonly CheckError[];
  readonly checkInfo?: JsonObject;
  readonly operationId?: string;
  readonly quotaInfo?: JsonObject;
  readonly serviceConfigId?: string;
  readonly serviceRolloutId?: string;
}

/** Request body for `POST /v1/services/{serviceName}:report`. */
export interface ReportRequest {
  readonly operations?: readonly Operation[];
  readonly serviceConfigId?: string;
}

/** Processing error of one reported operation. */
export interface ReportError {
  readonly operationId?: string;
  readonly status?: Status;
}

/** Response body for `POST /v1/services/{serviceName}:report`. */
export interface ReportResponse {
  readonly reportErrors?: readonly ReportError[];
  readonly serviceConfigId?: string;
  readonly serviceRolloutId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as a bearer header. */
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

const DEFAULT_BASE_URL = "https://servicecontrol.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  }).replace(/%3A/g, ":");
}

/**
 * Typed client for the Google Service Control API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const result = await client.check("pubsub.googleapis.com", { operation });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `POST /v1/services/{serviceName}:allocateQuota` — allocate quota for a consumer. */
  async allocateQuota(
    serviceName: string,
    body: AllocateQuotaRequest = {},
    options: RequestOptions = {}
  ): Promise<AllocateQuotaResponse> {
    return this.request<AllocateQuotaResponse>("POST", "/v1/services/{serviceName}:allocateQuota", serviceName, body, options);
  }

  /** `POST /v1/services/{serviceName}:check` — decide whether an operation may proceed. */
  async check(
    serviceName: string,
    body: CheckRequest = {},
    options: RequestOptions = {}
  ): Promise<CheckResponse> {
    return this.request<CheckResponse>("POST", "/v1/services/{serviceName}:check", serviceName, body, options);
  }

  /** `POST /v1/services/{serviceName}:report` — report operation results. */
  async report(
    serviceName: string,
    body: ReportRequest = {},
    options: RequestOptions = {}
  ): Promise<ReportResponse> {
    return this.request<ReportResponse>("POST", "/v1/services/{serviceName}:report", serviceName, body, options);
  }

  private async request<T>(
    method: string,
    template: string,
    serviceName: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, { serviceName });
    const url = this.buildUrl(path, { key: this.apiKey });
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
        headers.set("Content-Type", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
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
