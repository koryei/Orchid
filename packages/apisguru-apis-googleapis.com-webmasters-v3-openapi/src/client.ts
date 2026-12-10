/**
 * Zero-dependency TypeScript SDK for the Google Search Console API
 * (`apisguru-apis-googleapis.com-webmasters-v3-openapi`).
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
  { method: "GET", path: "/sites", operationId: "webmasters.sites.list" },
  { method: "DELETE", path: "/sites/{siteUrl}", operationId: "webmasters.sites.delete" },
  { method: "GET", path: "/sites/{siteUrl}", operationId: "webmasters.sites.get" },
  { method: "PUT", path: "/sites/{siteUrl}", operationId: "webmasters.sites.add" },
  {
    method: "POST",
    path: "/sites/{siteUrl}/searchAnalytics/query",
    operationId: "webmasters.searchanalytics.query",
  },
  { method: "GET", path: "/sites/{siteUrl}/sitemaps", operationId: "webmasters.sitemaps.list" },
  {
    method: "DELETE",
    path: "/sites/{siteUrl}/sitemaps/{feedpath}",
    operationId: "webmasters.sitemaps.delete",
  },
  {
    method: "GET",
    path: "/sites/{siteUrl}/sitemaps/{feedpath}",
    operationId: "webmasters.sitemaps.get",
  },
  {
    method: "PUT",
    path: "/sites/{siteUrl}/sitemaps/{feedpath}",
    operationId: "webmasters.sitemaps.submit",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Google-standard query parameters shared by every operation. */
export interface CommonParams {
  /** Data format for the response (only `json` is supported by the API). */
  alt?: "json";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string identifying a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated quota identifier; prefer `quotaUser`. */
  userIp?: string;
}

/** Permission level information about a Search Console site. */
export interface WmxSite {
  permissionLevel?: string;
  siteUrl?: string;
}

/** One content type described inside a sitemap. */
export interface WmxSitemapContent {
  indexed?: string;
  submitted?: string;
  type?: string;
}

/** Detailed information about a submitted sitemap. */
export interface WmxSitemap {
  contents?: WmxSitemapContent[];
  errors?: string;
  isPending?: boolean;
  isSitemapsIndex?: boolean;
  lastDownloaded?: string;
  lastSubmitted?: string;
  path?: string;
  type?: string;
  warnings?: string;
}

/** Response of `GET /sites`. */
export interface SitesListResponse {
  siteEntry?: WmxSite[];
}

/** Response of `GET /sites/{siteUrl}/sitemaps`. */
export interface SitemapsListResponse {
  sitemap?: WmxSitemap[];
}

/** One result row of a search analytics query. */
export interface ApiDataRow {
  clicks?: number;
  ctr?: number;
  impressions?: number;
  keys?: string[];
  position?: number;
}

/** A single dimension filter. */
export interface ApiDimensionFilter {
  dimension?: string;
  expression?: string;
  operator?: string;
}

/** A group of dimension filters combined with AND/OR semantics. */
export interface ApiDimensionFilterGroup {
  filters?: ApiDimensionFilter[];
  groupType?: string;
}

/** Request body of `POST /sites/{siteUrl}/searchAnalytics/query`. */
export interface SearchAnalyticsQueryRequest {
  aggregationType?: string;
  dataState?: string;
  dimensionFilterGroups?: ApiDimensionFilterGroup[];
  dimensions?: string[];
  endDate?: string;
  rowLimit?: number;
  searchType?: string;
  startDate?: string;
  startRow?: number;
}

/** Response of `POST /sites/{siteUrl}/searchAnalytics/query`. */
export interface SearchAnalyticsQueryResponse {
  responseAggregationType?: string;
  rows?: ApiDataRow[];
}

/** Parameters of `GET /sites/{siteUrl}/sitemaps`. */
export interface SitemapsListParams extends CommonParams {
  /** A URL of a site's sitemap index file. */
  sitemapIndex?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as a bearer header. */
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/webmasters/v3";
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
 * Typed client for the Google Search Console API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const sites = await client.listSites();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL, substituting path parameters and query values. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    let resolved = path;
    for (const [name, value] of Object.entries(pathParams)) {
      resolved = resolved.split(`{${name}}`).join(encodeURIComponent(value));
    }
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /sites` — lists the user's Search Console sites. */
  async listSites(params: CommonParams = {}, options: RequestOptions = {}): Promise<SitesListResponse> {
    return this.request<SitesListResponse>("GET", "/sites", {}, this.commonQuery(params), options);
  }

  /** `GET /sites/{siteUrl}` — retrieves information about a specific site. */
  async getSite(
    siteUrl: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<WmxSite> {
    return this.request<WmxSite>(
      "GET",
      "/sites/{siteUrl}",
      { siteUrl },
      this.commonQuery(params),
      options
    );
  }

  /** `PUT /sites/{siteUrl}` — adds a site to the user's Search Console sites. */
  async addSite(
    siteUrl: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      "/sites/{siteUrl}",
      { siteUrl },
      this.commonQuery(params),
      options
    );
  }

  /** `DELETE /sites/{siteUrl}` — removes a site from the user's sites. */
  async deleteSite(
    siteUrl: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/sites/{siteUrl}",
      { siteUrl },
      this.commonQuery(params),
      options
    );
  }

  /** `POST /sites/{siteUrl}/searchAnalytics/query` — queries Search Analytics data. */
  async querySearchAnalytics(
    siteUrl: string,
    body: SearchAnalyticsQueryRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SearchAnalyticsQueryResponse> {
    return this.request<SearchAnalyticsQueryResponse>(
      "POST",
      "/sites/{siteUrl}/searchAnalytics/query",
      { siteUrl },
      this.commonQuery(params),
      options,
      body
    );
  }

  /** `GET /sites/{siteUrl}/sitemaps` — lists submitted sitemaps for a site. */
  async listSitemaps(
    siteUrl: string,
    params: SitemapsListParams = {},
    options: RequestOptions = {}
  ): Promise<SitemapsListResponse> {
    const query = this.commonQuery(params);
    query.sitemapIndex = params.sitemapIndex;
    return this.request<SitemapsListResponse>(
      "GET",
      "/sites/{siteUrl}/sitemaps",
      { siteUrl },
      query,
      options
    );
  }

  /** `GET /sites/{siteUrl}/sitemaps/{feedpath}` — retrieves a specific sitemap. */
  async getSitemap(
    siteUrl: string,
    feedpath: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<WmxSitemap> {
    return this.request<WmxSitemap>(
      "GET",
      "/sites/{siteUrl}/sitemaps/{feedpath}",
      { siteUrl, feedpath },
      this.commonQuery(params),
      options
    );
  }

  /** `PUT /sites/{siteUrl}/sitemaps/{feedpath}` — submits a sitemap for a site. */
  async submitSitemap(
    siteUrl: string,
    feedpath: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      "/sites/{siteUrl}/sitemaps/{feedpath}",
      { siteUrl, feedpath },
      this.commonQuery(params),
      options
    );
  }

  /** `DELETE /sites/{siteUrl}/sitemaps/{feedpath}` — deletes a sitemap. */
  async deleteSitemap(
    siteUrl: string,
    feedpath: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/sites/{siteUrl}/sitemaps/{feedpath}",
      { siteUrl, feedpath },
      this.commonQuery(params),
      options
    );
  }

  private commonQuery(params: CommonParams): Record<string, QueryValue> {
    return {
      alt: params.alt,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      userIp: params.userIp,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      }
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
