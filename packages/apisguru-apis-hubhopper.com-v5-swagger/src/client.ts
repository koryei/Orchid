/**
 * Zero-dependency TypeScript SDK for the Hubhopper Partner Integration API
 * (`apisguru-apis-hubhopper.com-v5-swagger`).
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
  { method: "GET", path: "/categories", operationId: "get_categories" },
  { method: "GET", path: "/categories/{categoryId}", operationId: "get_categories_categoryId" },
  { method: "GET", path: "/categories/{categoryId}/podcasts", operationId: "get_categories_categoryId_podcasts" },
  { method: "GET", path: "/podcasts", operationId: "get_podcasts" },
  { method: "GET", path: "/podcasts/{podcastId}", operationId: "get_podcasts_podcastId" },
  { method: "GET", path: "/podcasts/{podcastId}/episodes", operationId: "get_podcasts_podcastId_episodes" },
  { method: "GET", path: "/util/languages", operationId: "get_util_languages" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A content category. */
export interface Category {
  readonly id?: number;
  readonly name?: string;
  readonly url?: string;
}

/** Paginated category collection returned by `GET /categories`. */
export interface CategoryList {
  readonly categories?: readonly Category[];
  readonly noOfPages?: number;
  readonly page?: number;
  readonly pageSize?: number;
  readonly total?: number;
}

/** Single category envelope returned by `GET /categories/{categoryId}`. */
export interface SingleCategory {
  readonly category?: Category;
}

/** A podcast summary as embedded in list responses. */
export interface PodcastSummary {
  readonly author?: string;
  readonly categoryId?: number;
  readonly description?: string;
  readonly episodes?: number;
  readonly featuredId?: number;
  readonly image?: string;
  readonly keywords?: string;
  readonly latestEpisodeTime?: string;
  readonly podcastId?: number;
  readonly title?: string;
  readonly url?: string;
}

/** A podcast detail record returned by `GET /podcasts/{podcastId}`. */
export interface PodcastDetail extends PodcastSummary {
  readonly latest_episode_time?: string;
  readonly website?: string;
}

/** Paginated podcast collection. */
export interface PodcastList {
  readonly podcasts?: readonly PodcastSummary[];
  readonly noOfPages?: number;
  readonly page?: number;
  readonly pageSize?: number;
  readonly total?: number;
}

/** Single podcast envelope returned by `GET /podcasts/{podcastId}`. */
export interface SinglePodcast {
  readonly podcast?: PodcastDetail;
}

/** Playback descriptor of an episode. */
export interface EpisodePlay {
  readonly duration?: string;
  readonly durationInSec?: number;
  readonly size?: string;
  readonly type?: string;
  readonly url?: string;
}

/** One podcast episode. */
export interface Episode {
  readonly author?: string;
  readonly description?: string;
  readonly episodeId?: number;
  readonly episodeUrl?: string;
  readonly image?: string;
  readonly isNew?: boolean;
  readonly play?: EpisodePlay;
  readonly podcastId?: number;
  readonly podcastUrl?: string;
  readonly publishTime?: string;
  readonly publishedOn?: number;
  readonly title?: string;
}

/** Paginated episode collection. */
export interface PodcastEpisodeList {
  readonly episodes?: readonly Episode[];
  readonly noOfPages?: number;
  readonly page?: number;
  readonly pageSize?: number;
  readonly total?: number;
}

/** A content language. */
export interface LanguageItem {
  readonly code?: string;
  readonly id?: number;
  readonly name?: string;
}

/** Paginated language collection. */
export interface LanguageList {
  readonly languages?: readonly LanguageItem[];
  readonly noOfPages?: number;
  readonly page?: number;
  readonly pageSize?: number;
  readonly total?: number;
}

/** Error payload returned by the API. */
export interface ApiErrorBody {
  readonly message?: string;
}

/** Common pagination query parameters. */
export interface PageParams {
  page?: string | number;
  pageSize?: string | number;
}

/** Query parameters of the podcast listing endpoints. */
export interface PodcastQueryParams extends PageParams {
  /** `newest` or `random`. */
  order?: string;
  /** URL-encoded JSON filter, e.g. `{"lang":["en"]}`. */
  filters?: string;
}

/** Constructor options for {@link HubhopperClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the `x-api-key` header. */
  apiKey?: string;
  /** Value of the `hhPartnerId` header. */
  partnerId?: string;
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

const DEFAULT_BASE_URL = "https://apis.hubhopper.com/partner";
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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`${label} must not be empty`);
  }
  if (value.includes("/") || value.includes("..") || /[?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    out[key] = value;
  }
  return out;
}

/**
 * Typed client for the Hubhopper Partner Integration API.
 *
 * @example
 * const client = new HubhopperClient({ apiKey: "key", partnerId: "partner" });
 * const categories = await client.getCategories({ page: 1, pageSize: 20 });
 */
export class HubhopperClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly partnerId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.partnerId = options.partnerId;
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

  /** `GET /categories` — list of all content categories. */
  async getCategories(params: PageParams = {}, options: RequestOptions = {}): Promise<CategoryList> {
    return this.request<CategoryList>("GET", "/categories", toQuery({ pageSize: params.pageSize, page: params.page }), options);
  }

  /** `GET /categories/{categoryId}` — a specific content category. */
  async getCategory(categoryId: string, options: RequestOptions = {}): Promise<SingleCategory> {
    const id = segment(categoryId, "categoryId");
    return this.request<SingleCategory>("GET", `/categories/${id}`, {}, options);
  }

  /** `GET /categories/{categoryId}/podcasts` — podcasts under a category. */
  async getCategoryPodcasts(
    categoryId: string,
    params: PodcastQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PodcastList> {
    const id = segment(categoryId, "categoryId");
    const query = toQuery({
      page: params.page,
      pageSize: params.pageSize,
      order: params.order,
      filters: params.filters,
    });
    return this.request<PodcastList>("GET", `/categories/${id}/podcasts`, query, options);
  }

  /** `GET /podcasts` — list of all podcasts. */
  async getPodcasts(params: PodcastQueryParams = {}, options: RequestOptions = {}): Promise<PodcastList> {
    const query = toQuery({
      page: params.page,
      pageSize: params.pageSize,
      order: params.order,
      filters: params.filters,
    });
    return this.request<PodcastList>("GET", "/podcasts", query, options);
  }

  /** `GET /podcasts/{podcastId}` — a single podcast. */
  async getPodcast(podcastId: string, options: RequestOptions = {}): Promise<SinglePodcast> {
    const id = segment(podcastId, "podcastId");
    return this.request<SinglePodcast>("GET", `/podcasts/${id}`, {}, options);
  }

  /** `GET /podcasts/{podcastId}/episodes` — episodes under a podcast. */
  async getPodcastEpisodes(
    podcastId: string,
    params: PodcastQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PodcastEpisodeList> {
    const id = segment(podcastId, "podcastId");
    const query = toQuery({
      page: params.page,
      pageSize: params.pageSize,
      order: params.order,
      filters: params.filters,
    });
    return this.request<PodcastEpisodeList>("GET", `/podcasts/${id}/episodes`, query, options);
  }

  /** `GET /util/languages` — supported content languages. */
  async getLanguages(params: PageParams = {}, options: RequestOptions = {}): Promise<LanguageList> {
    return this.request<LanguageList>("GET", "/util/languages", toQuery({ pageSize: params.pageSize, page: params.page }), options);
  }

  private async request<T>(
    method: string,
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
        if (this.apiKey !== undefined) {
          headers.set("x-api-key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.partnerId !== undefined) {
          headers.set("hhPartnerId", sanitizeHeaderValue(this.partnerId));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new HubhopperClient(options)`. */
export function createClient(options: ClientOptions = {}): HubhopperClient {
  return new HubhopperClient(options);
}
