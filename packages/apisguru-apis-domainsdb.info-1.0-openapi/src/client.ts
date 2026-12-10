/**
 * Zero-dependency TypeScript SDK for the Domains-Index API
 * (`apisguru-apis-domainsdb.info-1.0-openapi`).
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
  { method: "GET", path: "/domains/search", operationId: "get_search_domain_item" },
  { method: "GET", path: "/domains/tld/{zone_id}", operationId: "get_tld_domain_item" },
  { method: "GET", path: "/domains/tld/{zone_id}/download", operationId: "download_tld_dataset" },
  { method: "GET", path: "/domains/tld/{zone_id}/search", operationId: "search_tld_domains" },
  { method: "GET", path: "/domains/updates/added", operationId: "get_added_domains" },
  { method: "GET", path: "/domains/updates/added/download", operationId: "download_added_domains" },
  { method: "GET", path: "/domains/updates/deleted", operationId: "get_deleted_domains" },
  { method: "GET", path: "/domains/updates/deleted/download", operationId: "download_deleted_domains" },
  { method: "GET", path: "/domains/updates/list", operationId: "get_updates_list" },
  { method: "GET", path: "/info/api", operationId: "get_api_info_item" },
  { method: "GET", path: "/info/stat/", operationId: "get_statistics_collection" },
  { method: "GET", path: "/info/stat/{zone}", operationId: "get_statistics_item" },
  { method: "GET", path: "/info/tld/", operationId: "get_tld_collection" },
  { method: "GET", path: "/info/tld/{zone}", operationId: "get_tld_item" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** How a response body is decoded. */
type ResponseMode = "json" | "text";

/** Key information returned by `GET /info/api`. */
export interface ApiKeyInfo {
  customer_email?: string;
  customer_name?: string;
  expires?: string;
  item_id?: string;
  item_name?: string;
  license?: string;
  license_limit?: string;
  price_id?: string;
  success?: string;
}

/** A single MX record. */
export interface MxRecord {
  exchange?: string;
  priority?: number;
}

/** One domain row inside a search result. */
export interface DomainRow {
  A?: readonly string[];
  CNAME?: readonly string[];
  MX?: readonly MxRecord[];
  NS?: readonly string[];
  TXT?: readonly string[];
  country?: string;
  create_date?: string;
  domain?: string;
  isDead?: string;
  update_date?: string;
}

/** Paging metadata shared by every list response. */
export interface ResponseParameters {
  next_page?: string;
  time: string;
  total?: number;
}

/** Paged domain search result. */
export interface SearchResults extends ResponseParameters {
  domains?: readonly DomainRow[];
}

/** Monthly update manifest. */
export interface UpdateModel {
  added?: string;
  added_download?: string;
  date?: string;
  deleted?: string;
  deleted_download?: string;
}

/** TLD metadata. */
export interface ZoneInfo {
  description?: readonly string[];
  in_bundles?: readonly string[];
  includes?: readonly string[];
  type: string;
  zone: string;
}

/** One dated statistics row for a TLD. */
export interface ZoneStatistics {
  date: string;
  dec: number;
  inc: number;
  total: number;
  zone: string;
}

/** Statistics payload for a TLD. */
export interface ZoneStats extends ResponseParameters {
  statistics?: readonly ZoneStatistics[];
}

/** Common query parameters of the domains endpoints. */
export interface DomainQueryParams {
  apiKey?: string;
  date?: string;
  page?: string;
  limit?: number;
  domain?: string;
  zone?: string;
  country?: string;
  isDead?: boolean;
  A?: string;
  NS?: string;
  CNAME?: string;
  MX?: string;
  TXT?: string;
}

/** Common query parameters of the paged endpoints. */
export interface PagingParams {
  apiKey?: string;
  date?: string;
  page?: string;
  limit?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.domainsdb.info/v1`. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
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

/** Default API root derived from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://api.domainsdb.info/v1";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function toQueryValue(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return String(value);
}

function parseBody(text: string, ok: boolean, mode: ResponseMode): unknown {
  if (mode === "text") {
    return text;
  }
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

function compactQuery(entries: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    const normalized = toQueryValue(value);
    if (normalized !== undefined) {
      out[key] = normalized;
    }
  }
  return out;
}

/**
 * Typed client for the Domains-Index API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.DOMAINSDB_KEY });
 * const results = await client.searchDomains({ domain: "example", limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const normalized = toQueryValue(value);
      if (normalized !== undefined) {
        url.searchParams.set(key, normalized);
      }
    }
    return url;
  }

  /** `GET /domains/search` — Domains Database Search. */
  searchDomains(params: DomainQueryParams = {}, options: RequestOptions = {}): Promise<SearchResults> {
    return this.request<SearchResults>("GET", "/domains/search", this.domainQuery(params), options);
  }

  /** `GET /domains/tld/{zone_id}` — Get TLD records. */
  getTldDomainItem(
    zoneId: string,
    params: DomainQueryParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResults> {
    return this.request<SearchResults>(
      "GET",
      `/domains/tld/${sanitizePathParam(zoneId)}`,
      this.domainQuery(params),
      options
    );
  }

  /** `GET /domains/tld/{zone_id}/download` — Download whole dataset for a TLD. */
  downloadTldDataset(zoneId: string, params: PagingParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      `/domains/tld/${sanitizePathParam(zoneId)}/download`,
      this.pagingQuery(params),
      options,
      "text"
    );
  }

  /** `GET /domains/tld/{zone_id}/search` — Domains search inside a TLD. */
  searchTldDomains(
    zoneId: string,
    params: DomainQueryParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResults> {
    return this.request<SearchResults>(
      "GET",
      `/domains/tld/${sanitizePathParam(zoneId)}/search`,
      this.domainQuery(params),
      options
    );
  }

  /** `GET /domains/updates/added` — Added domains, latest when no date is given. */
  getAddedDomains(params: PagingParams = {}, options: RequestOptions = {}): Promise<SearchResults> {
    return this.request<SearchResults>("GET", "/domains/updates/added", this.pagingQuery(params), options);
  }

  /** `GET /domains/updates/added/download` — Download added domains. */
  downloadAddedDomains(params: PagingParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      "/domains/updates/added/download",
      this.pagingQuery(params),
      options,
      "text"
    );
  }

  /** `GET /domains/updates/deleted` — Deleted domains, latest when no date is given. */
  getDeletedDomains(params: PagingParams = {}, options: RequestOptions = {}): Promise<SearchResults> {
    return this.request<SearchResults>("GET", "/domains/updates/deleted", this.pagingQuery(params), options);
  }

  /** `GET /domains/updates/deleted/download` — Download deleted domains. */
  downloadDeletedDomains(params: PagingParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      "/domains/updates/deleted/download",
      this.pagingQuery(params),
      options,
      "text"
    );
  }

  /** `GET /domains/updates/list` — List of available updates. */
  listUpdates(params: PagingParams = {}, options: RequestOptions = {}): Promise<UpdateModel> {
    return this.request<UpdateModel>("GET", "/domains/updates/list", this.pagingQuery(params), options);
  }

  /** `GET /info/api` — API key information. */
  getApiInfo(params: PagingParams = {}, options: RequestOptions = {}): Promise<ApiKeyInfo> {
    return this.request<ApiKeyInfo>("GET", "/info/api", this.pagingQuery(params), options);
  }

  /** `GET /info/stat/` — Overall statistics. */
  getStatisticsCollection(params: PagingParams = {}, options: RequestOptions = {}): Promise<readonly ZoneStats[]> {
    return this.request<readonly ZoneStats[]>("GET", "/info/stat/", this.pagingQuery(params), options);
  }

  /** `GET /info/stat/{zone}` — Statistics for a specific zone. */
  getStatisticsItem(zone: string, params: PagingParams = {}, options: RequestOptions = {}): Promise<ZoneStats> {
    return this.request<ZoneStats>(
      "GET",
      `/info/stat/${sanitizePathParam(zone)}`,
      this.pagingQuery(params),
      options
    );
  }

  /** `GET /info/tld/` — Overall TLD info. */
  getTldCollection(options: RequestOptions = {}): Promise<readonly ZoneInfo[]> {
    return this.request<readonly ZoneInfo[]>("GET", "/info/tld/", {}, options);
  }

  /** `GET /info/tld/{zone}` — TLD info for a specific zone. */
  getTldItem(zone: string, params: PagingParams = {}, options: RequestOptions = {}): Promise<ZoneInfo> {
    return this.request<ZoneInfo>(
      "GET",
      `/info/tld/${sanitizePathParam(zone)}`,
      this.pagingQuery(params),
      options
    );
  }

  private domainQuery(params: DomainQueryParams): Record<string, string> {
    return compactQuery({
      api_key: params.apiKey ?? this.apiKey,
      date: params.date,
      page: params.page,
      limit: params.limit,
      domain: params.domain,
      zone: params.zone,
      country: params.country,
      isDead: params.isDead,
      A: params.A,
      NS: params.NS,
      CNAME: params.CNAME,
      MX: params.MX,
      TXT: params.TXT,
    });
  }

  private pagingQuery(params: PagingParams): Record<string, string> {
    return compactQuery({
      api_key: params.apiKey ?? this.apiKey,
      date: params.date,
      page: params.page,
      limit: params.limit,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    mode: ResponseMode = "json"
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
        headers.set("Accept", mode === "text" ? "text/plain, */*" : "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, mode);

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
