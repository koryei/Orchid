/**
 * Zero-dependency TypeScript SDK for the Azure Security Center IoT Security
 * Solution Analytics REST API (2019-08-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
}

export interface TagsResource {
  tags?: Record<string, string>;
}

export type ReportedSeverity = "Informational" | "Low" | "Medium" | "High";

export interface IoTSeverityMetrics {
  high?: number;
  low?: number;
  medium?: number;
}

export interface IoTSecurityAlertedDevice {
  alertsCount?: number;
  deviceId?: string;
}

export type IoTSecurityAlertedDevicesList = IoTSecurityAlertedDevice[];

export interface IoTSecurityDeviceAlert {
  alertDisplayName?: string;
  alertsCount?: number;
  reportedSeverity?: ReportedSeverity;
}

export type IoTSecurityDeviceAlertsList = IoTSecurityDeviceAlert[];

export interface IoTSecurityDeviceRecommendation {
  devicesCount?: number;
  recommendationDisplayName?: string;
  reportedSeverity?: ReportedSeverity;
}

export type IoTSecurityDeviceRecommendationsList = IoTSecurityDeviceRecommendation[];

export interface IoTSecuritySolutionAnalyticsModelProperties {
  devicesMetrics?: Array<{ date?: string; devicesMetrics?: IoTSeverityMetrics }>;
  metrics?: IoTSeverityMetrics;
  mostPrevalentDeviceAlerts?: IoTSecurityDeviceAlertsList;
  mostPrevalentDeviceRecommendations?: IoTSecurityDeviceRecommendationsList;
  topAlertedDevices?: IoTSecurityAlertedDevicesList;
  unhealthyDeviceCount?: number;
}

export interface IoTSecuritySolutionAnalyticsModel extends AzureResource {
  properties?: IoTSecuritySolutionAnalyticsModelProperties;
}

export interface IoTSecuritySolutionAnalyticsModelList {
  nextLink?: string;
  value: IoTSecuritySolutionAnalyticsModel[];
}

export interface IoTSecurityAggregatedAlertProperties {
  actionTaken?: string;
  aggregatedDateUtc?: string;
  alertDisplayName?: string;
  alertType?: string;
  count?: number;
  description?: string;
  effectedResourceType?: string;
  logAnalyticsQuery?: string;
  remediationSteps?: string;
  reportedSeverity?: ReportedSeverity;
  systemSource?: string;
  topDevicesList?: Array<{ alertsCount?: number; deviceId?: string; lastOccurrence?: string }>;
  vendorName?: string;
}

export interface IoTSecurityAggregatedAlert extends AzureResource, TagsResource {
  properties?: IoTSecurityAggregatedAlertProperties;
}

export interface IoTSecurityAggregatedAlertList {
  nextLink?: string;
  value: IoTSecurityAggregatedAlert[];
}

export interface IoTSecurityAggregatedRecommendationProperties {
  description?: string;
  detectedBy?: string;
  healthyDevices?: number;
  logAnalyticsQuery?: string;
  recommendationDisplayName?: string;
  recommendationName?: string;
  recommendationTypeId?: string;
  remediationSteps?: string;
  reportedSeverity?: ReportedSeverity;
  unhealthyDeviceCount?: number;
}

export interface IoTSecurityAggregatedRecommendation extends AzureResource, TagsResource {
  properties?: IoTSecurityAggregatedRecommendationProperties;
}

export interface IoTSecurityAggregatedRecommendationList {
  nextLink?: string;
  value: IoTSecurityAggregatedRecommendation[];
}

export interface ErrorDetails {
  code?: string;
  message?: string;
}

export interface ErrorResponse {
  error?: ErrorDetails;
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

export interface SolutionScope {
  subscriptionId: string;
  resourceGroupName: string;
  solutionName: string;
}

export interface AggregatedAlertScope extends SolutionScope {
  aggregatedAlertName: string;
}

export interface AggregatedRecommendationScope extends SolutionScope {
  aggregatedRecommendationName: string;
}

export interface ListAggregatedAlertsParams extends SolutionScope {
  top?: number;
}

export interface ListAggregatedRecommendationsParams extends SolutionScope {
  top?: number;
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

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: BASE, operationId: "IotSecuritySolutionAnalytics_List" },
  { method: "GET", path: `${BASE}/default`, operationId: "IotSecuritySolutionAnalytics_Get" },
  {
    method: "GET",
    path: `${BASE}/default/aggregatedAlerts`,
    operationId: "IotSecuritySolutionsAnalyticsAggregatedAlert_List",
  },
  {
    method: "GET",
    path: `${BASE}/default/aggregatedAlerts/{aggregatedAlertName}`,
    operationId: "IotSecuritySolutionsAnalyticsAggregatedAlert_Get",
  },
  {
    method: "POST",
    path: `${BASE}/default/aggregatedAlerts/{aggregatedAlertName}/dismiss`,
    operationId: "IotSecuritySolutionsAnalyticsAggregatedAlert_Dismiss",
  },
  {
    method: "GET",
    path: `${BASE}/default/aggregatedRecommendations`,
    operationId: "IotSecuritySolutionsAnalyticsRecommendation_List",
  },
  {
    method: "GET",
    path: `${BASE}/default/aggregatedRecommendations/{aggregatedRecommendationName}`,
    operationId: "IotSecuritySolutionsAnalyticsRecommendation_Get",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";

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

function scopePath(scope: SolutionScope, suffix = ""): string {
  return buildPath(`${BASE}${suffix}`, {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    solutionName: requireValue("solutionName", scope.solutionName),
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class IoTSecurityAnalyticsClient {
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

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
          return parsed as T;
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

  /** Gets IoT security analytics metrics for the solution in an array. */
  async listAnalyticsModels(scope: SolutionScope): Promise<IoTSecuritySolutionAnalyticsModelList> {
    return this.request<IoTSecuritySolutionAnalyticsModelList>("GET", scopePath(scope));
  }

  /** Gets IoT Security Analytics metrics for the default analytics model. */
  async getAnalyticsModel(scope: SolutionScope): Promise<IoTSecuritySolutionAnalyticsModel> {
    return this.request<IoTSecuritySolutionAnalyticsModel>("GET", scopePath(scope, "/default"));
  }

  /** Gets the aggregated alert list of the IoT Security solution. */
  async listAggregatedAlerts(params: ListAggregatedAlertsParams): Promise<IoTSecurityAggregatedAlertList> {
    return this.request<IoTSecurityAggregatedAlertList>(
      "GET",
      scopePath(params, "/default/aggregatedAlerts"),
      { $top: params.top }
    );
  }

  /** Gets a single aggregated alert of the IoT Security solution, aggregated by alert name. */
  async getAggregatedAlert(params: AggregatedAlertScope): Promise<IoTSecurityAggregatedAlert> {
    return this.request<IoTSecurityAggregatedAlert>(
      "GET",
      scopePath(params, `/default/aggregatedAlerts/${sanitizePathParam(
        requireValue("aggregatedAlertName", params.aggregatedAlertName)
      )}`)
    );
  }

  /** Dismisses an aggregated IoT Security Solution alert. */
  async dismissAggregatedAlert(params: AggregatedAlertScope): Promise<void> {
    await this.request<undefined>(
      "POST",
      scopePath(params, `/default/aggregatedAlerts/${sanitizePathParam(
        requireValue("aggregatedAlertName", params.aggregatedAlertName)
      )}/dismiss`)
    );
  }

  /** Gets the list of aggregated security analytics recommendations of the IoT Security solution. */
  async listAggregatedRecommendations(
    params: ListAggregatedRecommendationsParams
  ): Promise<IoTSecurityAggregatedRecommendationList> {
    return this.request<IoTSecurityAggregatedRecommendationList>(
      "GET",
      scopePath(params, "/default/aggregatedRecommendations"),
      { $top: params.top }
    );
  }

  /** Gets the aggregated security analytics recommendation, aggregated by recommendation name. */
  async getAggregatedRecommendation(
    params: AggregatedRecommendationScope
  ): Promise<IoTSecurityAggregatedRecommendation> {
    return this.request<IoTSecurityAggregatedRecommendation>(
      "GET",
      scopePath(params, `/default/aggregatedRecommendations/${sanitizePathParam(
        requireValue("aggregatedRecommendationName", params.aggregatedRecommendationName)
      )}`)
    );
  }
}

export function createClient(options: ClientOptions = {}): IoTSecurityAnalyticsClient {
  return new IoTSecurityAnalyticsClient(options);
}
