/**
 * Zero-dependency TypeScript SDK for the Highways England WebTRIS API
 * (`apisguru-apis-highwaysengland.co.uk-v1-openapi`).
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
  { method: "GET", path: "/v{version}/areas", operationId: "Areas_Get" },
  { method: "GET", path: "/v{version}/areas/{area_Ids}", operationId: "Areas_GetByIds" },
  { method: "GET", path: "/v{version}/quality/daily", operationId: "Quality_GetDailyDataQualityForSite" },
  { method: "GET", path: "/v{version}/quality/overall", operationId: "Quality_GetOverallDataQualityForSites" },
  { method: "GET", path: "/v{version}/reports/{report_type}", operationId: "Reports_Index" },
  {
    method: "GET",
    path: "/v{version}/reports/{start_date}/to/{end_date}/{report_type}",
    operationId: "Reports_IndexByDateRange",
  },
  { method: "GET", path: "/v{version}/sites", operationId: "Sites_Index" },
  { method: "GET", path: "/v{version}/sites/{site_Ids}", operationId: "Sites_GetSelected" },
  { method: "GET", path: "/v{version}/sitetypes", operationId: "SiteTypes_Index" },
  {
    method: "GET",
    path: "/v{version}/sitetypes/{siteType_Id}/sites",
    operationId: "SiteTypes_GetSitesForPublicFacingAPI",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** One geographic area managed by National Highways. */
export interface Area {
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly XLongitude?: string;
  readonly XLatitude?: string;
  readonly YLongitude?: string;
  readonly YLatitude?: string;
}

/** Envelope returned by the areas endpoints. */
export interface AreaResponse {
  readonly areas?: readonly Area[];
  readonly row_count?: number;
}

/** One daily quality record for a site. */
export interface Qualities {
  readonly Date?: string;
  readonly Quality?: number;
}

/** Envelope returned by the daily quality endpoint. */
export interface DailyQualityResponse {
  readonly Qualities?: readonly Qualities[];
  readonly row_count?: number;
}

/** Envelope returned by the overall quality endpoint. */
export interface OverallQualityResponse {
  readonly data_quality?: number;
  readonly start_date?: string;
  readonly end_date?: string;
  readonly sites?: string;
  readonly row_count?: number;
}

/** One WebTRIS site. */
export interface SiteResult {
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly Latitude?: number;
  readonly Longitude?: number;
  readonly Status?: string;
}

/** Envelope returned by the sites endpoints. */
export interface SiteResponse {
  readonly sites?: readonly SiteResult[];
  readonly row_count?: number;
}

/** One site type. */
export interface SiteType {
  readonly Id?: string;
  readonly Description?: string;
}

/** Envelope returned by the site types endpoint. */
export interface SiteTypeResponse {
  readonly sitetypes?: readonly SiteType[];
  readonly row_count?: number;
}

/** Column-oriented site payload returned for a site type layer. */
export interface Sites {
  readonly Id?: readonly string[];
  readonly SiteId?: readonly string[];
  readonly Description?: readonly string[];
  readonly Longitude?: readonly number[];
  readonly Lattitude?: readonly number[];
  readonly Active?: readonly boolean[];
}

/** Envelope returned by the site type layer endpoint. */
export interface SiteTypeLayer {
  readonly Sites?: readonly Sites[];
}

/** Generic JSON report payload (the report shape is not typed by the spec). */
export type ReportResponse = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API version path segment (the `{version}` of `/v{version}/...`), defaults to `1`. */
  version?: string;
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

/** Query parameters shared by the report endpoints. */
export interface ReportParams {
  /** Comma separated list of site ids. */
  sites: string;
  /** Start date in ddmmyyyy format (e.g. 31012016). */
  start_date: string;
  /** End date in ddmmyyyy format (e.g. 31012016). */
  end_date: string;
  /** Page offset to return. */
  page: number;
  /** Number of rows to return. */
  page_size: number;
  /** Optional report sub type id. */
  reportSubTypeId?: number;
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

const DEFAULT_BASE_URL = "https://webtris.highwaysengland.co.uk/api";
const DEFAULT_VERSION = "1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: PathValue): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(text);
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

/** Join a single id or a list of ids into the comma separated form the API expects. */
export function idList(ids: readonly PathValue[] | PathValue): string {
  return Array.isArray(ids) ? ids.map(String).join(",") : String(ids);
}

/**
 * Typed client for the Highways England WebTRIS API.
 *
 * @example
 * const client = new OrchidClient();
 * const areas = await client.areasGet();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly version: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.version = options.version ?? DEFAULT_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Copy of this client pinned to a different API version path segment. */
  withVersion(version: string): OrchidClient {
    return new OrchidClient({
      baseUrl: this.baseUrl,
      version,
      headers: { ...this.headers },
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetch: this.fetchFn,
    });
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = name === "version" ? this.version : pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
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

  /** `GET /v{version}/areas` — returns list of areas. */
  areasGet(options: RequestOptions = {}): Promise<AreaResponse> {
    return this.request<AreaResponse>("GET", "/v{version}/areas", {}, {}, options);
  }

  /** `GET /v{version}/areas/{area_Ids}` — returns details of selected area(s). */
  areasGetByIds(areaIds: readonly PathValue[] | PathValue, options: RequestOptions = {}): Promise<AreaResponse> {
    return this.request<AreaResponse>(
      "GET",
      "/v{version}/areas/{area_Ids}",
      { area_Ids: idList(areaIds) },
      {},
      options
    );
  }

  /** `GET /v{version}/quality/daily` — get site daily quality. */
  qualityGetDaily(
    siteId: PathValue,
    startDate: string,
    endDate: string,
    options: RequestOptions = {}
  ): Promise<DailyQualityResponse> {
    return this.request<DailyQualityResponse>(
      "GET",
      "/v{version}/quality/daily",
      {},
      { siteId, start_date: startDate, end_date: endDate },
      options
    );
  }

  /** `GET /v{version}/quality/overall` — get site overall quality. */
  qualityGetOverall(
    sites: readonly PathValue[] | PathValue,
    startDate: string,
    endDate: string,
    options: RequestOptions = {}
  ): Promise<OverallQualityResponse> {
    return this.request<OverallQualityResponse>(
      "GET",
      "/v{version}/quality/overall",
      {},
      { sites: idList(sites), start_date: startDate, end_date: endDate },
      options
    );
  }

  /** `GET /v{version}/reports/{report_type}` — gets the report. */
  reportsIndex(reportType: PathValue, params: ReportParams, options: RequestOptions = {}): Promise<ReportResponse> {
    return this.request<ReportResponse>(
      "GET",
      "/v{version}/reports/{report_type}",
      { report_type: reportType },
      reportQuery(params),
      options
    );
  }

  /** `GET /v{version}/reports/{start_date}/to/{end_date}/{report_type}` — gets the report. */
  reportsIndexByDateRange(
    startDate: PathValue,
    endDate: PathValue,
    reportType: PathValue,
    params: ReportParams,
    options: RequestOptions = {}
  ): Promise<ReportResponse> {
    return this.request<ReportResponse>(
      "GET",
      "/v{version}/reports/{start_date}/to/{end_date}/{report_type}",
      { start_date: startDate, end_date: endDate, report_type: reportType },
      reportQuery(params),
      options
    );
  }

  /** `GET /v{version}/sites` — get a list of sites. */
  sitesIndex(options: RequestOptions = {}): Promise<SiteResponse> {
    return this.request<SiteResponse>("GET", "/v{version}/sites", {}, {}, options);
  }

  /** `GET /v{version}/sites/{site_Ids}` — get selected sites. */
  sitesGetSelected(siteIds: readonly PathValue[] | PathValue, options: RequestOptions = {}): Promise<SiteResponse> {
    return this.request<SiteResponse>(
      "GET",
      "/v{version}/sites/{site_Ids}",
      { site_Ids: idList(siteIds) },
      {},
      options
    );
  }

  /** `GET /v{version}/sitetypes` — return list of site types. */
  siteTypesIndex(options: RequestOptions = {}): Promise<SiteTypeResponse> {
    return this.request<SiteTypeResponse>("GET", "/v{version}/sitetypes", {}, {}, options);
  }

  /** `GET /v{version}/sitetypes/{siteType_Id}/sites` — layer metadata for the site type. */
  siteTypesGetSites(siteTypeId: PathValue, options: RequestOptions = {}): Promise<SiteTypeLayer> {
    return this.request<SiteTypeLayer>(
      "GET",
      "/v{version}/sitetypes/{siteType_Id}/sites",
      { siteType_Id: siteTypeId },
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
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
}

function reportQuery(params: ReportParams): Record<string, QueryValue> {
  return {
    sites: params.sites,
    start_date: params.start_date,
    end_date: params.end_date,
    page: params.page,
    page_size: params.page_size,
    reportSubTypeId: params.reportSubTypeId,
  };
}

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
