/**
 * Zero-dependency TypeScript SDK for the Google Analytics Data API (v1beta).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface DimensionValue {
  value?: string;
}

export interface MetricValue {
  value?: string;
}

export interface DimensionHeader {
  name?: string;
}

export interface MetricHeader {
  name?: string;
  type?: string;
}

export interface Row {
  dimensionValues?: DimensionValue[];
  metricValues?: MetricValue[];
}

export interface QuotaStatus {
  consumed?: number;
  remaining?: number;
}

export interface PropertyQuota {
  concurrentRequests?: QuotaStatus;
  potentiallyThresholdedRequestsPerHour?: QuotaStatus;
  serverErrorsPerProjectPerHour?: QuotaStatus;
  tokensPerDay?: QuotaStatus;
  tokensPerHour?: QuotaStatus;
  tokensPerProjectPerHour?: QuotaStatus;
}

export interface SamplingMetadata {
  samplesReadCount?: string;
  samplingSpaceSize?: string;
}

export interface ActiveMetricRestriction {
  metricName?: string;
  restrictedMetricTypes?: string[];
}

export interface SchemaRestrictionResponse {
  activeMetricRestrictions?: ActiveMetricRestriction[];
}

export interface ResponseMetaData {
  currencyCode?: string;
  dataLossFromOtherRow?: boolean;
  emptyReason?: string;
  samplingMetadatas?: SamplingMetadata[];
  schemaRestrictionResponse?: SchemaRestrictionResponse;
  subjectToThresholding?: boolean;
  timeZone?: string;
}

export interface Status {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

export interface Operation {
  name?: string;
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
}

export interface V1betaAudienceDimension {
  dimensionName?: string;
}

export interface V1betaAudienceDimensionValue {
  value?: string;
}

export interface V1betaAudienceRow {
  dimensionValues?: V1betaAudienceDimensionValue[];
}

export interface AudienceExport {
  audience?: string;
  audienceDisplayName?: string;
  beginCreatingTime?: string;
  creationQuotaTokensCharged?: number;
  dimensions?: V1betaAudienceDimension[];
  errorMessage?: string;
  name?: string;
  percentageCompleted?: number;
  rowCount?: number;
  state?: string;
}

export interface QueryAudienceExportRequest {
  limit?: string;
  offset?: string;
}

export interface QueryAudienceExportResponse {
  audienceExport?: AudienceExport;
  audienceRows?: V1betaAudienceRow[];
  rowCount?: number;
}

export interface ListAudienceExportsResponse {
  audienceExports?: AudienceExport[];
  nextPageToken?: string;
}

export interface CaseExpression {
  dimensionName?: string;
}

export interface ConcatenateExpression {
  dimensionNames?: string[];
  delimiter?: string;
}

export interface DimensionExpression {
  lowerCase?: CaseExpression;
  upperCase?: CaseExpression;
  concatenate?: ConcatenateExpression;
}

export interface Dimension {
  name?: string;
  dimensionExpression?: DimensionExpression;
}

export interface Metric {
  name?: string;
  expression?: string;
  invisible?: boolean;
}

export interface DateRange {
  startDate?: string;
  endDate?: string;
  name?: string;
}

export interface StringFilter {
  matchType?: string;
  value?: string;
  caseSensitive?: boolean;
}

export interface InListFilter {
  values?: string[];
  caseSensitive?: boolean;
}

export interface NumericValue {
  int64Value?: string;
  doubleValue?: number;
}

export interface NumericFilter {
  operation?: string;
  value?: NumericValue;
}

export interface BetweenFilter {
  fromValue?: NumericValue;
  toValue?: NumericValue;
}

export interface Filter {
  fieldName?: string;
  stringFilter?: StringFilter;
  inListFilter?: InListFilter;
  numericFilter?: NumericFilter;
  betweenFilter?: BetweenFilter;
}

export interface FilterExpressionList {
  expressions?: FilterExpression[];
}

export interface FilterExpression {
  andGroup?: FilterExpressionList;
  orGroup?: FilterExpressionList;
  notExpression?: FilterExpression;
  filter?: Filter;
}

export interface DimensionOrderBy {
  dimensionName?: string;
  orderType?: string;
}

export interface MetricOrderBy {
  metricName?: string;
}

export interface PivotSelection {
  dimensionName?: string;
  dimensionValue?: string;
}

export interface PivotOrderBy {
  metricName?: string;
  pivotSelections?: PivotSelection[];
}

export interface OrderBy {
  desc?: boolean;
  dimension?: DimensionOrderBy;
  metric?: MetricOrderBy;
  pivot?: PivotOrderBy;
}

export interface Cohort {
  name?: string;
  dimension?: string;
  dateRange?: DateRange;
}

export interface CohortsRange {
  granularity?: string;
  startOffset?: number;
  endOffset?: number;
}

export interface CohortReportSettings {
  accumulate?: boolean;
}

export interface CohortSpec {
  cohorts?: Cohort[];
  cohortsRange?: CohortsRange;
  cohortReportSettings?: CohortReportSettings;
}

export interface Pivot {
  fieldNames?: string[];
  orderBys?: OrderBy[];
  offset?: string;
  limit?: string;
  metricAggregations?: string[];
}

export interface PivotDimensionHeader {
  dimensionValues?: DimensionValue[];
}

export interface PivotHeader {
  pivotDimensionHeaders?: PivotDimensionHeader[];
  rowCount?: number;
}

export interface MinuteRange {
  startMinutesAgo?: number;
  endMinutesAgo?: number;
  name?: string;
}

export interface RunReportRequest {
  property?: string;
  dimensions?: Dimension[];
  metrics?: Metric[];
  dateRanges?: DateRange[];
  dimensionFilter?: FilterExpression;
  metricFilter?: FilterExpression;
  offset?: string;
  limit?: string;
  metricAggregations?: string[];
  orderBys?: OrderBy[];
  currencyCode?: string;
  cohortSpec?: CohortSpec;
  keepEmptyRows?: boolean;
  returnPropertyQuota?: boolean;
}

export interface RunReportResponse {
  dimensionHeaders?: DimensionHeader[];
  metricHeaders?: MetricHeader[];
  rows?: Row[];
  totals?: Row[];
  maximums?: Row[];
  minimums?: Row[];
  rowCount?: number;
  metadata?: ResponseMetaData;
  propertyQuota?: PropertyQuota;
  kind?: string;
}

export interface RunPivotReportRequest {
  property?: string;
  dimensions?: Dimension[];
  metrics?: Metric[];
  dateRanges?: DateRange[];
  pivots?: Pivot[];
  dimensionFilter?: FilterExpression;
  metricFilter?: FilterExpression;
  currencyCode?: string;
  cohortSpec?: CohortSpec;
  keepEmptyRows?: boolean;
  returnPropertyQuota?: boolean;
}

export interface RunPivotReportResponse {
  pivotHeaders?: PivotHeader[];
  dimensionHeaders?: DimensionHeader[];
  metricHeaders?: MetricHeader[];
  rows?: Row[];
  aggregates?: Row[];
  metadata?: ResponseMetaData;
  propertyQuota?: PropertyQuota;
  kind?: string;
}

export interface RunRealtimeReportRequest {
  dimensions?: Dimension[];
  metrics?: Metric[];
  dimensionFilter?: FilterExpression;
  metricFilter?: FilterExpression;
  limit?: string;
  metricAggregations?: string[];
  orderBys?: OrderBy[];
  returnPropertyQuota?: boolean;
  minuteRanges?: MinuteRange[];
}

export interface RunRealtimeReportResponse {
  dimensionHeaders?: DimensionHeader[];
  metricHeaders?: MetricHeader[];
  rows?: Row[];
  totals?: Row[];
  maximums?: Row[];
  minimums?: Row[];
  rowCount?: number;
  propertyQuota?: PropertyQuota;
  kind?: string;
}

export interface BatchRunReportsRequest {
  requests?: RunReportRequest[];
}

export interface BatchRunReportsResponse {
  reports?: RunReportResponse[];
  kind?: string;
}

export interface BatchRunPivotReportsRequest {
  requests?: RunPivotReportRequest[];
}

export interface BatchRunPivotReportsResponse {
  pivotReports?: RunPivotReportResponse[];
  kind?: string;
}

export interface DimensionMetadata {
  apiName?: string;
  uiName?: string;
  description?: string;
  category?: string;
  customDefinition?: boolean;
  deprecatedApiNames?: string[];
}

export interface MetricMetadata {
  apiName?: string;
  uiName?: string;
  description?: string;
  type?: string;
  expression?: string;
  category?: string;
  customDefinition?: boolean;
  deprecatedApiNames?: string[];
  blockedReasons?: string[];
}

export interface CheckCompatibilityRequest {
  dimensions?: Dimension[];
  metrics?: Metric[];
  dimensionFilter?: FilterExpression;
  metricFilter?: FilterExpression;
  compatibilityFilter?: string;
}

export interface DimensionCompatibility {
  dimensionMetadata?: DimensionMetadata;
  compatibility?: string;
}

export interface MetricCompatibility {
  metricMetadata?: MetricMetadata;
  compatibility?: string;
}

export interface CheckCompatibilityResponse {
  dimensionCompatibilities?: DimensionCompatibility[];
  metricCompatibilities?: MetricCompatibility[];
}

export interface QueryParams {
  [key: string]: string | number | boolean | undefined;
}

export interface ListAudienceExportsParams {
  pageSize?: number;
  pageToken?: string;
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
}

export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: QueryParams;
  body?: unknown;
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
  { method: "GET", path: "/v1beta/{name}", operationId: "analyticsdata.properties.audienceExports.get" },
  { method: "POST", path: "/v1beta/{name}:query", operationId: "analyticsdata.properties.audienceExports.query" },
  {
    method: "GET",
    path: "/v1beta/{parent}/audienceExports",
    operationId: "analyticsdata.properties.audienceExports.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/audienceExports",
    operationId: "analyticsdata.properties.audienceExports.create",
  },
  {
    method: "POST",
    path: "/v1beta/{property}:batchRunPivotReports",
    operationId: "analyticsdata.properties.batchRunPivotReports",
  },
  {
    method: "POST",
    path: "/v1beta/{property}:batchRunReports",
    operationId: "analyticsdata.properties.batchRunReports",
  },
  {
    method: "POST",
    path: "/v1beta/{property}:checkCompatibility",
    operationId: "analyticsdata.properties.checkCompatibility",
  },
  {
    method: "POST",
    path: "/v1beta/{property}:runPivotReport",
    operationId: "analyticsdata.properties.runPivotReport",
  },
  {
    method: "POST",
    path: "/v1beta/{property}:runRealtimeReport",
    operationId: "analyticsdata.properties.runRealtimeReport",
  },
  { method: "POST", path: "/v1beta/{property}:runReport", operationId: "analyticsdata.properties.runReport" },
];

const DEFAULT_BASE_URL = "https://analyticsdata.googleapis.com";

const PATH_PARAM_PATTERN = /\{([A-Za-z0-9_]+)\}/g;

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(PATH_PARAM_PATTERN, (_match, key: string) => {
    const raw = params[key];
    if (raw === undefined || raw === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return raw
      .split("/")
      .map((segment) => {
        if (segment === "." || segment === "..") {
          throw new Error(`Path traversal segment rejected for parameter: ${key}`);
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const root = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
  const url = new URL(`${root}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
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

export class AnalyticsDataClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  async request<T>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<T> {
    const path = expandPath(pathTemplate, options.pathParams ?? {});
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        }
        if (response.ok) {
          if (typeof parsed === "string") {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
          }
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

  /** Gets configuration metadata about a specific audience export (GET /v1beta/{name}). */
  getAudienceExport(name: string, query: QueryParams = {}): Promise<AudienceExport> {
    return this.request<AudienceExport>("GET", "/v1beta/{name}", { pathParams: { name }, query });
  }

  /** Retrieves an audience export of users (POST /v1beta/{name}:query). */
  queryAudienceExport(
    name: string,
    body: QueryAudienceExportRequest,
    query: QueryParams = {}
  ): Promise<QueryAudienceExportResponse> {
    return this.request<QueryAudienceExportResponse>("POST", "/v1beta/{name}:query", {
      pathParams: { name },
      query,
      body,
    });
  }

  /** Lists all audience exports for a property (GET /v1beta/{parent}/audienceExports). */
  listAudienceExports(
    parent: string,
    params: ListAudienceExportsParams = {},
    query: QueryParams = {}
  ): Promise<ListAudienceExportsResponse> {
    return this.request<ListAudienceExportsResponse>("GET", "/v1beta/{parent}/audienceExports", {
      pathParams: { parent },
      query: { ...query, pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** Creates an audience export for later retrieval (POST /v1beta/{parent}/audienceExports). */
  createAudienceExport(parent: string, body: AudienceExport, query: QueryParams = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta/{parent}/audienceExports", {
      pathParams: { parent },
      query,
      body,
    });
  }

  /** Returns multiple pivot reports in a batch (POST /v1beta/{property}:batchRunPivotReports). */
  batchRunPivotReports(
    property: string,
    body: BatchRunPivotReportsRequest,
    query: QueryParams = {}
  ): Promise<BatchRunPivotReportsResponse> {
    return this.request<BatchRunPivotReportsResponse>("POST", "/v1beta/{property}:batchRunPivotReports", {
      pathParams: { property },
      query,
      body,
    });
  }

  /** Returns multiple reports in a batch (POST /v1beta/{property}:batchRunReports). */
  batchRunReports(
    property: string,
    body: BatchRunReportsRequest,
    query: QueryParams = {}
  ): Promise<BatchRunReportsResponse> {
    return this.request<BatchRunReportsResponse>("POST", "/v1beta/{property}:batchRunReports", {
      pathParams: { property },
      query,
      body,
    });
  }

  /** Lists dimensions and metrics compatible with a report request (POST /v1beta/{property}:checkCompatibility). */
  checkCompatibility(
    property: string,
    body: CheckCompatibilityRequest,
    query: QueryParams = {}
  ): Promise<CheckCompatibilityResponse> {
    return this.request<CheckCompatibilityResponse>("POST", "/v1beta/{property}:checkCompatibility", {
      pathParams: { property },
      query,
      body,
    });
  }

  /** Returns a customized pivot report of event data (POST /v1beta/{property}:runPivotReport). */
  runPivotReport(
    property: string,
    body: RunPivotReportRequest,
    query: QueryParams = {}
  ): Promise<RunPivotReportResponse> {
    return this.request<RunPivotReportResponse>("POST", "/v1beta/{property}:runPivotReport", {
      pathParams: { property },
      query,
      body,
    });
  }

  /** Returns a customized report of realtime event data (POST /v1beta/{property}:runRealtimeReport). */
  runRealtimeReport(
    property: string,
    body: RunRealtimeReportRequest,
    query: QueryParams = {}
  ): Promise<RunRealtimeReportResponse> {
    return this.request<RunRealtimeReportResponse>("POST", "/v1beta/{property}:runRealtimeReport", {
      pathParams: { property },
      query,
      body,
    });
  }

  /** Returns a customized report of event data (POST /v1beta/{property}:runReport). */
  runReport(property: string, body: RunReportRequest, query: QueryParams = {}): Promise<RunReportResponse> {
    return this.request<RunReportResponse>("POST", "/v1beta/{property}:runReport", {
      pathParams: { property },
      query,
      body,
    });
  }
}

export function createClient(options: ClientOptions = {}): AnalyticsDataClient {
  return new AnalyticsDataClient(options);
}
