/**
 * Zero-dependency TypeScript SDK for the Azure Admin Storage Management
 * shares API (`apisguru-apis-azure.com-azsadmin-shares-2015-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SHARES_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/shares";
const SHARE_PATH = `${SHARES_PATH}/{shareName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SHARES_PATH, operationId: "Shares_List" },
  { method: "GET", path: SHARE_PATH, operationId: "Shares_Get" },
  { method: "GET", path: `${SHARE_PATH}/metricdefinitions`, operationId: "Shares_ListMetricDefinitions" },
  { method: "GET", path: `${SHARE_PATH}/metrics`, operationId: "Shares_ListMetrics" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Aggregate type of a metric definition. */
export type AggregateType = "None" | "Average" | "Total" | "Minimum" | "Maximum" | "Last";

/** Unit of a metric. */
export type MetricUnit = "Count" | "Bytes" | "Seconds" | "CountPerSecond" | "BytesPerSecond";

/** Health status of a storage share. */
export type HealthStatus = "Unknown" | "Healthy" | "Warning" | "Critical";

/** Localizable string. */
export interface LocalizableString {
  readonly value?: string;
  readonly localizedValue?: string;
}

/** Base resource shape shared by shares. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Storage share properties. */
export interface ShareProperties {
  readonly freeCapacity?: number;
  readonly healthStatus?: HealthStatus;
  readonly shareName?: string;
  readonly totalCapacity?: number;
  readonly uncPath?: string;
  readonly usedCapacity?: number;
}

/** Storage share. */
export interface Share extends ResourceBase {
  readonly properties?: ShareProperties;
}

/** List of storage shares. */
export type ShareList = readonly Share[];

/** Metric availability entry. */
export interface MetricAvailability {
  readonly retention?: string;
  readonly timeGrain?: string;
}

/** Metric definition. */
export interface MetricDefinition {
  readonly metricAvailabilities?: readonly MetricAvailability[];
  readonly name?: LocalizableString;
  readonly primaryAggregationType?: AggregateType;
  readonly unit?: MetricUnit;
}

/** Pageable list of metric definitions. */
export interface MetricDefinitionList {
  readonly nextLink?: string;
  readonly value?: readonly MetricDefinition[];
}

/** One metric value sample. */
export interface MetricValue {
  readonly average?: number;
  readonly count?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly properties?: string;
  readonly timeStamp?: string;
  readonly total?: number;
}

/** Metric information. */
export interface Metric {
  readonly endTime?: string;
  readonly metricUnit?: MetricUnit;
  readonly metricValues?: readonly MetricValue[];
  readonly name?: LocalizableString;
  readonly startTime?: string;
  readonly timeGrain?: string;
}

/** Pageable list of metrics. */
export interface MetricList {
  readonly nextLink?: string;
  readonly value?: readonly Metric[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  signal?: AbortSignal;
}

/** Path parameters shared by every share-scoped operation. */
export interface ShareScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  farmId: string;
  shareName: string;
  apiVersion?: string;
}

/** Parameters accepted by `Shares_List`. */
export interface SharesListParams {
  subscriptionId: string;
  resourceGroupName: string;
  farmId: string;
  apiVersion?: string;
}

/** Parameters accepted by `Shares_Get`. */
export type SharesGetParams = ShareScopeParams;

/** Parameters accepted by `Shares_ListMetricDefinitions`. */
export type SharesListMetricDefinitionsParams = ShareScopeParams;

/** Parameters accepted by `Shares_ListMetrics`. */
export type SharesListMetricsParams = ShareScopeParams;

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
const DEFAULT_API_VERSION = "2015-12-01-preview";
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

/**
 * Typed client for the Azure Admin Storage Management shares API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const shares = await client.sharesList({
 *   subscriptionId: "9ad61516-995c-4873-a21f-7e44904f0ed2",
 *   resourceGroupName: "System.local",
 *   farmId: "3cf03497-c44a-4e51-a56f-3987d88c70af",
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

  /** Collection path of the farm shares. */
  private sharesPath(params: SharesListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Storage.Admin/farms" +
      `/${encodeSegment(params.farmId, "farmId")}/shares`
    );
  }

  /** Item path of a single share. */
  private sharePath(params: ShareScopeParams): string {
    return `${this.sharesPath(params)}/${encodeSegment(params.shareName, "shareName")}`;
  }

  /** `GET .../shares` - returns a list of storage shares. */
  async sharesList(params: SharesListParams, options: RequestOptions = {}): Promise<ShareList> {
    const path = this.sharesPath(params);
    return this.request<ShareList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../shares/{shareName}` - returns a storage share. */
  async sharesGet(params: SharesGetParams, options: RequestOptions = {}): Promise<Share> {
    const path = this.sharePath(params);
    return this.request<Share>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../shares/{shareName}/metricdefinitions` - metric definitions of a share. */
  async sharesListMetricDefinitions(
    params: SharesListMetricDefinitionsParams,
    options: RequestOptions = {}
  ): Promise<MetricDefinitionList> {
    const path = `${this.sharePath(params)}/metricdefinitions`;
    return this.request<MetricDefinitionList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../shares/{shareName}/metrics` - metrics of a share. */
  async sharesListMetrics(
    params: SharesListMetricsParams,
    options: RequestOptions = {}
  ): Promise<MetricList> {
    const path = `${this.sharePath(params)}/metrics`;
    return this.request<MetricList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        const init: RequestInit = { method, headers, signal: controller.signal };

        const response = await this.fetchFn(url, init);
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
