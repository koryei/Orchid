/**
 * Zero-dependency TypeScript SDK for the Azure API Management Quota API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-37`,
 * API version `2022-04-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const QUOTA =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD = `${QUOTA}/periods/{quotaPeriodKey}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: QUOTA, operationId: "QuotaByCounterKeys_ListByService" },
  { method: "PATCH", path: QUOTA, operationId: "QuotaByCounterKeys_Update" },
  { method: "GET", path: QUOTA_PERIOD, operationId: "QuotaByPeriodKeys_Get" },
  { method: "PATCH", path: QUOTA_PERIOD, operationId: "QuotaByPeriodKeys_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Quota counter value details. */
export interface QuotaCounterValueContractProperties {
  readonly callsCount?: number;
  readonly kbTransferred?: number;
}

/** Quota counter details. */
export interface QuotaCounterContract {
  readonly counterKey: string;
  readonly periodEndTime: string;
  readonly periodKey: string;
  readonly periodStartTime: string;
  readonly value?: QuotaCounterValueContractProperties;
}

/** Paged Quota Counter list representation. */
export interface QuotaCounterCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly QuotaCounterContract[];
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
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2022-04-01-preview`). */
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

/** Parameters of the counter-key scoped operations. */
export interface QuotaCounterParams extends ServiceParams {
  /** Quota counter key identifier (result of the `counter-key` policy attribute). */
  readonly quotaCounterKey: string;
}

/** Parameters of the quota-period scoped operations. */
export interface QuotaPeriodParams extends QuotaCounterParams {
  /** Quota period key identifier. */
  readonly quotaPeriodKey: string;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  const encoded = segment(value, "serviceName");
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return encoded;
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

function servicePath(params: ServiceParams): string {
  return "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}"
    .replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
    .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
    .replace("{serviceName}", serviceSegment(params.serviceName));
}

/**
 * Typed client for the Azure API Management Quota API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const counters = await client.listQuotaByCounterKeys({ subscriptionId, resourceGroupName, serviceName, quotaCounterKey: "ba" });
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

  /** Concrete path of the counter-key scoped quota collection. */
  quotaByCounterKeyPath(params: QuotaCounterParams): string {
    return `${servicePath(params)}/quotas/${segment(params.quotaCounterKey, "quotaCounterKey")}`;
  }

  /** Concrete path of the quota period resource. */
  quotaByPeriodKeyPath(params: QuotaPeriodParams): string {
    return `${this.quotaByCounterKeyPath(params)}/periods/${segment(params.quotaPeriodKey, "quotaPeriodKey")}`;
  }

  /** `GET .../quotas/{quotaCounterKey}` — list the quota counter periods. */
  async listQuotaByCounterKeys(
    params: QuotaCounterParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.request<QuotaCounterCollection>("GET", this.quotaByCounterKeyPath(params), options);
  }

  /** `PATCH .../quotas/{quotaCounterKey}` — update every period of a counter key. */
  async updateQuotaByCounterKeys(
    params: QuotaCounterParams,
    body: QuotaCounterValueContractProperties,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.request<QuotaCounterCollection>(
      "PATCH",
      this.quotaByCounterKeyPath(params),
      options,
      body
    );
  }

  /** `GET .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}` — read one period. */
  async getQuotaByPeriodKey(
    params: QuotaPeriodParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.request<QuotaCounterContract>("GET", this.quotaByPeriodKeyPath(params), options);
  }

  /** `PATCH .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}` — update one period. */
  async updateQuotaByPeriodKey(
    params: QuotaPeriodParams,
    body: QuotaCounterValueContractProperties,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.request<QuotaCounterContract>(
      "PATCH",
      this.quotaByPeriodKeyPath(params),
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
