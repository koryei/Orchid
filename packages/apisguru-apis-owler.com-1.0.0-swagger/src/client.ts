/**
 * Zero-dependency TypeScript SDK for the Owler company-intelligence API
 * (`apisguru-apis-owler.com-1.0.0-swagger`).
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
  { method: "GET", path: "/v1/company/basicsearch", operationId: "basicCompanySearch" },
  { method: "GET", path: "/v1/company/competitor/id/{companyId}", operationId: "get_/v1/company/competitor/id/{companyId}" },
  { method: "GET", path: "/v1/company/competitor/url/{website}", operationId: "get_/v1/company/competitor/url/{website}" },
  {
    method: "GET",
    path: "/v1/company/competitorpremium/id/{companyId}",
    operationId: "get_/v1/company/competitorpremium/id/{companyId}",
  },
  {
    method: "GET",
    path: "/v1/company/competitorpremium/url/{website}",
    operationId: "get_/v1/company/competitorpremium/url/{website}",
  },
  { method: "GET", path: "/v1/company/fuzzysearch", operationId: "fuzzyCompanySearch" },
  { method: "GET", path: "/v1/company/id/{companyId}", operationId: "get_/v1/company/id/{companyId}" },
  { method: "GET", path: "/v1/company/search", operationId: "searchCompany" },
  { method: "GET", path: "/v1/company/url/{website}", operationId: "get_/v1/company/url/{website}" },
  { method: "GET", path: "/v1/companypremium/id/{companyId}", operationId: "get_/v1/companypremium/id/{companyId}" },
  { method: "GET", path: "/v1/companypremium/url/{website}", operationId: "get_/v1/companypremium/url/{website}" },
  { method: "GET", path: "/v1/feed", operationId: "get_/v1/feed" },
  { method: "GET", path: "/v1/feed/url", operationId: "get_/v1/feed/url" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Format of the response content accepted by Owler. */
export type ResponseFormat = "json" | "xml";

/** Feed categories accepted by `GET /v1/feed` and `GET /v1/feed/url`. */
export type FeedCategory = "NEWS" | "PRESS" | "FUNDING" | "ACQUISITION" | "PEOPLE" | "BLOG" | "VIDEOS";

/** Search fields accepted by `GET /v1/company/search` and `GET /v1/company/basicsearch`. */
export type BasicSearchField = "name" | "website" | "ticker" | "permid";

/** Search fields accepted by `GET /v1/company/fuzzysearch`. */
export type FuzzySearchField = "name" | "website" | "ticker" | "permid" | "address" | "phone";

/** Postal address of a company. */
export interface Address {
  readonly city?: string;
  readonly country?: string;
  readonly phone?: string;
  readonly postal_code?: string;
  readonly state?: string;
  readonly street1?: string;
  readonly street2?: string;
}

/** Minimal company record returned by competitor listings. */
export interface CompanyBasicVO {
  readonly company_id?: number;
  readonly logo_url?: string;
  readonly name?: string;
  readonly profile_url?: string;
  readonly short_name?: string;
  readonly website?: string;
}

/** Company record returned by basic search. */
export interface CompanyBasicSearchVO {
  readonly company_id?: number;
  readonly hq_address?: Address;
  readonly name?: string;
  readonly perm_id?: string;
  readonly profile_url?: string;
  readonly short_name?: string;
  readonly website?: string;
}

/** Stock listing details. */
export interface Stock {
  readonly exchange?: string;
  readonly ticker?: string;
}

/** Company record returned by full search. */
export interface CompanySearchResultVO {
  readonly company_id?: number;
  readonly company_type?: string;
  readonly description?: string;
  readonly hq_address?: Address;
  readonly logo_url?: string;
  readonly name?: string;
  readonly perm_id?: string;
  readonly profile_url?: string;
  readonly short_name?: string;
  readonly stock?: Stock;
  readonly website?: string;
}

/** Competitor record with a relevance score. */
export interface CompetitorBasicVO extends CompanyBasicVO {
  readonly score?: number;
}

/** Chief executive details. */
export interface Ceo {
  readonly ceo_rating?: string;
  readonly first_name?: string;
  readonly image_url?: string;
  readonly last_name?: string;
}

/** Acquisition event of a company. */
export interface Acquisition {
  readonly acquirer_company_id?: string;
  readonly amount?: string;
  readonly company_id?: string;
  readonly date?: string;
  readonly name?: string;
  readonly status?: string;
  readonly undisclosed?: string;
  readonly website?: string;
}

/** Investor participating in a funding round. */
export interface Investor {
  readonly company_id?: string;
  readonly name?: string;
  readonly website?: string;
}

/** Funding round of a company. */
export interface Funding {
  readonly amount?: string;
  readonly date?: string;
  readonly investor?: readonly Investor[];
  readonly type?: string;
  readonly undisclosed?: string;
}

/** Industry sector of a company. */
export interface SectorVO {
  readonly name?: string;
  readonly parent_industry?: string;
}

/** Full company profile. */
export interface Company {
  readonly acquisition?: readonly Acquisition[];
  readonly ceo?: Ceo;
  readonly company_id?: number;
  readonly company_type?: string;
  readonly description?: string;
  readonly employee_count?: string;
  readonly facebook_link?: string;
  readonly founded_date?: string;
  readonly funding?: readonly Funding[];
  readonly hq_address?: Address;
  readonly industries?: readonly string[];
  readonly linkedin_link?: string;
  readonly logo_url?: string;
  readonly name?: string;
  readonly perm_id?: string;
  readonly portfolio_company_ids?: readonly number[];
  readonly profile_url?: string;
  readonly revenue?: string;
  readonly sectors?: readonly SectorVO[];
  readonly short_name?: string;
  readonly stock?: Stock;
  readonly twitter_link?: string;
  readonly website?: string;
  readonly youtube_link?: string;
}

/** Feed entry for a company. */
export interface FeedsVO {
  readonly category?: string;
  readonly company?: CompanyBasicVO;
  readonly enclosure_image?: string;
  readonly feed_date?: string;
  readonly id?: string;
  readonly owler_feed_url?: string;
  readonly publisher_logo?: string;
  readonly publisher_name?: string;
  readonly source_url?: string;
  readonly title?: string;
}

/** Paginated competitor payload. */
export interface Competitors {
  readonly competitor?: readonly CompetitorBasicVO[];
  readonly pagination_id?: string;
}

/** Paginated feed payload. */
export interface Results {
  readonly feeds?: readonly FeedsVO[];
  readonly pagination_id?: string;
}

/** Basic search payload. */
export interface BasicResults {
  readonly company?: readonly CompanyBasicSearchVO[];
}

/** Fuzzy search payload (schema is free-form in the OpenAPI document). */
export type FuzzyResults = Record<string, unknown>;

/** Competitor listing payload. */
export interface CompanyCompetitorVO {
  readonly competitor?: readonly CompanyBasicVO[];
}

/** Constructor options for {@link OwlerClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API access key sent as the `user_key` header. */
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

/** Query parameters shared by the company endpoints. */
export interface FormatParams {
  format?: ResponseFormat;
}

/** Parameters for `GET /v1/company/basicsearch`. */
export interface BasicSearchParams extends FormatParams {
  q: string;
  fields?: readonly BasicSearchField[];
  limit?: string;
}

/** Parameters for `GET /v1/company/fuzzysearch`. */
export interface FuzzySearchParams extends FormatParams {
  q: string;
  fields: readonly FuzzySearchField[];
  limit?: string;
}

/** Parameters for `GET /v1/company/search`. */
export interface SearchParams extends FormatParams {
  q: string;
  fields?: readonly BasicSearchField[];
  limit?: string;
}

/** Parameters for competitor endpoints keyed by company id. */
export interface CompetitorIdParams extends FormatParams {
  companyId: string;
  pagination_id?: string;
}

/** Parameters for competitor endpoints keyed by website. */
export interface CompetitorUrlParams extends FormatParams {
  website: string;
  pagination_id?: string;
}

/** Parameters for company endpoints keyed by company id. */
export interface CompanyIdParams extends FormatParams {
  companyId: string;
}

/** Parameters for company endpoints keyed by website. */
export interface CompanyUrlParams extends FormatParams {
  website: string;
}

/** Parameters for `GET /v1/feed`. */
export interface FeedParams extends FormatParams {
  company_id: readonly string[];
  limit?: string;
  pagination_id?: string;
  category?: readonly FeedCategory[];
}

/** Parameters for `GET /v1/feed/url`. */
export interface FeedUrlParams extends FormatParams {
  domain: readonly string[];
  limit?: string;
  pagination_id?: string;
  category?: readonly FeedCategory[];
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

const DEFAULT_BASE_URL = "https://api.owler.com";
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

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function joinList(values: readonly string[] | string | undefined): string | undefined {
  if (values === undefined) {
    return undefined;
  }
  if (typeof values === "string") {
    return values;
  }
  return values.join(",");
}

/**
 * Typed client for the Owler company-intelligence API.
 *
 * @example
 * const client = new OwlerClient({ apiKey: process.env.OWLER_KEY });
 * const results = await client.searchCompany({ q: "owler" });
 */
export class OwlerClient {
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

  /** `GET /v1/company/basicsearch` — basic search by ticker, website, name or PermID. */
  async basicCompanySearch(params: BasicSearchParams, options: RequestOptions = {}): Promise<BasicResults> {
    return this.request<BasicResults>(
      "/v1/company/basicsearch",
      {
        q: params.q,
        fields: joinList(params.fields),
        limit: params.limit,
        format: params.format,
      },
      options
    );
  }

  /** `GET /v1/company/competitor/id/{companyId}` — top competitors of a company id. */
  async getCompetitorsById(params: CompetitorIdParams, options: RequestOptions = {}): Promise<CompanyCompetitorVO> {
    return this.request<CompanyCompetitorVO>(
      `/v1/company/competitor/id/${encodeSegment(params.companyId)}`,
      { format: params.format },
      options
    );
  }

  /** `GET /v1/company/competitor/url/{website}` — top competitors of a website. */
  async getCompetitorsByUrl(params: CompetitorUrlParams, options: RequestOptions = {}): Promise<CompanyCompetitorVO> {
    return this.request<CompanyCompetitorVO>(
      `/v1/company/competitor/url/${encodeSegment(params.website)}`,
      { format: params.format },
      options
    );
  }

  /** `GET /v1/company/competitorpremium/id/{companyId}` — paginated competitor list by id. */
  async getCompetitorsPremiumById(params: CompetitorIdParams, options: RequestOptions = {}): Promise<Competitors> {
    return this.request<Competitors>(
      `/v1/company/competitorpremium/id/${encodeSegment(params.companyId)}`,
      { pagination_id: params.pagination_id, format: params.format },
      options
    );
  }

  /** `GET /v1/company/competitorpremium/url/{website}` — paginated competitor list by website. */
  async getCompetitorsPremiumByUrl(params: CompetitorUrlParams, options: RequestOptions = {}): Promise<Competitors> {
    return this.request<Competitors>(
      `/v1/company/competitorpremium/url/${encodeSegment(params.website)}`,
      { pagination_id: params.pagination_id, format: params.format },
      options
    );
  }

  /** `GET /v1/company/fuzzysearch` — fuzzy search by name, address or phone. */
  async fuzzyCompanySearch(params: FuzzySearchParams, options: RequestOptions = {}): Promise<FuzzyResults> {
    return this.request<FuzzyResults>(
      "/v1/company/fuzzysearch",
      {
        q: params.q,
        fields: joinList(params.fields),
        limit: params.limit,
        format: params.format,
      },
      options
    );
  }

  /** `GET /v1/company/id/{companyId}` — complete company profile by id. */
  async getCompanyById(params: CompanyIdParams, options: RequestOptions = {}): Promise<Company> {
    return this.request<Company>(
      `/v1/company/id/${encodeSegment(params.companyId)}`,
      { format: params.format },
      options
    );
  }

  /** `GET /v1/company/search` — search by ticker, website, name or PermID. */
  async searchCompany(params: SearchParams, options: RequestOptions = {}): Promise<Results> {
    return this.request<Results>(
      "/v1/company/search",
      {
        q: params.q,
        fields: joinList(params.fields),
        limit: params.limit,
        format: params.format,
      },
      options
    );
  }

  /** `GET /v1/company/url/{website}` — complete company profile by website. */
  async getCompanyByUrl(params: CompanyUrlParams, options: RequestOptions = {}): Promise<Company> {
    return this.request<Company>(
      `/v1/company/url/${encodeSegment(params.website)}`,
      { format: params.format },
      options
    );
  }

  /** `GET /v1/companypremium/id/{companyId}` — premium company profile by id. */
  async getCompanyPremiumById(params: CompanyIdParams, options: RequestOptions = {}): Promise<Company> {
    return this.request<Company>(
      `/v1/companypremium/id/${encodeSegment(params.companyId)}`,
      { format: params.format },
      options
    );
  }

  /** `GET /v1/companypremium/url/{website}` — premium company profile by website. */
  async getCompanyPremiumByUrl(params: CompanyUrlParams, options: RequestOptions = {}): Promise<Company> {
    return this.request<Company>(
      `/v1/companypremium/url/${encodeSegment(params.website)}`,
      { format: params.format },
      options
    );
  }

  /** `GET /v1/feed` — feeds for the given company ids. */
  async getFeeds(params: FeedParams, options: RequestOptions = {}): Promise<Results> {
    return this.request<Results>(
      "/v1/feed",
      {
        format: params.format,
        company_id: joinList(params.company_id),
        limit: params.limit,
        pagination_id: params.pagination_id,
        category: joinList(params.category),
      },
      options
    );
  }

  /** `GET /v1/feed/url` — feeds for the given company websites. */
  async getFeedsByUrl(params: FeedUrlParams, options: RequestOptions = {}): Promise<Results> {
    return this.request<Results>(
      "/v1/feed/url",
      {
        format: params.format,
        domain: joinList(params.domain),
        limit: params.limit,
        pagination_id: params.pagination_id,
        category: joinList(params.category),
      },
      options
    );
  }

  private async request<T>(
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
        if (this.apiKey !== undefined) {
          headers.set("user_key", sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OwlerClient(options)`. */
export function createClient(options: ClientOptions = {}): OwlerClient {
  return new OwlerClient(options);
}
