/**
 * Zero-dependency TypeScript SDK for the New York Times Article Search API
 * (`apisguru-apis-nytimes.com-article_search-1.0.0-openapi`).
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
  { method: "GET", path: "/articlesearch.json", operationId: "articleSearch" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sort order accepted by the search endpoint. */
export type SortOrder = "newest" | "oldest";

/** Facet names accepted by the `facet_field` parameter. */
export type FacetField =
  | "section_name"
  | "document_type"
  | "type_of_material"
  | "source"
  | "day_of_week";

/** Byline metadata attached to a search hit. */
export interface Byline {
  readonly organization?: string;
  readonly original?: string;
  readonly person?: readonly Record<string, unknown>[];
}

/** Headline metadata attached to a search hit. */
export interface Headline {
  readonly kicker?: string;
  readonly main?: string;
}

/** One keyword attached to a search hit. */
export interface Keyword {
  readonly name?: string;
  readonly rank?: string;
  readonly value?: string;
}

/** One multimedia asset attached to a search hit. */
export interface Multimedia {
  readonly caption?: string;
  readonly copyright?: string;
  readonly format?: string;
  readonly height?: number;
  readonly subtype?: string;
  readonly type?: string;
  readonly url?: string;
  readonly width?: number;
}

/** One article document returned inside `response.docs`. */
export interface Doc {
  readonly _id?: string;
  readonly abstract?: string;
  readonly blog?: readonly Record<string, unknown>[];
  readonly byline?: Byline;
  readonly document_type?: string;
  readonly headline?: Headline;
  readonly keywords?: Keyword;
  readonly lead_paragraph?: string;
  readonly multimedia?: readonly Multimedia[];
  readonly news_desk?: string;
  readonly print_page?: string;
  readonly pub_date?: string;
  readonly section_name?: string;
  readonly slideshow_credits?: string;
  readonly snippet?: string;
  readonly source?: string;
  readonly subsection_name?: string;
  readonly type_of_material?: string;
  readonly web_url?: string;
  readonly word_count?: string;
}

/** Paging metadata returned by the search endpoint. */
export interface SearchMeta {
  readonly hits?: number;
  readonly offset?: number;
  readonly time?: number;
}

/** Payload of a successful article search. */
export interface ArticleSearchResponse {
  readonly response?: {
    readonly docs?: readonly Doc[];
    readonly meta?: SearchMeta;
    readonly facets?: Record<string, unknown>;
  };
  readonly status?: string;
  readonly copyright?: string;
}

/** Parameters accepted by {@link NytClient.articleSearch}. */
export interface ArticleSearchParams {
  /** Search query term; searched across article body, headline and byline. */
  q?: string;
  /** Filtered query using standard Lucene syntax. */
  fq?: string;
  /** Earliest publication date, format `YYYYMMDD`. */
  beginDate?: string;
  /** Latest publication date, format `YYYYMMDD`. */
  endDate?: string;
  /** Sort by publication date instead of relevance. */
  sort?: SortOrder;
  /** Comma-delimited list of fields to return. */
  fl?: string;
  /** Highlight the query term in headline and lead paragraph. */
  hl?: boolean;
  /** Result page, where each page holds 10 results (0-10). */
  page?: number;
  /** Comma-delimited list of facet fields to aggregate. */
  facetField?: string;
  /** Restrict facet counts to results matching the applied filters. */
  facetFilter?: boolean;
  /** API key sent as the `api-key` query parameter. */
  apiKey?: string;
}

/** Constructor options for {@link NytClient}. */
export interface ClientOptions {
  /** API root, defaults to the first HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent with every request as `api-key`. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.nytimes.com/svc/search/v2";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
 * Typed client for the New York Times Article Search API.
 *
 * @example
 * const client = new NytClient({ apiKey: process.env.NYT_API_KEY });
 * const result = await client.articleSearch({ q: "climate", page: 0 });
 */
export class NytClient {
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

  /** `GET /articlesearch.json` — search NYT articles from 1851 to today. */
  async articleSearch(
    params: ArticleSearchParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleSearchResponse> {
    return this.request<ArticleSearchResponse>(
      "GET",
      "/articlesearch.json",
      {
        q: params.q,
        fq: params.fq,
        begin_date: params.beginDate,
        end_date: params.endDate,
        sort: params.sort,
        fl: params.fl,
        hl: params.hl,
        page: params.page,
        facet_field: params.facetField,
        facet_filter: params.facetFilter,
        "api-key": params.apiKey ?? this.apiKey,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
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
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NytClient(options)`. */
export function createClient(options: ClientOptions = {}): NytClient {
  return new NytClient(options);
}
