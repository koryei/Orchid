/**
 * Zero-dependency TypeScript SDK for the Google Search Console API
 * (`apisguru-apis-googleapis.com-searchconsole-v1-openapi`).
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
    method: "POST",
    path: "/v1/urlInspection/index:inspect",
    operationId: "searchconsole.urlInspection.index.inspect",
  },
  {
    method: "POST",
    path: "/v1/urlTestingTools/mobileFriendlyTest:run",
    operationId: "searchconsole.urlTestingTools.mobileFriendlyTest.run",
  },
  { method: "GET", path: "/webmasters/v3/sites", operationId: "webmasters.sites.list" },
  { method: "DELETE", path: "/webmasters/v3/sites/{siteUrl}", operationId: "webmasters.sites.delete" },
  { method: "GET", path: "/webmasters/v3/sites/{siteUrl}", operationId: "webmasters.sites.get" },
  { method: "PUT", path: "/webmasters/v3/sites/{siteUrl}", operationId: "webmasters.sites.add" },
  {
    method: "POST",
    path: "/webmasters/v3/sites/{siteUrl}/searchAnalytics/query",
    operationId: "webmasters.searchanalytics.query",
  },
  {
    method: "GET",
    path: "/webmasters/v3/sites/{siteUrl}/sitemaps",
    operationId: "webmasters.sitemaps.list",
  },
  {
    method: "DELETE",
    path: "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
    operationId: "webmasters.sitemaps.delete",
  },
  {
    method: "GET",
    path: "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
    operationId: "webmasters.sitemaps.get",
  },
  {
    method: "PUT",
    path: "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
    operationId: "webmasters.sitemaps.submit",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Permission level a user holds for a Search Console property. */
export type SitePermissionLevel =
  | "SITE_PERMISSION_LEVEL_UNSPECIFIED"
  | "SITE_OWNER"
  | "SITE_FULL_USER"
  | "SITE_RESTRICTED_USER"
  | "SITE_UNVERIFIED_USER";

/** High level verdict about an inspected URL. */
export type Verdict = "VERDICT_UNSPECIFIED" | "PASS" | "PARTIAL" | "FAIL" | "NEUTRAL";

/** Contains permission level information about a Search Console site. */
export interface WmxSite {
  readonly permissionLevel?: SitePermissionLevel;
  readonly siteUrl?: string;
}

/** Information about one content type inside a sitemap. */
export interface WmxSitemapContent {
  readonly indexed?: string;
  readonly submitted?: string;
  readonly type?: string;
}

/** Detailed information about a submitted sitemap. */
export interface WmxSitemap {
  readonly contents?: readonly WmxSitemapContent[];
  readonly errors?: string;
  readonly isPending?: boolean;
  readonly isSitemapsIndex?: boolean;
  readonly lastDownloaded?: string;
  readonly lastSubmitted?: string;
  readonly path?: string;
  readonly type?: string;
  readonly warnings?: string;
}

/** List of sites with access level information. */
export interface SitesListResponse {
  readonly siteEntry?: readonly WmxSite[];
}

/** List of sitemaps. */
export interface SitemapsListResponse {
  readonly sitemap?: readonly WmxSitemap[];
}

/** One row of aggregated search analytics metrics. */
export interface ApiDataRow {
  readonly clicks?: number;
  readonly ctr?: number;
  readonly impressions?: number;
  readonly keys?: readonly string[];
  readonly position?: number;
}

/** A single filter test applied to each row of the data set. */
export interface ApiDimensionFilter {
  readonly dimension?: "QUERY" | "PAGE" | "COUNTRY" | "DEVICE" | "SEARCH_APPEARANCE";
  readonly expression?: string;
  readonly operator?:
    | "EQUALS"
    | "NOT_EQUALS"
    | "CONTAINS"
    | "NOT_CONTAINS"
    | "INCLUDING_REGEX"
    | "EXCLUDING_REGEX";
}

/** A group of dimension filters that are AND'ed together. */
export interface ApiDimensionFilterGroup {
  readonly filters?: readonly ApiDimensionFilter[];
  readonly groupType?: "AND";
}

/** Search analytics query payload. */
export interface SearchAnalyticsQueryRequest {
  readonly aggregationType?: "AUTO" | "BY_PROPERTY" | "BY_PAGE" | "BY_NEWS_SHOWCASE_PANEL";
  readonly dataState?: "DATA_STATE_UNSPECIFIED" | "FINAL" | "ALL";
  readonly dimensionFilterGroups?: readonly ApiDimensionFilterGroup[];
  readonly dimensions?: readonly ("DATE" | "QUERY" | "PAGE" | "COUNTRY" | "DEVICE" | "SEARCH_APPEARANCE")[];
  readonly endDate?: string;
  readonly rowLimit?: number;
  readonly searchType?: "WEB" | "IMAGE" | "VIDEO" | "NEWS" | "DISCOVER" | "GOOGLE_NEWS";
  readonly startDate?: string;
  readonly startRow?: number;
  readonly type?: "WEB" | "IMAGE" | "VIDEO" | "NEWS" | "DISCOVER" | "GOOGLE_NEWS";
}

/** Search analytics response rows. */
export interface SearchAnalyticsQueryResponse {
  readonly responseAggregationType?: "AUTO" | "BY_PROPERTY" | "BY_PAGE" | "BY_NEWS_SHOWCASE_PANEL";
  readonly rows?: readonly ApiDataRow[];
}

/** Index inspection request payload. */
export interface InspectUrlIndexRequest {
  readonly inspectionUrl?: string;
  readonly languageCode?: string;
  readonly siteUrl?: string;
}

/** One AMP issue detected on an inspected URL. */
export interface AmpIssue {
  readonly issueMessage?: string;
  readonly severity?: "SEVERITY_UNSPECIFIED" | "WARNING" | "ERROR";
}

/** AMP inspection result of the live page or the indexed page. */
export interface AmpInspectionResult {
  readonly ampIndexStatusVerdict?: Verdict;
  readonly ampUrl?: string;
  readonly indexingState?: string;
  readonly issues?: readonly AmpIssue[];
  readonly lastCrawlTime?: string;
  readonly pageFetchState?: string;
  readonly robotsTxtState?: string;
  readonly verdict?: Verdict;
}

/** Index status inspection result. */
export interface IndexStatusInspectionResult {
  readonly coverageState?: string;
  readonly crawledAs?: "CRAWLING_USER_AGENT_UNSPECIFIED" | "DESKTOP" | "MOBILE";
  readonly googleCanonical?: string;
  readonly indexingState?: string;
  readonly lastCrawlTime?: string;
  readonly pageFetchState?: string;
  readonly referringUrls?: readonly string[];
  readonly robotsTxtState?: string;
  readonly sitemap?: readonly string[];
  readonly userCanonical?: string;
  readonly verdict?: Verdict;
}

/** Mobile usability issue detected on an inspected URL. */
export interface MobileUsabilityIssue {
  readonly issueType?: string;
  readonly message?: string;
  readonly severity?: "SEVERITY_UNSPECIFIED" | "WARNING" | "ERROR";
}

/** Mobile usability inspection result. */
export interface MobileUsabilityInspectionResult {
  readonly issues?: readonly MobileUsabilityIssue[];
  readonly verdict?: Verdict;
}

/** Severity and status of a single rich result issue. */
export interface RichResultsIssue {
  readonly issueMessage?: string;
  readonly severity?: "SEVERITY_UNSPECIFIED" | "WARNING" | "ERROR";
}

/** Rich result items grouped by type. */
export interface DetectedItems {
  readonly items?: readonly { readonly issues?: readonly RichResultsIssue[]; readonly name?: string }[];
  readonly richResultType?: string;
}

/** Rich results inspection result. */
export interface RichResultsInspectionResult {
  readonly detectedItems?: readonly DetectedItems[];
  readonly verdict?: Verdict;
}

/** URL inspection result, including every inspection analysis. */
export interface UrlInspectionResult {
  readonly ampResult?: AmpInspectionResult;
  readonly indexStatusResult?: IndexStatusInspectionResult;
  readonly inspectionResultLink?: string;
  readonly mobileUsabilityResult?: MobileUsabilityInspectionResult;
  readonly richResultsResult?: RichResultsInspectionResult;
}

/** Index inspection response envelope. */
export interface InspectUrlIndexResponse {
  readonly inspectionResult?: UrlInspectionResult;
}

/** Mobile-friendly test request payload. */
export interface RunMobileFriendlyTestRequest {
  readonly requestScreenshot?: boolean;
  readonly url?: string;
}

/** Mobile-friendly issue. */
export interface MobileFriendlyIssue {
  readonly rule?: string;
}

/** Information about a blocked resource. */
export interface BlockedResource {
  readonly url?: string;
}

/** Information about a resource with an issue. */
export interface ResourceIssue {
  readonly blockedResource?: BlockedResource;
}

/** Final state of a mobile-friendly test. */
export interface TestStatus {
  readonly details?: string;
  readonly status?: "TEST_STATUS_UNSPECIFIED" | "COMPLETE" | "INTERNAL_ERROR" | "PAGE_UNREACHABLE";
}

/** Screenshot data returned by the mobile-friendly test. */
export interface Image {
  readonly data?: string;
  readonly mimeType?: string;
}

/** Mobile-friendly test response. */
export interface RunMobileFriendlyTestResponse {
  readonly mobileFriendliness?: string;
  readonly mobileFriendlyIssues?: readonly MobileFriendlyIssue[];
  readonly resourceIssues?: readonly ResourceIssue[];
  readonly screenshot?: Image;
  readonly testStatus?: TestStatus;
}

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly error?: {
    readonly code?: number;
    readonly message?: string;
    readonly status?: string;
  };
}

/** Google discovery-style global query parameters accepted by every call. */
export interface CommonParams {
  /** `$.xgafv` — V1 error format. */
  xgafv?: "1" | "2";
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://searchconsole.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Google Search Console API.
 *
 * @example
 * const client = new OrchidClient();
 * const sites = await client.sitesList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, escaping path values. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let relative = path.startsWith("/") ? path : `/${path}`;
    for (const [name, value] of Object.entries(pathParams)) {
      relative = relative.split(`{${name}}`).join(encodeURIComponent(value));
    }
    if (relative.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1/urlInspection/index:inspect` — inspect a URL in Google's index. */
  async urlInspectionInspect(
    body: InspectUrlIndexRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<InspectUrlIndexResponse> {
    return this.request<InspectUrlIndexResponse>(
      "POST",
      "/v1/urlInspection/index:inspect",
      {},
      commonQuery(params),
      body,
      options
    );
  }

  /** `POST /v1/urlTestingTools/mobileFriendlyTest:run` — run the mobile-friendly test. */
  async mobileFriendlyTestRun(
    body: RunMobileFriendlyTestRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<RunMobileFriendlyTestResponse> {
    return this.request<RunMobileFriendlyTestResponse>(
      "POST",
      "/v1/urlTestingTools/mobileFriendlyTest:run",
      {},
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /webmasters/v3/sites` — list the user's Search Console sites. */
  async sitesList(
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SitesListResponse> {
    return this.request<SitesListResponse>(
      "GET",
      "/webmasters/v3/sites",
      {},
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /webmasters/v3/sites/{siteUrl}` — retrieve information about one site. */
  async sitesGet(
    siteUrl: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<WmxSite> {
    return this.request<WmxSite>(
      "GET",
      "/webmasters/v3/sites/{siteUrl}",
      { siteUrl },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /webmasters/v3/sites/{siteUrl}` — remove a site from the user's set. */
  async sitesDelete(
    siteUrl: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/webmasters/v3/sites/{siteUrl}",
      { siteUrl },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `PUT /webmasters/v3/sites/{siteUrl}` — add a site to the user's set. */
  async sitesAdd(
    siteUrl: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/webmasters/v3/sites/{siteUrl}",
      { siteUrl },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `POST /webmasters/v3/sites/{siteUrl}/searchAnalytics/query` — query search analytics. */
  async searchAnalyticsQuery(
    siteUrl: string,
    body: SearchAnalyticsQueryRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SearchAnalyticsQueryResponse> {
    return this.request<SearchAnalyticsQueryResponse>(
      "POST",
      "/webmasters/v3/sites/{siteUrl}/searchAnalytics/query",
      { siteUrl },
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /webmasters/v3/sites/{siteUrl}/sitemaps` — list submitted sitemaps. */
  async sitemapsList(
    siteUrl: string,
    query: { sitemapIndex?: string } = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SitemapsListResponse> {
    return this.request<SitemapsListResponse>(
      "GET",
      "/webmasters/v3/sites/{siteUrl}/sitemaps",
      { siteUrl },
      { ...commonQuery(params), sitemapIndex: query.sitemapIndex },
      undefined,
      options
    );
  }

  /** `GET /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}` — retrieve one sitemap. */
  async sitemapsGet(
    siteUrl: string,
    feedpath: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<WmxSitemap> {
    return this.request<WmxSitemap>(
      "GET",
      "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      { siteUrl, feedpath },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}` — delete one sitemap. */
  async sitemapsDelete(
    siteUrl: string,
    feedpath: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      { siteUrl, feedpath },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `PUT /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}` — submit one sitemap. */
  async sitemapsSubmit(
    siteUrl: string,
    feedpath: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      { siteUrl, feedpath },
      commonQuery(params),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
