/**
 * Zero-dependency TypeScript SDK for the Google Fact Check Tools API
 * (`apisguru-apis-googleapis.com-factchecktools-v1alpha1-openapi`).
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
  { method: "GET", path: "/v1alpha1/claims:search", operationId: "factchecktools.claims.search" },
  { method: "GET", path: "/v1alpha1/pages", operationId: "factchecktools.pages.list" },
  { method: "POST", path: "/v1alpha1/pages", operationId: "factchecktools.pages.create" },
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "factchecktools.pages.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "factchecktools.pages.get" },
  { method: "PUT", path: "/v1alpha1/{name}", operationId: "factchecktools.pages.update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Information about the publisher of a claim review. */
export interface Publisher {
  readonly name?: string;
  readonly site?: string;
}

/** Information about a claim review. */
export interface ClaimReview {
  readonly languageCode?: string;
  readonly publisher?: Publisher;
  readonly reviewDate?: string;
  readonly textualRating?: string;
  readonly title?: string;
  readonly url?: string;
}

/** Information about a claim. */
export interface Claim {
  readonly claimDate?: string;
  readonly claimReview?: readonly ClaimReview[];
  readonly claimant?: string;
  readonly text?: string;
}

/** Response from searching fact-checked claims. */
export interface FactCheckedClaimSearchResponse {
  readonly claims?: readonly Claim[];
  readonly nextPageToken?: string;
}

/** Information about the claim author. */
export interface ClaimAuthor {
  readonly imageUrl?: string;
  readonly jobTitle?: string;
  readonly name?: string;
  readonly sameAs?: string;
}

/** Information about the claim rating. */
export interface ClaimRating {
  readonly bestRating?: number;
  readonly imageUrl?: string;
  readonly ratingExplanation?: string;
  readonly ratingValue?: number;
  readonly textualRating?: string;
  readonly worstRating?: number;
}

/** Information about the claim review author. */
export interface ClaimReviewAuthor {
  readonly imageUrl?: string;
  readonly name?: string;
}

/** Fields for an individual `ClaimReview` element. */
export interface ClaimReviewMarkup {
  readonly claimAppearances?: readonly string[];
  readonly claimAuthor?: ClaimAuthor;
  readonly claimDate?: string;
  readonly claimFirstAppearance?: string;
  readonly claimLocation?: string;
  readonly claimReviewed?: string;
  readonly rating?: ClaimRating;
  readonly url?: string;
}

/** Holds one or more instances of `ClaimReview` markup for a webpage. */
export interface ClaimReviewMarkupPage {
  readonly claimReviewAuthor?: ClaimReviewAuthor;
  readonly claimReviewMarkups?: readonly ClaimReviewMarkup[];
  readonly name?: string;
  readonly pageUrl?: string;
  readonly publishDate?: string;
  readonly versionId?: string;
}

/** Response from listing `ClaimReview` markup. */
export interface ListClaimReviewMarkupPagesResponse {
  readonly claimReviewMarkupPages?: readonly ClaimReviewMarkupPage[];
  readonly nextPageToken?: string;
}

/** Generic empty message returned by delete operations. */
export type ProtobufEmpty = Record<string, never>;

/** Google-style shared query parameters accepted by every operation. */
export interface GoogleQueryParams {
  /** V1 error format (`"1"` or `"2"`). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response (`json`, `media` or `proto`). */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media` or `multipart`). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends GoogleQueryParams {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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

/** Alias kept for symmetry with the package layout. */
export type ConstructorOptions = ClientOptions;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters accepted by `claims:search`. */
export interface ClaimsSearchParams extends GoogleQueryParams {
  /** The BCP-47 language code, such as "en-US" or "sr-Latn". */
  languageCode?: string;
  /** The maximum age of the returned search results, in days. */
  maxAgeDays?: number;
  /** Current offset (starting result location) in search results. */
  offset?: number;
  /** The pagination size (defaults to 10). */
  pageSize?: number;
  /** Pagination token returned as `nextPageToken` by a previous request. */
  pageToken?: string;
  /** Textual query string. Required unless `reviewPublisherSiteFilter` is specified. */
  query?: string;
  /** The review publisher site to filter results by, e.g. nytimes.com. */
  reviewPublisherSiteFilter?: string;
}

/** Parameters accepted by `pages.list`. */
export interface PagesListParams extends GoogleQueryParams {
  /** Current offset (starting result location) in search results. */
  offset?: number;
  /** The organization for which markups are fetched, e.g. "site.com". */
  organization?: string;
  /** The pagination size (defaults to 10). Has no effect if a URL is requested. */
  pageSize?: number;
  /** Pagination token returned as `nextPageToken` by a previous request. */
  pageToken?: string;
  /** The URL from which to get `ClaimReview` markup. */
  url?: string;
}

/** Parameters accepted by `pages.create`. */
export type PagesCreateParams = GoogleQueryParams;

/** Parameters accepted by `pages.get`, `pages.delete` and `pages.update`. */
export type PageResourceParams = GoogleQueryParams;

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

const DEFAULT_BASE_URL = "https://factchecktools.googleapis.com";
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

/** Encode a resource name into path segments, rejecting traversal and control characters. */
function encodeResourcePath(resource: string): string {
  if (resource.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\u0000-\u001f\u007f]/.test(resource)) {
    throw new Error("Invalid control character in path parameter");
  }
  const segments = resource.split("/");
  for (const segment of segments) {
    const decoded = segment.replace(/%2e/gi, ".").replace(/%5c/gi, "\\").replace(/%2f/gi, "/");
    if (decoded === "." || decoded === ".." || decoded.length === 0) {
      throw new Error("Path traversal blocked");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/** Flatten Google-style query parameters into URL search params. */
function googleQuery(source: GoogleQueryParams): Record<string, QueryValue> {
  return {
    "$.xgafv": source.xgafv,
    access_token: source.accessToken,
    alt: source.alt,
    callback: source.callback,
    fields: source.fields,
    key: source.key,
    oauth_token: source.oauthToken,
    prettyPrint: source.prettyPrint,
    quotaUser: source.quotaUser,
    upload_protocol: source.uploadProtocol,
    uploadType: source.uploadType,
  };
}

/** Read the `name` path parameter out of a page resource. */
function pageName(name: string | ClaimReviewMarkupPage): string {
  const value = typeof name === "string" ? name : name.name;
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Page name is required, e.g. pages/1234");
  }
  return value;
}

/**
 * Typed client for the Google Fact Check Tools API.
 *
 * @example
 * const client = new OrchidClient({ key: process.env.API_KEY });
 * const claims = await client.searchClaims({ query: "climate" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly defaults: Readonly<GoogleQueryParams>;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.defaults = {
      xgafv: options.xgafv,
      accessToken: options.accessToken,
      alt: options.alt,
      callback: options.callback,
      fields: options.fields,
      key: options.key,
      oauthToken: options.oauthToken,
      prettyPrint: options.prettyPrint,
      quotaUser: options.quotaUser,
      uploadProtocol: options.uploadProtocol,
      uploadType: options.uploadType,
    };
    this.bearerToken = options.bearerToken;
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

  /** `GET /v1alpha1/claims:search` — search through fact-checked claims. */
  async searchClaims(
    params: ClaimsSearchParams = {},
    options: RequestOptions = {}
  ): Promise<FactCheckedClaimSearchResponse> {
    const query = {
      ...googleQuery({ ...this.defaults, ...params }),
      languageCode: params.languageCode,
      maxAgeDays: params.maxAgeDays,
      offset: params.offset,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      query: params.query,
      reviewPublisherSiteFilter: params.reviewPublisherSiteFilter,
    };
    return this.request<FactCheckedClaimSearchResponse>(
      "GET",
      "/v1alpha1/claims:search",
      query,
      undefined,
      options
    );
  }

  /** `GET /v1alpha1/pages` — list the `ClaimReview` markup pages for a URL or organization. */
  async listPages(
    params: PagesListParams = {},
    options: RequestOptions = {}
  ): Promise<ListClaimReviewMarkupPagesResponse> {
    const query = {
      ...googleQuery({ ...this.defaults, ...params }),
      offset: params.offset,
      organization: params.organization,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      url: params.url,
    };
    return this.request<ListClaimReviewMarkupPagesResponse>("GET", "/v1alpha1/pages", query, undefined, options);
  }

  /** `POST /v1alpha1/pages` — create `ClaimReview` markup on a page. */
  async createPage(
    body: ClaimReviewMarkupPage = {},
    params: PagesCreateParams = {},
    options: RequestOptions = {}
  ): Promise<ClaimReviewMarkupPage> {
    return this.request<ClaimReviewMarkupPage>(
      "POST",
      "/v1alpha1/pages",
      googleQuery({ ...this.defaults, ...params }),
      body,
      options
    );
  }

  /** `GET /v1alpha1/{name}` — get all `ClaimReview` markup on a page. */
  async getPage(
    name: string | ClaimReviewMarkupPage,
    params: PageResourceParams = {},
    options: RequestOptions = {}
  ): Promise<ClaimReviewMarkupPage> {
    const path = `/v1alpha1/${encodeResourcePath(pageName(name))}`;
    return this.request<ClaimReviewMarkupPage>(
      "GET",
      path,
      googleQuery({ ...this.defaults, ...params }),
      undefined,
      options
    );
  }

  /** `DELETE /v1alpha1/{name}` — delete all `ClaimReview` markup on a page. */
  async deletePage(
    name: string | ClaimReviewMarkupPage,
    params: PageResourceParams = {},
    options: RequestOptions = {}
  ): Promise<ProtobufEmpty> {
    const path = `/v1alpha1/${encodeResourcePath(pageName(name))}`;
    return this.request<ProtobufEmpty>(
      "DELETE",
      path,
      googleQuery({ ...this.defaults, ...params }),
      undefined,
      options
    );
  }

  /** `PUT /v1alpha1/{name}` — full update of all `ClaimReview` markup on a page. */
  async updatePage(
    name: string | ClaimReviewMarkupPage,
    body: ClaimReviewMarkupPage = {},
    params: PageResourceParams = {},
    options: RequestOptions = {}
  ): Promise<ClaimReviewMarkupPage> {
    const path = `/v1alpha1/${encodeResourcePath(pageName(name))}`;
    return this.request<ClaimReviewMarkupPage>(
      "PUT",
      path,
      googleQuery({ ...this.defaults, ...params }),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        headers.set("Accept", "application/json");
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
