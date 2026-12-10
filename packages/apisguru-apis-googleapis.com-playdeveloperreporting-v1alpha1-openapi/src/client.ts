/**
 * Zero-dependency TypeScript SDK for the Google Play Developer Reporting API (v1alpha1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined;
export type QueryValues = Record<string, QueryValue>;

export type AggregationPeriod = "AGGREGATION_PERIOD_UNSPECIFIED" | "HOURLY" | "DAILY" | "FULL_RANGE";
export type UserCohort = "USER_COHORT_UNSPECIFIED" | "OS_PUBLIC" | "OS_BETA" | "APP_TESTERS";
export type ErrorType = "ERROR_TYPE_UNSPECIFIED" | "APPLICATION_NOT_RESPONDING" | "CRASH";

export interface GoogleTypeTimeZone {
  id?: string;
  version?: string;
}

export interface GoogleTypeDateTime {
  day?: number;
  hours?: number;
  minutes?: number;
  month?: number;
  nanos?: number;
  seconds?: number;
  timeZone?: GoogleTypeTimeZone;
  utcOffset?: string;
  year?: number;
}

export interface GoogleTypeDecimal {
  value?: string;
}

export interface TimelineSpec {
  aggregationPeriod?: AggregationPeriod;
  endTime?: GoogleTypeDateTime;
  startTime?: GoogleTypeDateTime;
}

export interface FreshnessInfoFreshness {
  aggregationPeriod?: AggregationPeriod;
  latestEndTime?: GoogleTypeDateTime;
}

export interface FreshnessInfo {
  freshnesses?: FreshnessInfoFreshness[];
}

export interface App {
  displayName?: string;
  name?: string;
  packageName?: string;
}

export interface AppVersion {
  versionCode?: string;
}

export interface OsVersion {
  apiLevel?: string;
}

export interface DeviceId {
  buildBrand?: string;
  buildDevice?: string;
}

export interface DeviceModelSummary {
  deviceId?: DeviceId;
  deviceUri?: string;
  marketingName?: string;
}

export interface DimensionValue {
  dimension?: string;
  int64Value?: string;
  stringValue?: string;
  valueLabel?: string;
}

export interface DecimalConfidenceInterval {
  lowerBound?: GoogleTypeDecimal;
  upperBound?: GoogleTypeDecimal;
}

export interface MetricValue {
  decimalValue?: GoogleTypeDecimal;
  decimalValueConfidenceInterval?: DecimalConfidenceInterval;
  metric?: string;
}

export interface MetricsRow {
  aggregationPeriod?: AggregationPeriod;
  dimensions?: DimensionValue[];
  metrics?: MetricValue[];
  startTime?: GoogleTypeDateTime;
}

export interface Anomaly {
  dimensions?: DimensionValue[];
  metric?: MetricValue;
  metricSet?: string;
  name?: string;
  timelineSpec?: TimelineSpec;
}

export interface ErrorIssue {
  cause?: string;
  distinctUsers?: string;
  distinctUsersPercent?: GoogleTypeDecimal;
  errorReportCount?: string;
  firstAppVersion?: AppVersion;
  firstOsVersion?: OsVersion;
  issueUri?: string;
  lastAppVersion?: AppVersion;
  lastErrorReportTime?: string;
  lastOsVersion?: OsVersion;
  location?: string;
  name?: string;
  type?: ErrorType;
}

export interface ErrorReport {
  appVersion?: AppVersion;
  deviceModel?: DeviceModelSummary;
  eventTime?: string;
  issue?: string;
  name?: string;
  osVersion?: OsVersion;
  reportText?: string;
  type?: ErrorType;
  vcsInformation?: string;
}

export interface Release {
  displayName?: string;
  versionCodes?: string[];
}

export interface Track {
  displayName?: string;
  servingReleases?: Release[];
  type?: string;
}

export interface ReleaseFilterOptions {
  tracks?: Track[];
}

export interface MetricSet {
  freshnessInfo?: FreshnessInfo;
  name?: string;
}

export interface SearchAccessibleAppsResponse {
  apps?: App[];
  nextPageToken?: string;
}

export interface QueryMetricSetRequest {
  dimensions?: string[];
  filter?: string;
  metrics?: string[];
  pageSize?: number;
  pageToken?: string;
  timelineSpec?: TimelineSpec;
  userCohort?: UserCohort;
}

export interface QueryMetricSetResponse {
  nextPageToken?: string;
  rows?: MetricsRow[];
}

export interface ListAnomaliesResponse {
  anomalies?: Anomaly[];
  nextPageToken?: string;
}

export interface SearchErrorIssuesResponse {
  errorIssues?: ErrorIssue[];
  nextPageToken?: string;
}

export interface SearchErrorReportsResponse {
  errorReports?: ErrorReport[];
  nextPageToken?: string;
}

export interface CommonQueryParams {
  accessToken?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
  xgafv?: "1" | "2";
}

export interface SearchAppsParams extends CommonQueryParams {
  pageSize?: number;
  pageToken?: string;
}

export interface MetricSetNameParams extends CommonQueryParams {
  name: string;
}

export interface ParentParams extends CommonQueryParams {
  parent: string;
}

export interface QueryMetricSetParams extends MetricSetNameParams {
  body?: QueryMetricSetRequest;
}

export interface ListAnomaliesParams extends ParentParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface TimeIntervalParams {
  interval?: {
    startTime?: GoogleTypeDateTime;
    endTime?: GoogleTypeDateTime;
  };
}

export interface SearchErrorIssuesParams extends ParentParams, TimeIntervalParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface SearchErrorReportsParams extends ParentParams, TimeIntervalParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface RetryOptions {
  baseDelayMs?: number;
  maxRetries?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  accessToken?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1alpha1/apps:search", operationId: "playdeveloperreporting.apps.search" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "playdeveloperreporting.vitals.stuckbackgroundwakelockrate.get" },
  {
    method: "GET",
    path: "/v1alpha1/{name}:fetchReleaseFilterOptions",
    operationId: "playdeveloperreporting.apps.fetchReleaseFilterOptions",
  },
  {
    method: "POST",
    path: "/v1alpha1/{name}:query",
    operationId: "playdeveloperreporting.vitals.stuckbackgroundwakelockrate.query",
  },
  { method: "GET", path: "/v1alpha1/{parent}/anomalies", operationId: "playdeveloperreporting.anomalies.list" },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/errorIssues:search",
    operationId: "playdeveloperreporting.vitals.errors.issues.search",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/errorReports:search",
    operationId: "playdeveloperreporting.vitals.errors.reports.search",
  },
];

const DEFAULT_BASE_URL = "https://playdeveloperreporting.googleapis.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error("Invalid path parameter segment");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  const filled = template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
  if (filled.includes("{")) {
    throw new Error("Unresolved path template");
  }
  return filled;
}

function buildUrl(baseUrl: string, path: string, query: QueryValues): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function applyCommonQuery(params: CommonQueryParams | undefined, out: QueryValues): void {
  if (!params) return;
  out.alt = params.alt;
  out.callback = params.callback;
  out.fields = params.fields;
  out.key = params.key;
  out.oauth_token = params.oauthToken;
  out.prettyPrint = params.prettyPrint;
  out.quotaUser = params.quotaUser;
  out.uploadType = params.uploadType;
  out.upload_protocol = params.uploadProtocol;
  out.access_token = params.accessToken;
  out["$.xgafv"] = params.xgafv;
}

function applyDateTime(prefix: string, value: GoogleTypeDateTime | undefined, out: QueryValues): void {
  if (!value) return;
  out[`${prefix}.day`] = value.day;
  out[`${prefix}.hours`] = value.hours;
  out[`${prefix}.minutes`] = value.minutes;
  out[`${prefix}.month`] = value.month;
  out[`${prefix}.nanos`] = value.nanos;
  out[`${prefix}.seconds`] = value.seconds;
  out[`${prefix}.utcOffset`] = value.utcOffset;
  out[`${prefix}.year`] = value.year;
  if (value.timeZone) {
    out[`${prefix}.timeZone.id`] = value.timeZone.id;
    out[`${prefix}.timeZone.version`] = value.timeZone.version;
  }
}

function applyInterval(params: TimeIntervalParams, out: QueryValues): void {
  const interval = params.interval;
  if (!interval) return;
  applyDateTime("interval.startTime", interval.startTime, out);
  applyDateTime("interval.endTime", interval.endTime, out);
}

export class PlayDeveloperReportingClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: QueryValues,
    body?: unknown
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.accessToken !== undefined && !headers.has("Authorization")) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
      }
      if (body !== undefined && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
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

  /** Searches for apps accessible by the user (GET /v1alpha1/apps:search). */
  async searchApps(params: SearchAppsParams = {}): Promise<SearchAccessibleAppsResponse> {
    const query: QueryValues = {};
    applyCommonQuery(params, query);
    query.pageSize = params.pageSize;
    query.pageToken = params.pageToken;
    return this.request<SearchAccessibleAppsResponse>("GET", "/v1alpha1/apps:search", {}, query);
  }

  /** Describes the properties of the stuck background wakelock metric set (GET /v1alpha1/{name}). */
  async getMetricSet(params: MetricSetNameParams): Promise<MetricSet> {
    const query: QueryValues = {};
    applyCommonQuery(params, query);
    return this.request<MetricSet>("GET", "/v1alpha1/{name}", { name: params.name }, query);
  }

  /** Describes filtering options for releases (GET /v1alpha1/{name}:fetchReleaseFilterOptions). */
  async fetchReleaseFilterOptions(params: MetricSetNameParams): Promise<ReleaseFilterOptions> {
    const query: QueryValues = {};
    applyCommonQuery(params, query);
    return this.request<ReleaseFilterOptions>(
      "GET",
      "/v1alpha1/{name}:fetchReleaseFilterOptions",
      { name: params.name },
      query
    );
  }

  /** Queries the metrics in the stuck background wakelock metric set (POST /v1alpha1/{name}:query). */
  async queryMetricSet(params: QueryMetricSetParams): Promise<QueryMetricSetResponse> {
    const query: QueryValues = {};
    applyCommonQuery(params, query);
    return this.request<QueryMetricSetResponse>(
      "POST",
      "/v1alpha1/{name}:query",
      { name: params.name },
      query,
      params.body ?? {}
    );
  }

  /** Lists anomalies in any of the datasets (GET /v1alpha1/{parent}/anomalies). */
  async listAnomalies(params: ListAnomaliesParams): Promise<ListAnomaliesResponse> {
    const query: QueryValues = {};
    applyCommonQuery(params, query);
    query.filter = params.filter;
    query.pageSize = params.pageSize;
    query.pageToken = params.pageToken;
    return this.request<ListAnomaliesResponse>(
      "GET",
      "/v1alpha1/{parent}/anomalies",
      { parent: params.parent },
      query
    );
  }

  /** Searches all error issues in which reports have been grouped (GET /v1alpha1/{parent}/errorIssues:search). */
  async searchErrorIssues(params: SearchErrorIssuesParams): Promise<SearchErrorIssuesResponse> {
    const query: QueryValues = {};
    applyCommonQuery(params, query);
    applyInterval(params, query);
    query.filter = params.filter;
    query.orderBy = params.orderBy;
    query.pageSize = params.pageSize;
    query.pageToken = params.pageToken;
    return this.request<SearchErrorIssuesResponse>(
      "GET",
      "/v1alpha1/{parent}/errorIssues:search",
      { parent: params.parent },
      query
    );
  }

  /** Searches all error reports received for an app (GET /v1alpha1/{parent}/errorReports:search). */
  async searchErrorReports(params: SearchErrorReportsParams): Promise<SearchErrorReportsResponse> {
    const query: QueryValues = {};
    applyCommonQuery(params, query);
    applyInterval(params, query);
    query.filter = params.filter;
    query.pageSize = params.pageSize;
    query.pageToken = params.pageToken;
    return this.request<SearchErrorReportsResponse>(
      "GET",
      "/v1alpha1/{parent}/errorReports:search",
      { parent: params.parent },
      query
    );
  }
}

export function createClient(options: ClientOptions = {}): PlayDeveloperReportingClient {
  return new PlayDeveloperReportingClient(options);
}
