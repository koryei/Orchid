/**
 * Zero-dependency TypeScript SDK for the Azure API Management Quota API
 * (`apisguru-apis-azure.com-apimanagement-apimquotas-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const QUOTA_BY_COUNTER_KEY_PATH = `${SERVICE_PATH}/quotas/{quotaCounterKey}`;
const QUOTA_BY_PERIOD_KEY_PATH = `${QUOTA_BY_COUNTER_KEY_PATH}/periods/{quotaPeriodKey}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: QUOTA_BY_COUNTER_KEY_PATH,
    operationId: "QuotaByCounterKeys_ListByService",
  },
  {
    method: "PATCH",
    path: QUOTA_BY_COUNTER_KEY_PATH,
    operationId: "QuotaByCounterKeys_Update",
  },
  {
    method: "GET",
    path: QUOTA_BY_PERIOD_KEY_PATH,
    operationId: "QuotaByPeriodKeys_Get",
  },
  {
    method: "PATCH",
    path: QUOTA_BY_PERIOD_KEY_PATH,
    operationId: "QuotaByPeriodKeys_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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
  /** The date of the end of Counter Period (ISO 8601 date-time). */
  readonly periodEndTime: string;
  /** Identifier of the Period for which the counter was collected. Must not be empty. */
  readonly periodKey: string;
  /** The date of the start of Counter Period (ISO 8601 date-time). */
  readonly periodStartTime: string;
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

/** Quota counter value details wrapper. */
export interface QuotaCounterValueContract {
  readonly value?: QuotaCounterValueContractProperties;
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

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Shared path parameters of every quota operation. */
export interface QuotaScopeParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /**
   * Quota counter key identifier, e.g. `ba`. This is the result of the
   * expression defined in the `counter-key` attribute of the quota-by-key
   * policy.
   */
  quotaCounterKey: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by the counter-key level operations. */
export type QuotaByCounterKeyParams = QuotaScopeParams;

/** Parameters accepted by the period level read operation. */
export interface QuotaByPeriodKeyParams extends QuotaScopeParams {
  /** Quota period key identifier, e.g. `0_P3Y6M4DT12H30M5S`. */
  quotaPeriodKey: string;
}

/** Body accepted when updating every period of a counter key. */
export interface UpdateQuotaCounterKeyBody {
  /** The value of the quota counter to be applied to all quota counter periods. */
  readonly value?: QuotaCounterValueContractProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
}

interface Payload {
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  return JSON.parse(text);
}

/**
 * Typed client for the Azure API Management Quota API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const counters = await client.quotaByCounterKeysListByService({
 *   resourceGroupName: "rg1",
 *   serviceName: "apimService1",
 *   quotaCounterKey: "ba",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /**
   * `GET .../quotas/{quotaCounterKey}` (`QuotaByCounterKeys_ListByService`) —
   * lists the current quota counter periods associated with the counter-key
   * configured in the policy of the service instance.
   */
  async quotaByCounterKeysListByService(
    params: QuotaByCounterKeyParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    const path = this.resolvePath(QUOTA_BY_COUNTER_KEY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      quotaCounterKey: params.quotaCounterKey,
    });
    const raw = await this.send(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return this.decode<QuotaCounterCollection>(raw, "GET", path);
  }

  /**
   * `PATCH .../quotas/{quotaCounterKey}` (`QuotaByCounterKeys_Update`) —
   * updates all quota counter values of the existing counter key; intended for
   * resetting the counter values. Returns `204 No Content` on success.
   */
  async quotaByCounterKeysUpdate(
    params: QuotaByCounterKeyParams,
    body: UpdateQuotaCounterKeyBody,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.resolvePath(QUOTA_BY_COUNTER_KEY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      quotaCounterKey: params.quotaCounterKey,
    });
    const raw = await this.send(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body },
      options
    );
    this.decodeVoid(raw, "PATCH", path);
  }

  /**
   * `GET .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}`
   * (`QuotaByPeriodKeys_Get`) — gets the value of the quota counter associated
   * with the counter-key for a specific period.
   */
  async quotaByPeriodKeysGet(
    params: QuotaByPeriodKeyParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    const path = this.resolvePath(QUOTA_BY_PERIOD_KEY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      quotaCounterKey: params.quotaCounterKey,
      quotaPeriodKey: params.quotaPeriodKey,
    });
    const raw = await this.send(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return this.decode<QuotaCounterContract>(raw, "GET", path);
  }

  /**
   * `PATCH .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}`
   * (`QuotaByPeriodKeys_Update`) — updates an existing quota counter value for
   * the specified period. Returns `204 No Content` on success.
   */
  async quotaByPeriodKeysUpdate(
    params: QuotaByPeriodKeyParams,
    body: UpdateQuotaCounterKeyBody,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.resolvePath(QUOTA_BY_PERIOD_KEY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      quotaCounterKey: params.quotaCounterKey,
      quotaPeriodKey: params.quotaPeriodKey,
    });
    const raw = await this.send(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body },
      options
    );
    this.decodeVoid(raw, "PATCH", path);
  }

  private decode<T>(raw: RawResponse, method: string, path: string): T {
    if (!raw.ok) {
      throw new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, this.errorBody(raw.text));
    }
    try {
      return parseJson(raw.text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", raw.status, raw.text);
    }
  }

  private decodeVoid(raw: RawResponse, method: string, path: string): void {
    if (!raw.ok) {
      throw new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, this.errorBody(raw.text));
    }
    if (raw.text.length === 0) {
      return;
    }
    try {
      JSON.parse(raw.text);
    } catch {
      throw new ApiError("Malformed JSON response", raw.status, raw.text);
    }
  }

  private errorBody(text: string): unknown {
    try {
      return parseJson(text);
    } catch {
      return text;
    }
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: Payload | undefined,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(payload?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload?.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const raw: RawResponse = {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
        };

        if (response.ok) {
          return raw;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          this.errorBody(text)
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
