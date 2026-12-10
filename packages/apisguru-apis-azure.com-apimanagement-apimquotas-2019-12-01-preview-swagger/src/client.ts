/**
 * Zero-dependency TypeScript SDK for the Azure API Management Quota resource
 * provider
 * (`apisguru-apis-azure.com-apimanagement-apimquotas-2019-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const QUOTA_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTA_PATH}/periods/{quotaPeriodKey}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: QUOTA_PATH, operationId: "QuotaByCounterKeys_ListByService" },
  { method: "PATCH", path: QUOTA_PATH, operationId: "QuotaByCounterKeys_Update" },
  { method: "GET", path: QUOTA_PERIOD_PATH, operationId: "QuotaByPeriodKeys_Get" },
  { method: "PATCH", path: QUOTA_PERIOD_PATH, operationId: "QuotaByPeriodKeys_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Quota counter value details. */
export interface QuotaCounterValueContractProperties {
  /** Number of times Counter was called. */
  readonly callsCount?: number;
  /** Data Transferred in KiloBytes. */
  readonly kbTransferred?: number;
}

/** Quota counter details. */
export interface QuotaCounterContract {
  /** The Key value of the Counter. Must not be empty. */
  readonly counterKey: string;
  /** The date of the end of Counter Period (ISO 8601). */
  readonly periodEndTime: string;
  /** Identifier of the Period for which the counter was collected. Must not be empty. */
  readonly periodKey: string;
  /** The date of the start of Counter Period (ISO 8601). */
  readonly periodStartTime: string;
  /** Quota counter value details. */
  readonly value?: QuotaCounterValueContractProperties;
}

/** Paged Quota Counter list representation. */
export interface QuotaCounterCollection {
  /** Total record count number across all pages. */
  readonly count?: number;
  /** Next page link if any. */
  readonly nextLink?: string;
  /** Quota counter values. */
  readonly value?: readonly QuotaCounterContract[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Path parameters shared by every quota operation. */
export interface ServiceScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Quota counter key identifier (result of the counter-key policy expression). */
  quotaCounterKey: string;
}

/** Path parameters for operations addressing a single quota period. */
export interface QuotaPeriodScopeParams extends ServiceScopeParams {
  /** Quota period key identifier. */
  quotaPeriodKey: string;
}

/** Parameters for the two quota-by-counter-key write operations. */
export interface UpdateQuotaParams extends ServiceScopeParams {
  /** The value of the quota counter to be applied to all quota counter periods. */
  body: QuotaCounterValueContractProperties;
}

/** Parameters for the quota-by-period-key write operation. */
export interface UpdateQuotaPeriodParams extends QuotaPeriodScopeParams {
  /** The value of the Quota counter to be applied on the specified period. */
  body: QuotaCounterValueContractProperties;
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

/** Result of an operation whose only meaningful payload is a status code. */
export interface EmptyResult {
  /** HTTP status code of the response. */
  status: number;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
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

interface RequestShape {
  readonly pathParams: Record<string, PathValue>;
  readonly query: Record<string, QueryValue>;
  readonly headers: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure API Management Quota provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const quotas = await client.quotaByCounterKeysListByService({ ...scope, quotaCounterKey: "ba" });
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

  /** `GET .../quotas/{quotaCounterKey}` — lists the quota counter periods. */
  async quotaByCounterKeysListByService(
    params: ServiceScopeParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.request<QuotaCounterCollection>("GET", QUOTA_PATH, {
      pathParams: this.quotaScope(params),
      query: {},
      headers: {},
      options,
    });
  }

  /** `PATCH .../quotas/{quotaCounterKey}` — resets every quota counter period. */
  async quotaByCounterKeysUpdate(
    params: UpdateQuotaParams,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.requestEmpty("PATCH", QUOTA_PATH, {
      pathParams: this.quotaScope(params),
      query: {},
      headers: {},
      body: params.body,
      options,
    });
  }

  /** `GET .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}` — gets one period. */
  async quotaByPeriodKeysGet(
    params: QuotaPeriodScopeParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.request<QuotaCounterContract>("GET", QUOTA_PERIOD_PATH, {
      pathParams: this.periodScope(params),
      query: {},
      headers: {},
      options,
    });
  }

  /** `PATCH .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}` — updates one period. */
  async quotaByPeriodKeysUpdate(
    params: UpdateQuotaPeriodParams,
    options: RequestOptions = {}
  ): Promise<EmptyResult> {
    return this.requestEmpty("PATCH", QUOTA_PERIOD_PATH, {
      pathParams: this.periodScope(params),
      query: {},
      headers: {},
      body: params.body,
      options,
    });
  }

  private quotaScope(params: ServiceScopeParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      quotaCounterKey: params.quotaCounterKey,
    };
  }

  private periodScope(params: QuotaPeriodScopeParams): Record<string, PathValue> {
    return { ...this.quotaScope(params), quotaPeriodKey: params.quotaPeriodKey };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async buildHeaders(extra: Record<string, string | undefined>): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== "") {
        headers.set(key, sanitizeHeaderValue(value));
      }
    }
    const token = await this.resolveToken();
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    return headers;
  }

  private async request<T>(method: string, pathTemplate: string, init: RequestShape): Promise<T> {
    const response = await this.send(method, pathTemplate, init);
    const text = await response.text();
    return parseBody(text, true, response.status) as T;
  }

  private async requestEmpty(
    method: string,
    pathTemplate: string,
    init: RequestShape
  ): Promise<EmptyResult> {
    const response = await this.send(method, pathTemplate, init);
    return { status: response.status };
  }

  private async send(method: string, pathTemplate: string, init: RequestShape): Promise<Response> {
    const url = this.buildUrl(pathTemplate, init.pathParams, {
      ...init.query,
      "api-version": init.options.apiVersion ?? this.apiVersion,
    });
    const headers = await this.buildHeaders(init.headers);
    const bodyText = init.body === undefined ? undefined : JSON.stringify(init.body);
    if (bodyText !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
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
