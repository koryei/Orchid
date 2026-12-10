/**
 * Zero-dependency TypeScript SDK for the Azure Admin Storage Management farms
 * API (`apisguru-apis-azure.com-azsadmin-farms-2015-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FARMS_PATH = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms";
const FARM_PATH = `${FARMS_PATH}/{farmId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: FARMS_PATH, operationId: "Farms_List" },
  { method: "GET", path: FARM_PATH, operationId: "Farms_Get" },
  { method: "PATCH", path: FARM_PATH, operationId: "Farms_Update" },
  { method: "PUT", path: FARM_PATH, operationId: "Farms_Create" },
  { method: "GET", path: `${FARM_PATH}/metricdefinitions`, operationId: "Farms_ListMetricDefinitions" },
  { method: "GET", path: `${FARM_PATH}/metrics`, operationId: "Farms_ListMetrics" },
  { method: "POST", path: `${FARM_PATH}/ondemandgc`, operationId: "Farms_StartGarbageCollection" },
  { method: "GET", path: `${FARM_PATH}/operationresults/{operationId}`, operationId: "Farms_GetGarbageCollectionState" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Aggregate type of a metric definition. */
export type AggregateType = "None" | "Average" | "Total" | "Minimum" | "Maximum" | "Last";

/** Unit of a metric. */
export type MetricUnit = "Count" | "Bytes" | "Seconds" | "CountPerSecond" | "BytesPerSecond";

/** Localizable string. */
export interface LocalizableString {
  readonly value?: string;
  readonly localizedValue?: string;
}

/** Base resource shape shared by farms. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Storage farm settings. */
export interface FarmSettings {
  readonly bandwidthThrottleIsEnabled?: boolean;
  readonly corsAllowedOriginsList?: string;
  readonly dataCenterUriHostSuffixes?: string;
  readonly defaultEgressThresholdInGbps?: number;
  readonly defaultIngressThresholdInGbps?: number;
  readonly defaultIntranetEgressThresholdInGbps?: number;
  readonly defaultIntranetIngressThresholdInGbps?: number;
  readonly defaultRequestThresholdInTps?: number;
  readonly defaultThrottleProbabilityDecayIntervalInSeconds?: number;
  readonly defaultTotalEgressThresholdInGbps?: number;
  readonly defaultTotalIngressThresholdInGbps?: number;
  readonly feedbackRefreshIntervalInSeconds?: number;
  readonly gracePeriodForFullThrottlingInRefreshIntervals?: number;
  readonly gracePeriodMaxThrottleProbability?: number;
  readonly hostStyleHttpPort?: number;
  readonly hostStyleHttpsPort?: number;
  readonly minimumEgressThresholdInGbps?: number;
  readonly minimumIngressThresholdInGbps?: number;
  readonly minimumIntranetEgressThresholdInGbps?: number;
  readonly minimumIntranetIngressThresholdInGbps?: number;
  readonly minimumRequestThresholdInTps?: number;
  readonly minimumTotalEgressThresholdInGbps?: number;
  readonly minimumTotalIngressThresholdInGbps?: number;
  readonly numberOfAccountsToSync?: number;
  readonly overallEgressThresholdInGbps?: number;
  readonly overallIngressThresholdInGbps?: number;
  readonly overallIntranetEgressThresholdInGbps?: number;
  readonly overallIntranetIngressThresholdInGbps?: number;
  readonly overallRequestThresholdInTps?: number;
  readonly overallTotalEgressThresholdInGbps?: number;
  readonly overallTotalIngressThresholdInGbps?: number;
  readonly retentionPeriodForDeletedStorageAccountsInDays?: number;
  readonly settingsPollingIntervalInSecond?: number;
  readonly toleranceFactorForEgress?: number;
  readonly toleranceFactorForIngress?: number;
  readonly toleranceFactorForIntranetEgress?: number;
  readonly toleranceFactorForIntranetIngress?: number;
  readonly toleranceFactorForTotalEgress?: number;
  readonly toleranceFactorForTotalIngress?: number;
  readonly toleranceFactorForTps?: number;
  readonly usageCollectionIntervalInSeconds?: number;
}

/** The properties of a storage farm. */
export interface FarmProperties {
  readonly farmId?: string;
  readonly settings?: FarmSettings;
  readonly settingsStore?: string;
  readonly version?: string;
}

/** Storage farm. */
export interface Farm extends ResourceBase {
  readonly properties?: FarmProperties;
}

/** Setting access string used when creating a farm. */
export interface SettingAccessString {
  readonly settingAccessString?: string;
}

/** Storage farm properties used for creation. */
export interface FarmCreationProperties extends ResourceBase {
  readonly properties?: SettingAccessString;
}

/** Pageable list of storage farms. */
export interface FarmList {
  readonly nextLink?: string;
  readonly value?: readonly Farm[];
}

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

/** Path parameters shared by every farm-scoped operation. */
export interface FarmScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  farmId: string;
  apiVersion?: string;
}

/** Parameters accepted by `Farms_List`. */
export interface FarmsListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Parameters accepted by `Farms_Get`, `Farms_ListMetricDefinitions` and `Farms_ListMetrics`. */
export type FarmsGetParams = FarmScopeParams;

/** Parameters accepted by `Farms_Update`. */
export interface FarmsUpdateParams extends FarmScopeParams {
  body: Farm;
}

/** Parameters accepted by `Farms_Create`. */
export interface FarmsCreateParams extends FarmScopeParams {
  body: FarmCreationProperties;
}

/** Parameters accepted by `Farms_StartGarbageCollection`. */
export type FarmsStartGarbageCollectionParams = FarmScopeParams;

/** Parameters accepted by `Farms_GetGarbageCollectionState`. */
export interface FarmsGetGarbageCollectionStateParams extends FarmScopeParams {
  operationId: string;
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
 * Typed client for the Azure Admin Storage Management farms API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const farms = await client.farmsList({
 *   subscriptionId: "9ad61516-995c-4873-a21f-7e44904f0ed2",
 *   resourceGroupName: "System.local",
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

  /** `GET` the farms collection path. */
  private farmsPath(params: FarmsListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Storage.Admin/farms"
    );
  }

  /** `GET` the farms item path. */
  private farmPath(params: FarmScopeParams): string {
    return `${this.farmsPath(params)}/${encodeSegment(params.farmId, "farmId")}`;
  }

  /** `GET .../farms` — returns a list of all storage farms. */
  async farmsList(params: FarmsListParams, options: RequestOptions = {}): Promise<FarmList> {
    const path = this.farmsPath(params);
    return this.request<FarmList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../farms/{farmId}` — returns the storage properties and settings of a farm. */
  async farmsGet(params: FarmsGetParams, options: RequestOptions = {}): Promise<Farm> {
    const path = this.farmPath(params);
    return this.request<Farm>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../farms/{farmId}` — updates an existing storage farm. */
  async farmsUpdate(params: FarmsUpdateParams, options: RequestOptions = {}): Promise<Farm> {
    const path = this.farmPath(params);
    return this.request<Farm>(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../farms/{farmId}` — creates a new storage farm. */
  async farmsCreate(params: FarmsCreateParams, options: RequestOptions = {}): Promise<Farm> {
    const path = this.farmPath(params);
    return this.request<Farm>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../farms/{farmId}/metricdefinitions` — lists metric definitions of a farm. */
  async farmsListMetricDefinitions(
    params: FarmsGetParams,
    options: RequestOptions = {}
  ): Promise<MetricDefinitionList> {
    const path = `${this.farmPath(params)}/metricdefinitions`;
    return this.request<MetricDefinitionList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../farms/{farmId}/metrics` — lists storage farm metrics. */
  async farmsListMetrics(params: FarmsGetParams, options: RequestOptions = {}): Promise<MetricList> {
    const path = `${this.farmPath(params)}/metrics`;
    return this.request<MetricList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../farms/{farmId}/ondemandgc` — starts garbage collection on deleted objects. */
  async farmsStartGarbageCollection(
    params: FarmsStartGarbageCollectionParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path = `${this.farmPath(params)}/ondemandgc`;
    return this.request<unknown>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../farms/{farmId}/operationresults/{operationId}` — garbage collection job state. */
  async farmsGetGarbageCollectionState(
    params: FarmsGetGarbageCollectionStateParams,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = `${this.farmPath(params)}/operationresults/${encodeSegment(params.operationId, "operationId")}`;
    const result = await this.request<unknown>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return typeof result === "string" ? result : JSON.stringify(result);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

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
