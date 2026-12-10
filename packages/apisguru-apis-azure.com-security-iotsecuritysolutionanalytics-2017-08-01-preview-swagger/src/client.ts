/**
 * Zero-dependency TypeScript SDK for the Azure Security Center IoT Security
 * Solution Analytics API
 * (`apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2017-08-01-preview-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels",
    operationId: "IoTSecuritySolutionsAnalytics_GetAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default",
    operationId: "IoTSecuritySolutionsAnalytics_GetDefault",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts",
    operationId: "IoTSecuritySolutionsAnalyticsAggregatedAlerts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts/{aggregatedAlertName}",
    operationId: "IoTSecuritySolutionsAnalyticsAggregatedAlert_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts/{aggregatedAlertName}/dismiss",
    operationId: "IoTSecuritySolutionsAnalyticsAggregatedAlert_Dismiss",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedRecommendations",
    operationId: "IoTSecuritySolutionsAnalyticsRecommendations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedRecommendations/{aggregatedRecommendationName}",
    operationId: "IoTSecuritySolutionsAnalyticsRecommendation_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Default API version sent when the caller does not provide one. */
export const DEFAULT_API_VERSION = "2017-08-01-preview";

/** Severity values reported by Azure Security Center. */
export type ReportedSeverity = "Informational" | "Low" | "Medium" | "High";

/** Counts per severity bucket. */
export interface SeverityMetrics {
  readonly high?: number;
  readonly low?: number;
  readonly medium?: number;
}

/** Alert statistics per device. */
export interface AlertedDevice {
  readonly deviceId?: string;
  readonly alertsCount?: number;
}

/** Paginated list of alerted devices. */
export interface AlertedDevicesList {
  readonly value: readonly AlertedDevice[];
  readonly nextLink?: string;
}

/** Alert statistics per alert type. */
export interface DeviceAlert {
  readonly alertDisplayName?: string;
  readonly alertsCount?: number;
  readonly reportedSeverity?: ReportedSeverity;
}

/** Paginated list of device alerts. */
export interface DeviceAlertsList {
  readonly value: readonly DeviceAlert[];
  readonly nextLink?: string;
}

/** Recommendation statistics per recommendation type. */
export interface DeviceRecommendation {
  readonly recommendationDisplayName?: string;
  readonly devicesCount?: number;
  readonly reportedSeverity?: ReportedSeverity;
}

/** Paginated list of device recommendations. */
export interface DeviceRecommendationsList {
  readonly value: readonly DeviceRecommendation[];
  readonly nextLink?: string;
}

/** One day of device metrics. */
export interface DevicesMetrics {
  readonly date?: string;
  readonly devicesMetrics?: SeverityMetrics;
}

/** Analytics properties of a security solution. */
export interface SolutionAnalyticsProperties {
  readonly metrics?: SeverityMetrics;
  readonly unhealthyDeviceCount?: number;
  readonly devicesMetrics?: readonly DevicesMetrics[];
  readonly topAlertedDevices?: AlertedDevicesList;
  readonly mostPrevalentDeviceAlerts?: DeviceAlertsList;
  readonly mostPrevalentDeviceRecommendations?: DeviceRecommendationsList;
}

/** Analytics model of an IoT security solution. */
export interface SolutionAnalyticsModel {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: SolutionAnalyticsProperties;
}

/** Paginated list of analytics models. */
export interface SolutionAnalyticsModelList {
  readonly value: readonly SolutionAnalyticsModel[];
  readonly nextLink?: string;
}

/** Aggregated alert properties. */
export interface AggregatedAlertProperties {
  readonly alertDisplayName?: string;
  readonly alertType?: string;
  readonly count?: number;
  readonly description?: string;
  readonly effectedResourceType?: string;
  readonly actionTaken?: string;
  readonly reportedSeverity?: ReportedSeverity;
  readonly vendorName?: string;
  readonly systemSource?: string;
  readonly remediationSteps?: string;
  readonly logAnalyticsQuery?: string;
  readonly aggregatedDateUtc?: string;
}

/** Aggregated alert resource. */
export interface AggregatedAlert {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: AggregatedAlertProperties;
}

/** Paginated list of aggregated alerts. */
export interface AggregatedAlertList {
  readonly value: readonly AggregatedAlert[];
  readonly nextLink?: string;
}

/** Aggregated recommendation properties. */
export interface AggregatedRecommendationProperties {
  readonly recommendationName?: string;
  readonly recommendationDisplayName?: string;
  readonly description?: string;
  readonly recommendationTypeId?: string;
  readonly detectedBy?: string;
  readonly remediationSteps?: string;
  readonly reportedSeverity?: ReportedSeverity;
  readonly healthyDevices?: number;
  readonly unhealthyDeviceCount?: number;
  readonly logAnalyticsQuery?: string;
}

/** Aggregated recommendation resource. */
export interface AggregatedRecommendation {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: AggregatedRecommendationProperties;
}

/** Paginated list of aggregated recommendations. */
export interface AggregatedRecommendationList {
  readonly value: readonly AggregatedRecommendation[];
  readonly nextLink?: string;
}

/** Path parameters shared by every operation. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  solutionName: string;
  apiVersion?: string;
}

/** Parameters for the aggregated alerts / recommendations collections. */
export interface ListParams extends ScopeParams {
  top?: number;
}

/** Parameters for single aggregated alert / recommendation lookups. */
export interface NamedParams extends ScopeParams {
  aggregatedAlertName?: string;
  aggregatedRecommendationName?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SOLUTION_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function isSafeSegment(value: string): boolean {
  if (value.length === 0 || /[\u0000-\u001f\\]/.test(value)) {
    return false;
  }
  return !value.split("/").some((part) => part === "." || part === "..");
}

function encodeSegment(label: string, value: string): string {
  if (!isSafeSegment(value)) {
    throw new Error(`Invalid path segment for ${label}: ${value}`);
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
 * Typed client for the Azure Security Center IoT Security Solution Analytics API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const models = await client.getAllAnalyticsModels({
 *   subscriptionId,
 *   resourceGroupName: "MyGroup",
 *   solutionName: "default",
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

  /** Expand the shared solution scope prefix of a path. */
  private scopePath(params: ScopeParams): string {
    return SOLUTION_ROOT.replace(
      "{subscriptionId}",
      encodeSegment("subscriptionId", params.subscriptionId)
    )
      .replace("{resourceGroupName}", encodeSegment("resourceGroupName", params.resourceGroupName))
      .replace("{solutionName}", encodeSegment("solutionName", params.solutionName));
  }

  private scopeQuery(params: ScopeParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  /** `GET .../analyticsModels` — analytics of every model of a solution. */
  async getAllAnalyticsModels(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<SolutionAnalyticsModelList> {
    return this.request<SolutionAnalyticsModelList>(
      "GET",
      this.scopePath(params),
      this.scopeQuery(params),
      options
    );
  }

  /** `GET .../analyticsModels/default` — analytics of the default model. */
  async getDefaultAnalyticsModel(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<SolutionAnalyticsModel> {
    return this.request<SolutionAnalyticsModel>(
      "GET",
      `${this.scopePath(params)}/default`,
      this.scopeQuery(params),
      options
    );
  }

  /** `GET .../aggregatedAlerts` — list aggregated alerts. */
  async listAggregatedAlerts(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<AggregatedAlertList> {
    return this.request<AggregatedAlertList>(
      "GET",
      `${this.scopePath(params)}/default/aggregatedAlerts`,
      { ...this.scopeQuery(params), $top: params.top },
      options
    );
  }

  /** `GET .../aggregatedAlerts/{aggregatedAlertName}` — one aggregated alert. */
  async getAggregatedAlert(
    params: NamedParams,
    options: RequestOptions = {}
  ): Promise<AggregatedAlert> {
    const name = encodeSegment("aggregatedAlertName", params.aggregatedAlertName ?? "");
    return this.request<AggregatedAlert>(
      "GET",
      `${this.scopePath(params)}/default/aggregatedAlerts/${name}`,
      this.scopeQuery(params),
      options
    );
  }

  /** `POST .../aggregatedAlerts/{aggregatedAlertName}/dismiss` — dismiss an alert. */
  async dismissAggregatedAlert(params: NamedParams, options: RequestOptions = {}): Promise<void> {
    const name = encodeSegment("aggregatedAlertName", params.aggregatedAlertName ?? "");
    await this.request<unknown>(
      "POST",
      `${this.scopePath(params)}/default/aggregatedAlerts/${name}/dismiss`,
      this.scopeQuery(params),
      options
    );
  }

  /** `GET .../aggregatedRecommendations` — list aggregated recommendations. */
  async listAggregatedRecommendations(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<AggregatedRecommendationList> {
    return this.request<AggregatedRecommendationList>(
      "GET",
      `${this.scopePath(params)}/default/aggregatedRecommendations`,
      { ...this.scopeQuery(params), $top: params.top },
      options
    );
  }

  /** `GET .../aggregatedRecommendations/{aggregatedRecommendationName}`. */
  async getAggregatedRecommendation(
    params: NamedParams,
    options: RequestOptions = {}
  ): Promise<AggregatedRecommendation> {
    const name = encodeSegment(
      "aggregatedRecommendationName",
      params.aggregatedRecommendationName ?? ""
    );
    return this.request<AggregatedRecommendation>(
      "GET",
      `${this.scopePath(params)}/default/aggregatedRecommendations/${name}`,
      this.scopeQuery(params),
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
