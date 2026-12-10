/**
 * Zero-dependency TypeScript SDK for the Search Ads 360 (DoubleClick Search) API v2.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} declares every operation with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Scalar values accepted on the wire as path or query parameters. */
export type ParamValue = string | number | boolean;

/** Query parameter bag sent with a request. */
export type QueryParams = Record<string, ParamValue | undefined>;

/** Configuration for {@link DoubleClickSearchClient}. */
export interface DoubleClickSearchClientOptions {
  /** API root, defaults to `https://doubleclicksearch.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  accessToken?: string;
  /** Async access token supplier, invoked before every request (refresh-friendly). */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
  /** API key sent as the `X-Goog-Api-Key` header when no OAuth token is set. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values for `{placeholder}` segments of the path template. */
  pathParams?: Record<string, ParamValue>;
  /** Query parameters; `undefined` values are omitted. */
  query?: QueryParams;
  /** JSON body (serialized automatically) or a raw `BodyInit`. */
  body?: unknown;
  /** Headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DoubleClickSearchError extends Error {
  /** HTTP status, or `0` for a transport failure. */
  readonly status: number;
  /** Parsed response body (JSON when possible, raw text otherwise). */
  readonly body: unknown;
  /** Server-suggested delay before retrying, when present. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DoubleClickSearchError";
    this.status = status;
    this.body = body;
  }
}

/** A single conversion tracked by Search Ads 360. */
export interface Conversion {
  adGroupId?: string;
  adId?: string;
  adUserDataConsent?: "UNKNOWN" | "GRANTED" | "DENIED";
  advertiserId?: string;
  agencyId?: string;
  attributionModel?: string;
  campaignId?: string;
  channel?: string;
  clickId?: string;
  conversionId?: string;
  conversionModifiedTimestamp?: string;
  conversionTimestamp?: string;
  countMillis?: string;
  criterionId?: string;
  currencyCode?: string;
  customDimension?: CustomDimension[];
  customMetric?: CustomMetric[];
  customerId?: string;
  deviceType?: string;
  dsConversionId?: string;
  engineAccountId?: string;
  floodlightOrderId?: string;
  inventoryAccountId?: string;
  productCountry?: string;
  productGroupId?: string;
  productId?: string;
  productLanguage?: string;
  quantityMillis?: string;
  revenueMicros?: string;
  segmentationId?: string;
  segmentationName?: string;
  segmentationType?: string;
  state?: string;
  storeId?: string;
  type?: string;
}

/** A custom dimension attached to a conversion. */
export interface CustomDimension {
  name?: string;
  value?: string;
}

/** A custom metric attached to a conversion. */
export interface CustomMetric {
  name?: string;
  value?: number;
}

/** A list of conversions, used as both request and response payload. */
export interface ConversionList {
  conversion?: Conversion[];
  kind?: string;
}

/** Availability data relevant to Search Ads 360. */
export interface Availability {
  advertiserId?: string;
  agencyId?: string;
  availabilityTimestamp?: string;
  customerId?: string;
  segmentationId?: string;
  segmentationName?: string;
  segmentationType?: string;
}

/** Request to update the availability of floodlight activities. */
export interface UpdateAvailabilityRequest {
  availabilities?: Availability[];
}

/** Response of an availability update. */
export interface UpdateAvailabilityResponse {
  availabilities?: Availability[];
}

/** CSV payload of legacy-to-new Search Ads 360 ID mappings. */
export interface IdMappingFile {
  [key: string]: unknown;
}

/** A saved column definition. */
export interface SavedColumn {
  kind?: string;
  savedColumnName?: string;
  type?: string;
}

/** A list of saved columns available to an advertiser. */
export interface SavedColumnList {
  items?: SavedColumn[];
  kind?: string;
}

/** Column selector for report requests. */
export interface ReportApiColumnSpec {
  columnName?: string;
  customDimensionName?: string;
  customMetricName?: string;
  endDate?: string;
  groupByColumn?: boolean;
  headerText?: string;
  platformSource?: string;
  productReportPerspective?: string;
  savedColumnName?: string;
  startDate?: string;
}

/** A filter applied to a report column. */
export interface ReportFilter {
  column?: ReportApiColumnSpec;
  operator?: string;
  values?: unknown[];
}

/** An ordering applied to a report column. */
export interface ReportOrderBy {
  column?: ReportApiColumnSpec;
  sortOrder?: string;
}

/** Entity scope of a report. */
export interface ReportScope {
  adGroupId?: string;
  adId?: string;
  advertiserId?: string;
  agencyId?: string;
  campaignId?: string;
  engineAccountId?: string;
  keywordId?: string;
}

/** Time range restriction for report metrics. */
export interface ReportTimeRange {
  changedAttributesSinceTimestamp?: string;
  changedMetricsSinceTimestamp?: string;
  endDate?: string;
  startDate?: string;
}

/** A request object used to create a Search Ads 360 report. */
export interface ReportRequest {
  columns?: ReportApiColumnSpec[];
  downloadFormat?: string;
  filters?: ReportFilter[];
  includeDeletedEntities?: boolean;
  includeRemovedEntities?: boolean;
  maxRowsPerFile?: number;
  orderBy?: ReportOrderBy[];
  reportScope?: ReportScope;
  reportType?: string;
  rowCount?: number;
  startRow?: number;
  statisticsCurrency?: string;
  timeRange?: ReportTimeRange;
  verifySingleTimeZone?: boolean;
}

/** A generated report file reference. */
export interface ReportFile {
  byteCount?: string;
  url?: string;
}

/** A single row of a synchronous report. */
export interface ReportRow {
  [column: string]: unknown;
}

/** A Search Ads 360 report: request, metadata and generated rows or files. */
export interface Report {
  files?: ReportFile[];
  id?: string;
  isReportReady?: boolean;
  kind?: string;
  request?: ReportRequest;
  rowCount?: number;
  rows?: ReportRow[];
  statisticsCurrencyCode?: string;
  statisticsTimeZone?: string;
}

/** Query parameters shared by every operation (Google common parameters). */
export interface CommonParameters {
  dollarXgafv?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Parameters for `doubleclicksearch.conversion.get`. */
export interface ConversionGetParams extends CommonParameters {
  /** Numeric ID of the agency. */
  agencyId: string;
  /** Numeric ID of the advertiser. */
  advertiserId: string;
  /** Numeric ID of the engine account. */
  engineAccountId: string;
  /** Last date (inclusive) on which to retrieve conversions, `yyyymmdd`. */
  endDate: number;
  /** The number of conversions to return per call (1-1000). */
  rowCount: number;
  /** First date (inclusive) on which to retrieve conversions, `yyyymmdd`. */
  startDate: number;
  /** The 0-based starting index for retrieving conversions results. */
  startRow: number;
  /** Numeric ID of the ad group. */
  adGroupId?: string;
  /** Numeric ID of the ad. */
  adId?: string;
  /** Numeric ID of the campaign. */
  campaignId?: string;
  /** Numeric ID of the criterion. */
  criterionId?: string;
  /** Customer ID of a client account in the new Search Ads 360 experience. */
  customerId?: string;
}

/** Parameters for `doubleclicksearch.conversion.getByCustomerId`. */
export interface ConversionGetByCustomerIdParams extends CommonParameters {
  /** Customer ID of a client account in the new Search Ads 360 experience. */
  customerId: string;
  /** Last date (inclusive) on which to retrieve conversions, `yyyymmdd`. */
  endDate: number;
  /** The number of conversions to return per call (1-1000). */
  rowCount: number;
  /** First date (inclusive) on which to retrieve conversions, `yyyymmdd`. */
  startDate: number;
  /** The 0-based starting index for retrieving conversions results. */
  startRow: number;
  /** Numeric ID of the ad group. */
  adGroupId?: string;
  /** Numeric ID of the ad. */
  adId?: string;
  /** Numeric ID of the advertiser. */
  advertiserId?: string;
  /** Numeric ID of the agency. */
  agencyId?: string;
  /** Numeric ID of the campaign. */
  campaignId?: string;
  /** Numeric ID of the criterion. */
  criterionId?: string;
  /** Numeric ID of the engine account. */
  engineAccountId?: string;
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://doubleclicksearch.googleapis.com";

/** Rejects header values that would split the header (CRLF injection). */
function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/** Encodes a single path segment, rejecting traversal and separator input. */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Narrows an untrusted value to a wire-scalar parameter. */
function isParamValue(value: unknown): value is ParamValue {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, ParamValue>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/** Parses a response body as JSON, falling back to the raw text. */
function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof DoubleClickSearchError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Splits a flat parameter bag into path parameters and query parameters.
 * `dollarXgafv` is mapped onto its wire name `$.xgafv`.
 */
export function splitParams(
  params: Record<string, unknown>,
  pathNames: readonly string[]
): { pathParams: Record<string, ParamValue>; query: QueryParams } {
  const pathParams: Record<string, ParamValue> = {};
  const query: QueryParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (!isParamValue(value)) continue;
    if (pathNames.includes(key)) {
      pathParams[key] = value;
    } else {
      query[key === "dollarXgafv" ? "$.xgafv" : key] = value;
    }
  }
  return { pathParams, query };
}

/** Maps a {@link CommonParameters} bag onto the wire query parameter names. */
export function commonQuery(params: CommonParameters): QueryParams {
  const out: QueryParams = {};
  const set = (key: string, value: ParamValue | undefined): void => {
    if (value !== undefined) {
      out[key] = value;
    }
  };
  set("$.xgafv", params.dollarXgafv);
  set("access_token", params.access_token);
  set("alt", params.alt);
  set("callback", params.callback);
  set("fields", params.fields);
  set("key", params.key);
  set("oauth_token", params.oauth_token);
  set("prettyPrint", params.prettyPrint);
  set("quotaUser", params.quotaUser);
  set("upload_protocol", params.upload_protocol);
  set("uploadType", params.uploadType);
  return out;
}

/** Typed client for the Search Ads 360 (DoubleClick Search) API v2. */
export class DoubleClickSearchClient {
  readonly baseUrl: string;
  private readonly accessToken?: string;
  private readonly getAccessToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DoubleClickSearchClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof DoubleClickSearchError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.accessToken ?? (this.getAccessToken ? await this.getAccessToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    } else if (this.apiKey) {
      headers.set("X-Goog-Api-Key", rejectHeaderInjection(this.apiKey));
    }
    const payload = this.encodeBody(opts.body, headers);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new DoubleClickSearchError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Serializes a request body, passing raw `BodyInit` values through untouched. */
  private encodeBody(body: unknown, headers: Headers): BodyInit | undefined {
    if (body === undefined) {
      return undefined;
    }
    if (typeof body === "string") {
      return body;
    }
    if (body instanceof URLSearchParams || body instanceof FormData || body instanceof Blob) {
      return body;
    }
    if (body instanceof ArrayBuffer) {
      return body;
    }
    if (ArrayBuffer.isView(body)) {
      const copy = new Uint8Array(body.byteLength);
      copy.set(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
      return copy;
    }
    headers.set("Content-Type", "application/json");
    return JSON.stringify(body);
  }

  // ---- conversion ---------------------------------------------------------

  /** Retrieves a list of conversions from an engine account. */
  getConversions(params: ConversionGetParams): Promise<ConversionList> {
    const { pathParams, query } = splitParams({ ...params }, ["agencyId", "advertiserId", "engineAccountId"]);
    return this.request<ConversionList>(
      "GET",
      "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/engine/{engineAccountId}/conversion",
      { pathParams, query }
    );
  }

  /** Retrieves a list of conversions scoped to a customer ID. */
  getConversionsByCustomerId(params: ConversionGetByCustomerIdParams): Promise<ConversionList> {
    const { pathParams, query } = splitParams({ ...params }, ["customerId"]);
    return this.request<ConversionList>("GET", "/doubleclicksearch/v2/customer/{customerId}/conversion", {
      pathParams,
      query,
    });
  }

  /** Inserts a batch of new conversions. */
  insertConversions(body: ConversionList, params: CommonParameters = {}): Promise<ConversionList> {
    return this.request<ConversionList>("POST", "/doubleclicksearch/v2/conversion", {
      body,
      query: commonQuery(params),
    });
  }

  /** Updates a batch of conversions. */
  updateConversions(body: ConversionList, params: CommonParameters = {}): Promise<ConversionList> {
    return this.request<ConversionList>("PUT", "/doubleclicksearch/v2/conversion", {
      body,
      query: commonQuery(params),
    });
  }

  /** Updates the availabilities of a batch of floodlight activities. */
  updateAvailability(
    body: UpdateAvailabilityRequest,
    params: CommonParameters = {}
  ): Promise<UpdateAvailabilityResponse> {
    return this.request<UpdateAvailabilityResponse>("POST", "/doubleclicksearch/v2/conversion/updateAvailability", {
      body,
      query: commonQuery(params),
    });
  }

  // ---- reports ------------------------------------------------------------

  /** Inserts a report request into the reporting system. */
  requestReport(body: ReportRequest, params: CommonParameters = {}): Promise<Report> {
    return this.request<Report>("POST", "/doubleclicksearch/v2/reports", { body, query: commonQuery(params) });
  }

  /** Generates and returns a report immediately. */
  generateReport(body: ReportRequest, params: CommonParameters = {}): Promise<Report> {
    return this.request<Report>("POST", "/doubleclicksearch/v2/reports/generate", {
      body,
      query: commonQuery(params),
    });
  }

  /** Polls for the status of a report request. */
  getReport(reportId: string, params: CommonParameters = {}): Promise<Report> {
    return this.request<Report>("GET", "/doubleclicksearch/v2/reports/{reportId}", {
      pathParams: { reportId },
      query: commonQuery(params),
    });
  }

  /** Downloads a report file encoded in UTF-8. */
  getReportFile(reportId: string, reportFragment: number, params: CommonParameters = {}): Promise<string> {
    return this.request<string>("GET", "/doubleclicksearch/v2/reports/{reportId}/files/{reportFragment}", {
      pathParams: { reportId, reportFragment },
      query: commonQuery(params),
      headers: { Accept: "text/csv" },
    });
  }

  /** Downloads the legacy-to-new Search Ads 360 ID mapping file. */
  getIdMappingFile(agencyId: string, advertiserId: string, params: CommonParameters = {}): Promise<IdMappingFile> {
    return this.request<IdMappingFile>(
      "GET",
      "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/idmapping",
      { pathParams: { agencyId, advertiserId }, query: commonQuery(params) }
    );
  }

  // ---- savedColumns -------------------------------------------------------

  /** Retrieves the list of saved columns for an advertiser. */
  listSavedColumns(agencyId: string, advertiserId: string, params: CommonParameters = {}): Promise<SavedColumnList> {
    return this.request<SavedColumnList>(
      "GET",
      "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/savedcolumns",
      { pathParams: { agencyId, advertiserId }, query: commonQuery(params) }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/engine/{engineAccountId}/conversion",
    operationId: "doubleclicksearch.conversion.get",
  },
  {
    method: "GET",
    path: "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/idmapping",
    operationId: "doubleclicksearch.reports.getIdMappingFile",
  },
  {
    method: "GET",
    path: "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/savedcolumns",
    operationId: "doubleclicksearch.savedColumns.list",
  },
  {
    method: "POST",
    path: "/doubleclicksearch/v2/conversion",
    operationId: "doubleclicksearch.conversion.insert",
  },
  {
    method: "PUT",
    path: "/doubleclicksearch/v2/conversion",
    operationId: "doubleclicksearch.conversion.update",
  },
  {
    method: "POST",
    path: "/doubleclicksearch/v2/conversion/updateAvailability",
    operationId: "doubleclicksearch.conversion.updateAvailability",
  },
  {
    method: "GET",
    path: "/doubleclicksearch/v2/customer/{customerId}/conversion",
    operationId: "doubleclicksearch.conversion.getByCustomerId",
  },
  {
    method: "POST",
    path: "/doubleclicksearch/v2/reports",
    operationId: "doubleclicksearch.reports.request",
  },
  {
    method: "POST",
    path: "/doubleclicksearch/v2/reports/generate",
    operationId: "doubleclicksearch.reports.generate",
  },
  {
    method: "GET",
    path: "/doubleclicksearch/v2/reports/{reportId}",
    operationId: "doubleclicksearch.reports.get",
  },
  {
    method: "GET",
    path: "/doubleclicksearch/v2/reports/{reportId}/files/{reportFragment}",
    operationId: "doubleclicksearch.reports.getFile",
  },
];
