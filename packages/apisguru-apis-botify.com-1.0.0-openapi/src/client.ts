/**
 * Zero-dependency TypeScript SDK for the Botify API
 * (`apisguru-apis-botify.com-1.0.0-openapi`).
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
  { method: "GET", path: "/analyses/{username}/{project_slug}", operationId: "getProjectAnalyses" },
  { method: "GET", path: "/analyses/{username}/{project_slug}/{analysis_slug}", operationId: "getAnalysisSummary" },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics",
    operationId: "getCrawlStatistics",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics/time",
    operationId: "getCrawlStatisticsByFrequency",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics/urls/{list_type}",
    operationId: "getCrawlStatisticsUrls",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/ganalytics/orphan_urls/{medium}/{source}",
    operationId: "getGanalyticsOrphanURLs",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/links/percentiles",
    operationId: "getLinksPercentiles",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/pagerank/lost",
    operationId: "getPageRankLost",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/report",
    operationId: "getSitemapsReport",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/samples/out_of_config",
    operationId: "getSitemapsSamplesOutOfConfig",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/samples/sitemap_only",
    operationId: "getSitemapsSamplesSitemapsOnly",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/top_domains/domains",
    operationId: "getLinksTopDomains",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/top_domains/subdomains",
    operationId: "getLinksTopSubdomains",
  },
  { method: "POST", path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls", operationId: "getUrls" },
  {
    method: "POST",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/aggs",
    operationId: "getUrlsAggs",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/datamodel",
    operationId: "getUrlsDatamodel",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export",
    operationId: "getUrlsExports",
  },
  {
    method: "POST",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export",
    operationId: "createUrlsExport",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export/{url_export_id}",
    operationId: "getUrlsExportStatus",
  },
  {
    method: "POST",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/suggested_filters",
    operationId: "getUrlsSuggestedFilters",
  },
  {
    method: "GET",
    path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/{url}",
    operationId: "getUrlDetail",
  },
  { method: "GET", path: "/projects/{username}", operationId: "getUserProjects" },
  {
    method: "POST",
    path: "/projects/{username}/{project_slug}/features/url_rewriting/rules_validator",
    operationId: "testUrlRewritingRules",
  },
  { method: "GET", path: "/projects/{username}/{project_slug}/filters", operationId: "getSavedFilters" },
  {
    method: "GET",
    path: "/projects/{username}/{project_slug}/filters/{identifier}",
    operationId: "getSavedFilter",
  },
  { method: "POST", path: "/projects/{username}/{project_slug}/urls/aggs", operationId: "getProjectUrlsAggs" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar or list value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | ReadonlyArray<string | number> | null | undefined;

/** Path parameter values substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number>;

/** Any JSON document returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export type JsonObject = { [key: string]: JsonValue };

/** Django REST Framework style paginated envelope. */
export interface Paginated<T> {
  readonly count?: number;
  readonly next?: string;
  readonly page?: number;
  readonly previous?: string;
  readonly results?: readonly T[];
  readonly size?: number;
}

/** Filter/sort/field selection payload accepted by the URL query endpoints. */
export interface UrlsQuery {
  fields?: readonly string[];
  filters?: JsonObject;
  sort?: readonly JsonObject[];
}

/** One aggregation clause of {@link UrlsAggsQuery}. */
export interface UrlsAggsQuery {
  aggs?: readonly JsonObject[];
  filters?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Full `Authorization` header value (DjangoRestToken security scheme). */
  authorization?: string;
  /** Shorthand producing `Authorization: Token <token>`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.botify.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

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

function serializeQueryValue(value: string | number | boolean | ReadonlyArray<string | number>): string {
  return typeof value === "object" ? value.join(",") : String(value);
}

/**
 * Typed client for the Botify API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.BOTIFY_TOKEN });
 * const projects = await client.getUserProjects("jdoe");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = options.authorization ?? (options.token ? `Token ${options.token}` : undefined);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template and attach query parameters to a same-origin URL. */
  buildUrl(path: string, params: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expanded = path.replace(PLACEHOLDER, (_match: string, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, serializeQueryValue(value));
    }
    return url;
  }

  /** `GET /analyses/{username}/{project_slug}` — list all analyses for a project. */
  getProjectAnalyses(
    username: string,
    projectSlug: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request("GET", "/analyses/{username}/{project_slug}", { username, project_slug: projectSlug }, {
      page: params.page,
      size: params.size,
    }, undefined, options);
  }

  /** `GET /analyses/{username}/{project_slug}/{analysis_slug}` — analysis detail. */
  getAnalysisSummary(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, {}, undefined, options);
  }

  /** `GET .../crawl_statistics` — global crawl statistics for an analysis. */
  getCrawlStatistics(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, {}, undefined, options);
  }

  /** `GET .../crawl_statistics/time` — crawl statistics grouped by frequency. */
  getCrawlStatisticsByFrequency(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    params: { frequency: "1mn" | "5mn" | "60mn"; limit?: number },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics/time", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, { limit: params.limit, frequency: params.frequency }, undefined, options);
  }

  /** `GET .../crawl_statistics/urls/{list_type}` — 1000 latest crawled URLs. */
  getCrawlStatisticsUrls(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    listType: "crawled" | "errors",
    options: RequestOptions = {}
  ): Promise<readonly JsonObject[]> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics/urls/{list_type}", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
      list_type: listType,
    }, {}, undefined, options);
  }

  /** `GET .../features/ganalytics/orphan_urls/{medium}/{source}` — orphan URLs. */
  getGanalyticsOrphanURLs(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    medium: "organic" | "social",
    source: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request(
      "GET",
      "/analyses/{username}/{project_slug}/{analysis_slug}/features/ganalytics/orphan_urls/{medium}/{source}",
      { username, project_slug: projectSlug, analysis_slug: analysisSlug, medium, source },
      { page: params.page, size: params.size },
      undefined,
      options
    );
  }

  /** `GET .../features/links/percentiles` — inlinks percentiles. */
  getLinksPercentiles(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/features/links/percentiles", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, {}, undefined, options);
  }

  /** `GET .../features/pagerank/lost` — lost pagerank. */
  getPageRankLost(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/features/pagerank/lost", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, {}, undefined, options);
  }

  /** `GET .../features/sitemaps/report` — global sitemaps report. */
  getSitemapsReport(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/report", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, {}, undefined, options);
  }

  /** `GET .../features/sitemaps/samples/out_of_config` — URLs outside the crawl perimeter. */
  getSitemapsSamplesOutOfConfig(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<string>> {
    return this.request(
      "GET",
      "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/samples/out_of_config",
      { username, project_slug: projectSlug, analysis_slug: analysisSlug },
      { page: params.page, size: params.size },
      undefined,
      options
    );
  }

  /** `GET .../features/sitemaps/samples/sitemap_only` — URLs only found in sitemaps. */
  getSitemapsSamplesSitemapsOnly(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<string>> {
    return this.request(
      "GET",
      "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/samples/sitemap_only",
      { username, project_slug: projectSlug, analysis_slug: analysisSlug },
      { page: params.page, size: params.size },
      undefined,
      options
    );
  }

  /** `GET .../features/top_domains/domains` — top domains. */
  getLinksTopDomains(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request(
      "GET",
      "/analyses/{username}/{project_slug}/{analysis_slug}/features/top_domains/domains",
      { username, project_slug: projectSlug, analysis_slug: analysisSlug },
      { page: params.page, size: params.size },
      undefined,
      options
    );
  }

  /** `GET .../features/top_domains/subdomains` — top subdomains. */
  getLinksTopSubdomains(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request(
      "GET",
      "/analyses/{username}/{project_slug}/{analysis_slug}/features/top_domains/subdomains",
      { username, project_slug: projectSlug, analysis_slug: analysisSlug },
      { page: params.page, size: params.size },
      undefined,
      options
    );
  }

  /** `POST .../urls` — executes a query and returns a paginated response. */
  getUrls(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    body: UrlsQuery,
    params: { area?: "current" | "disappeared" | "new" | "search_engines_orphans"; page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request("POST", "/analyses/{username}/{project_slug}/{analysis_slug}/urls", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, { area: params.area, page: params.page, size: params.size }, body, options);
  }

  /** `POST .../urls/aggs` — query aggregator accepting multiple queries. */
  getUrlsAggs(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    body: readonly UrlsAggsQuery[],
    params: { area?: "current" | "disappeared" | "new" | "search_engines_orphans" } = {},
    options: RequestOptions = {}
  ): Promise<readonly JsonObject[]> {
    return this.request("POST", "/analyses/{username}/{project_slug}/{analysis_slug}/urls/aggs", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, { area: params.area }, body, options);
  }

  /** `GET .../urls/datamodel` — analysis datamodel. */
  getUrlsDatamodel(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    params: { area?: "current" | "disappeared" | "new" | "search_engines_orphans" } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/urls/datamodel", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, { area: params.area }, undefined, options);
  }

  /** `GET .../urls/export` — CSV export requests and their status. */
  getUrlsExports(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, { page: params.page, size: params.size }, undefined, options);
  }

  /** `POST .../urls/export` — creates a CSV export job. */
  createUrlsExport(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    body: UrlsQuery,
    params: { area?: "current" | "disappeared" | "new" | "search_engines_orphans" } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, { area: params.area }, body, options);
  }

  /** `GET .../urls/export/{url_export_id}` — status of a CSV export job. */
  getUrlsExportStatus(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    urlExportId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export/{url_export_id}",
      { username, project_slug: projectSlug, analysis_slug: analysisSlug, url_export_id: urlExportId },
      {},
      undefined,
      options
    );
  }

  /** `POST .../urls/suggested_filters` — most frequent segments for a query. */
  getUrlsSuggestedFilters(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    body: UrlsAggsQuery,
    params: { area?: "current" | "new" } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/analyses/{username}/{project_slug}/{analysis_slug}/urls/suggested_filters", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
    }, { area: params.area }, body, options);
  }

  /** `GET .../urls/{url}` — detail of one URL for an analysis. */
  getUrlDetail(
    username: string,
    projectSlug: string,
    analysisSlug: string,
    url: string,
    params: { fields?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/analyses/{username}/{project_slug}/{analysis_slug}/urls/{url}", {
      username,
      project_slug: projectSlug,
      analysis_slug: analysisSlug,
      url,
    }, { fields: params.fields }, undefined, options);
  }

  /** `GET /projects/{username}` — active projects of a user. */
  getUserProjects(
    username: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request("GET", "/projects/{username}", { username }, { page: params.page, size: params.size }, undefined, options);
  }

  /** `POST /projects/{username}/{project_slug}/features/url_rewriting/rules_validator`. */
  testUrlRewritingRules(
    username: string,
    projectSlug: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/projects/{username}/{project_slug}/features/url_rewriting/rules_validator",
      { username, project_slug: projectSlug },
      {},
      body,
      options
    );
  }

  /** `GET /projects/{username}/{project_slug}/filters` — saved filters. */
  getSavedFilters(
    username: string,
    projectSlug: string,
    params: { page?: number; size?: number } = {},
    options: RequestOptions = {}
  ): Promise<Paginated<JsonObject>> {
    return this.request("GET", "/projects/{username}/{project_slug}/filters", { username, project_slug: projectSlug }, {
      page: params.page,
      size: params.size,
    }, undefined, options);
  }

  /** `GET /projects/{username}/{project_slug}/filters/{identifier}` — one saved filter. */
  getSavedFilter(
    username: string,
    projectSlug: string,
    identifier: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/projects/{username}/{project_slug}/filters/{identifier}", {
      username,
      project_slug: projectSlug,
      identifier,
    }, {}, undefined, options);
  }

  /** `POST /projects/{username}/{project_slug}/urls/aggs` — project query aggregator. */
  getProjectUrlsAggs(
    username: string,
    projectSlug: string,
    body: readonly UrlsAggsQuery[],
    params: { area?: "current" | "disappeared" | "new"; last_analysis_slug?: string; nb_analyses?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/projects/{username}/{project_slug}/urls/aggs", {
      username,
      project_slug: projectSlug,
    }, {
      area: params.area,
      last_analysis_slug: params.last_analysis_slug,
      nb_analyses: params.nb_analyses,
    }, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    params: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, params, query);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
