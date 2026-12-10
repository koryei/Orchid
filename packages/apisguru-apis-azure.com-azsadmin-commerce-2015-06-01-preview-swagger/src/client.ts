/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Commerce Management
 * API (`apisguru-apis-azure.com-azsadmin-commerce-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the provider operations collection. */
export const OPERATIONS_PATH = "/providers/Microsoft.Commerce.Admin/operations";

/** Path of the subscriber usage aggregate collection. */
export const SUBSCRIBER_USAGE_AGGREGATES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Commerce.Admin/subscriberUsageAggregates";

/** Path of the encryption update action. */
export const UPDATE_ENCRYPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Commerce.Admin/updateEncryption";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: SUBSCRIBER_USAGE_AGGREGATES_PATH, operationId: "SubscriberUsageAggregates_List" },
  { method: "POST", path: UPDATE_ENCRYPTION_PATH, operationId: "UpdateEncryption" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Localized display information for an operation. */
export interface Display {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Describes a supported REST operation. */
export interface Operation {
  readonly display?: Display;
  readonly name?: string;
}

/** List of operations. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Base resource object. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties for aggregate usage. */
export interface UsageAggregateModel {
  readonly instanceData?: string;
  readonly meterId?: string;
  readonly quantity?: string;
  readonly subscriptionId?: string;
  readonly usageEndTime?: string;
  readonly usageStartTime?: string;
}

/** Aggregate usage values for a resource. */
export interface UsageAggregate extends Resource {
  readonly properties?: UsageAggregateModel;
}

/** Pageable list of usage aggregates. */
export interface UsageAggregatePage {
  readonly nextLink?: string;
  readonly value?: readonly UsageAggregate[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
}

/** Parameters of `Operations_List`. */
export interface OperationsListParams {
  /** REST Api Version. */
  readonly apiVersion?: string;
}

/** Parameters of `SubscriberUsageAggregates_List`. */
export interface SubscriberUsageAggregatesListParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** The reported start time (inclusive), ISO-8601 date-time. */
  readonly reportedStartTime: string;
  /** The reported end time (exclusive), ISO-8601 date-time. */
  readonly reportedEndTime: string;
  /** The aggregation granularity. */
  readonly aggregationGranularity?: string;
  /** The tenant subscription identifier. */
  readonly subscriberId?: string;
  /** The continuation token. */
  readonly continuationToken?: string;
  /** REST Api Version. */
  readonly apiVersion?: string;
}

/** Parameters of `UpdateEncryption`. */
export interface UpdateEncryptionParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** REST Api Version. */
  readonly apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2015-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Stack Admin Commerce Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.subscriberUsageAggregatesList({
 *   subscriptionId: "subid",
 *   reportedStartTime: "2017-08-01T00:00:00.00Z",
 *   reportedEndTime: "2017-08-02T00:00:00.00Z",
 * });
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

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /** `GET /providers/Microsoft.Commerce.Admin/operations` (Operations_List). */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationList> {
    const response = await this.request<OperationList>("GET", OPERATIONS_PATH, {
      pathParams: {},
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `GET .../subscriberUsageAggregates` (SubscriberUsageAggregates_List) — gets a
   * collection of SubscriberUsageAggregates, which are UsageAggregates from users.
   */
  async subscriberUsageAggregatesList(
    params: SubscriberUsageAggregatesListParams,
    options: RequestOptions = {}
  ): Promise<UsageAggregatePage> {
    const response = await this.request<UsageAggregatePage>("GET", SUBSCRIBER_USAGE_AGGREGATES_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: {
        "api-version": params.apiVersion ?? this.apiVersion,
        reportedStartTime: params.reportedStartTime,
        reportedEndTime: params.reportedEndTime,
        aggregationGranularity: params.aggregationGranularity,
        subscriberId: params.subscriberId,
        continuationToken: params.continuationToken,
      },
      options,
    });
    return response.data;
  }

  /** `POST .../updateEncryption` (UpdateEncryption) — updates the encryption. */
  async updateEncryption(
    params: UpdateEncryptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>("POST", UPDATE_ENCRYPTION_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  private prepareHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders();
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
