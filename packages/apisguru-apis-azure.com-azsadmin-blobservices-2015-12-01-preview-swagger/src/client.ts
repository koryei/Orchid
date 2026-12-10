/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Storage Management
 * BLOB services resource provider
 * (`apisguru-apis-azure.com-azsadmin-blobservices-2015-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BLOB_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}" +
  "/providers/Microsoft.Storage.Admin/farms/{farmId}/blobservices/{serviceType}";

/** Path of one BLOB service of a Storage Admin farm. */
export const BLOB_SERVICE_PATH = BLOB_SERVICES_PATH;

/** Path of the metric definitions collection of one BLOB service. */
export const BLOB_SERVICE_METRIC_DEFINITIONS_PATH = `${BLOB_SERVICES_PATH}/metricdefinitions`;

/** Path of the metrics collection of one BLOB service. */
export const BLOB_SERVICE_METRICS_PATH = `${BLOB_SERVICES_PATH}/metrics`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BLOB_SERVICE_PATH, operationId: "BlobServices_Get" },
  {
    method: "GET",
    path: BLOB_SERVICE_METRIC_DEFINITIONS_PATH,
    operationId: "BlobServices_ListMetricDefinitions",
  },
  { method: "GET", path: BLOB_SERVICE_METRICS_PATH, operationId: "BlobServices_ListMetrics" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The service type segment of a BLOB service path. */
export type ServiceType = "default";

/** Aggregate type of a metric definition. */
export type AggregateType = "None" | "Average" | "Total" | "Minimum" | "Maximum" | "Last";

/** Unit of a metric. */
export type MetricUnit = "Count" | "Bytes" | "Seconds" | "CountPerSecond" | "BytesPerSecond";

/** Health status of a storage service. */
export type HealthStatus = "Unknown" | "Healthy" | "Warning" | "Critical";

/** Base resource object. */
export interface ResourceBase {
  /** Resource ID. */
  readonly id?: string;
  /** Resource location. */
  readonly location?: string;
  /** Resource Name. */
  readonly name?: string;
  /** Resource tags. */
  readonly tags?: Readonly<Record<string, string>>;
  /** Resource type. */
  readonly type?: string;
}

/** Settings shared by the storage services. */
export interface StorageServiceSettings {
  /** Front end callback threads count. */
  readonly frontEndCallbackThreadsCount?: number;
  /** Interval (in second) of CPU monitor for front end CPU based keep-alive throttling. */
  readonly frontEndCpuBasedKeepAliveThrottlingCpuMonitorIntervalInSeconds?: number;
  /** Switch of front end CPU based keep-alive throttling. */
  readonly frontEndCpuBasedKeepAliveThrottlingEnabled?: boolean;
  /** Threshold (% percentage) of front end CPU based keep-alive throttling. */
  readonly frontEndCpuBasedKeepAliveThrottlingPercentCpuThreshold?: number;
  /** Threshold (% percentage) of requests to throttle in front end CPU based keep-alive throttling. */
  readonly frontEndCpuBasedKeepAliveThrottlingPercentRequestsToThrottle?: number;
  /** Maximum interval (in millisecond) between memory samples of front end. */
  readonly frontEndMaxMillisecondsBetweenMemorySamples?: number;
  /** Front end memory throttle threshold settings. */
  readonly frontEndMemoryThrottleThresholdSettings?: string;
  /** Switch of front end memory throttling. */
  readonly frontEndMemoryThrottlingEnabled?: boolean;
  /** Front end minimum number of threads in thread pool. */
  readonly frontEndMinThreadPoolThreads?: number;
  /** Threshold of front end thread pool based keep-alive IO completion. */
  readonly frontEndThreadPoolBasedKeepAliveIOCompletionThreshold?: number;
  /** Monitor interval (in seconds) of front end thread pool based keep-alive monitor. */
  readonly frontEndThreadPoolBasedKeepAliveMonitorIntervalInSeconds?: number;
  /** Percentage (%) of front end thread pool based keep-alive. */
  readonly frontEndThreadPoolBasedKeepAlivePercentage?: number;
  /** Threshold of front end thread pool based keep-alive worker thread. */
  readonly frontEndThreadPoolBasedKeepAliveWorkerThreadThreshold?: number;
  /** Switch of whether front end uses SLA time in availability. */
  readonly frontEndUseSlaTimeInAvailability?: boolean;
  /** The HTTP port of the storage service front end. */
  readonly frontEndHttpListenPort?: number;
  /** The HTTPs port of the storage service front end. */
  readonly frontEndHttpsListenPort?: number;
}

/** Settings of the BLOB service. */
export interface BlobServiceSettings extends StorageServiceSettings {
  /** The interval, in seconds, of container garbage collection. */
  readonly blobSvcContainerGcInterval?: number;
  /** The interval, in seconds, of shallow garbage collection. */
  readonly blobSvcShallowGcInterval?: number;
  /** The minimal container occupancy percent for stream mapping. */
  readonly blobSvcStreamMapMinContainerOccupancyPercent?: number;
}

/** Blob service properties. */
export interface BlobServiceProperties {
  /** Current health status. */
  readonly healthStatus?: HealthStatus;
  /** Storage service version. */
  readonly version?: string;
  /** Blob service settings. */
  readonly settings?: BlobServiceSettings;
}

/** The BLOB service. */
export interface BlobService extends ResourceBase {
  /** Properties of the BLOB service. */
  readonly properties?: BlobServiceProperties;
}

/** Localizable string. */
export interface LocalizableString {
  /** Localized value of the string. */
  readonly localizedValue?: string;
  /** Value of the string. */
  readonly value?: string;
}

/** Metric availability. */
export interface MetricAvailability {
  /** Retention of metric. */
  readonly retention?: string;
  /** Time grain. */
  readonly timeGrain?: string;
}

/** Metric definition. */
export interface MetricDefinition {
  /** Metric availabilities. */
  readonly metricAvailabilities?: readonly MetricAvailability[];
  /** Localizable string. */
  readonly name?: LocalizableString;
  /** Aggregate type. */
  readonly primaryAggregationType?: AggregateType;
  /** Metric unit. */
  readonly unit?: MetricUnit;
}

/** Pageable list of metric definitions. */
export interface MetricDefinitionList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of metric definitions. */
  readonly value?: readonly MetricDefinition[];
}

/** One sampled value of a metric. */
export interface MetricValue {
  /** Average value of metric. */
  readonly average?: number;
  /** Count of metric values. */
  readonly count?: number;
  /** Maximum value of metric. */
  readonly maximum?: number;
  /** Minimum value of metric. */
  readonly minimum?: number;
  /** Metric value properties. */
  readonly properties?: string;
  /** Timestamp of metric value. */
  readonly timeStamp?: string;
  /** Total value of metric. */
  readonly total?: number;
}

/** Metric information. */
export interface Metric {
  /** Metric end time. */
  readonly endTime?: string;
  /** Metric unit. */
  readonly metricUnit?: MetricUnit;
  /** List of metric values. */
  readonly metricValues?: readonly MetricValue[];
  /** Localizable string. */
  readonly name?: LocalizableString;
  /** Metric start time. */
  readonly startTime?: string;
  /** Metric time grain. */
  readonly timeGrain?: string;
}

/** Pageable list of metrics. */
export interface MetricList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of metrics. */
  readonly value?: readonly Metric[];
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

/** Parameters identifying one BLOB service of a Storage Admin farm. */
export interface BlobServiceParams {
  /** Subscription Id. */
  readonly subscriptionId: string;
  /** Resource group name. */
  readonly resourceGroupName: string;
  /** Farm Id. */
  readonly farmId: string;
  /** The service type. */
  readonly serviceType?: ServiceType;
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
const DEFAULT_API_VERSION = "2015-12-01-preview";
const DEFAULT_SERVICE_TYPE: ServiceType = "default";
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
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Stack Admin Storage Management BLOB services API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const service = await client.blobServicesGet({
 *   subscriptionId: "subid",
 *   resourceGroupName: "System.local",
 *   farmId: "farmid",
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

  private servicePathParams(params: BlobServiceParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      farmId: params.farmId,
      serviceType: params.serviceType ?? DEFAULT_SERVICE_TYPE,
    };
  }

  /**
   * `GET .../blobservices/{serviceType}` (BlobServices_Get) — returns the BLOB
   * service.
   */
  async blobServicesGet(
    params: BlobServiceParams,
    options: RequestOptions = {}
  ): Promise<BlobService> {
    const response = await this.request<BlobService>("GET", BLOB_SERVICE_PATH, {
      pathParams: this.servicePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `GET .../blobservices/{serviceType}/metricdefinitions`
   * (BlobServices_ListMetricDefinitions) — returns the metric definitions of the
   * BLOB service.
   */
  async blobServicesListMetricDefinitions(
    params: BlobServiceParams,
    options: RequestOptions = {}
  ): Promise<MetricDefinitionList> {
    const response = await this.request<MetricDefinitionList>(
      "GET",
      BLOB_SERVICE_METRIC_DEFINITIONS_PATH,
      {
        pathParams: this.servicePathParams(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        options,
      }
    );
    return response.data;
  }

  /**
   * `GET .../blobservices/{serviceType}/metrics` (BlobServices_ListMetrics) —
   * returns the metrics of the BLOB service.
   */
  async blobServicesListMetrics(
    params: BlobServiceParams,
    options: RequestOptions = {}
  ): Promise<MetricList> {
    const response = await this.request<MetricList>("GET", BLOB_SERVICE_METRICS_PATH, {
      pathParams: this.servicePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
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
    const preparedHeaders = this.prepareHeaders(spec.headers);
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
