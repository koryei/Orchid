/**
 * Zero-dependency TypeScript SDK for the RiteKit API
 * (`apisguru-apis-ritekit.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the RiteKit OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/emoji/auto-emojify", operationId: "Auto-Emojify" },
  { method: "GET", path: "/v1/emoji/suggestions", operationId: "Emoji Suggestions" },
  { method: "GET", path: "/v1/images/animate", operationId: "Animate Image" },
  { method: "GET", path: "/v1/images/logo", operationId: "Company Logo" },
  { method: "GET", path: "/v1/images/quote", operationId: "Text to Image" },
  { method: "GET", path: "/v1/link/cta", operationId: "List of CTAs" },
  { method: "GET", path: "/v1/link/short-link", operationId: "Shorten Link" },
  { method: "GET", path: "/v1/search/trending", operationId: "Trending Hashtags" },
  { method: "GET", path: "/v1/stats/auto-hashtag", operationId: "Auto-Hashtag" },
  { method: "GET", path: "/v1/stats/hashtag-suggestions", operationId: "Hashtag Suggestions" },
  { method: "GET", path: "/v1/stats/history/{hashtag}", operationId: "Hashtag History" },
  { method: "GET", path: "/v1/stats/multiple-hashtags", operationId: "Hashtag Stats" },
  { method: "GET", path: "/v2/instagram/hashtags-cleaner", operationId: "Hashtags cleaner" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Envelope shared by most RiteKit JSON responses. */
export interface RiteKitEnvelope {
  readonly code?: number;
  readonly message?: string;
  readonly result?: boolean;
}

/** Response of `GET /v1/emoji/auto-emojify`. */
export interface EmojifyResponse extends RiteKitEnvelope {
  readonly text: string;
}

/** Response of `GET /v1/emoji/suggestions`. */
export interface EmojiSuggestionsResponse extends RiteKitEnvelope {
  readonly emojis: readonly string[];
}

/** Response of `GET /v1/images/quote`. */
export interface QuoteImageResponse {
  readonly result: boolean;
  readonly url: string;
}

/** One call-to-action entry returned by `GET /v1/link/cta`. */
export interface Cta {
  readonly id: string | number;
  readonly name: string;
  readonly code: string;
  readonly default: number | boolean;
}

/** Response of `GET /v1/link/cta`. */
export interface CtaListResponse {
  readonly list: readonly Cta[];
  readonly result: boolean;
}

/** Response of `GET /v1/link/short-link`. */
export interface ShortLinkResponse {
  readonly ctaId: string;
  readonly limit: { readonly remaining: number };
  readonly original: string;
  readonly result: boolean;
  readonly service: string;
  readonly url: string;
}

/** One trending hashtag returned by `GET /v1/search/trending`. */
export interface TrendingTag {
  readonly color: number;
  readonly exposure: number;
  readonly links: number;
  readonly mentions: number;
  readonly photos: number;
  readonly retweets: number;
  readonly tag: string;
  readonly tweets: number;
}

/** Response of `GET /v1/search/trending`. */
export interface TrendingResponse extends RiteKitEnvelope {
  readonly tags: readonly TrendingTag[];
}

/** Response of `GET /v1/stats/auto-hashtag`. */
export interface AutoHashtagResponse extends RiteKitEnvelope {
  readonly post: string;
}

/** One hashtag statistic entry. */
export interface HashtagStat {
  readonly color: number;
  readonly hashtag: string;
  readonly tag: string;
  readonly tweets: number;
  readonly exposure?: number;
  readonly retweets?: number;
  readonly links?: number;
  readonly mentions?: number;
  readonly images?: number;
}

/** Response of `GET /v1/stats/hashtag-suggestions`. */
export interface HashtagSuggestionsResponse extends RiteKitEnvelope {
  readonly data: readonly HashtagStat[];
  readonly hashtag: string;
}

/** One historical data point returned by `GET /v1/stats/history/{hashtag}`. */
export interface HashtagHistoryPoint {
  readonly color: number;
  readonly date: string;
  readonly exposure: number;
  readonly images: number;
  readonly links: number;
  readonly mentions: number;
  readonly retweets: number;
  readonly tag: string;
  readonly tweets: number;
}

/** Response of `GET /v1/stats/history/{hashtag}`. */
export interface HashtagHistoryResponse extends RiteKitEnvelope {
  readonly color: readonly string[];
  readonly data: readonly HashtagHistoryPoint[];
  readonly hashtag: string;
}

/** Response of `GET /v1/stats/multiple-hashtags`. */
export interface HashtagStatsResponse extends RiteKitEnvelope {
  readonly color: readonly string[];
  readonly hashtags: readonly string[];
  readonly stats: readonly HashtagStat[];
}

/** Response of `GET /v2/instagram/hashtags-cleaner`. */
export interface InstagramCleanerResponse {
  readonly bannedHashtags: readonly string[];
  readonly message: string;
  readonly post: string;
  readonly result: boolean;
}

/** Binary payload returned by the image endpoints. */
export interface BinaryResponse {
  readonly contentType: string | null;
  readonly bytes: Uint8Array;
}

/** Query options of `GET /v1/search/trending`. */
export interface TrendingQuery {
  /** Restrict results to green hashtags (hides overused ones). */
  readonly green?: boolean;
  /** Restrict results to hashtags with latin characters. */
  readonly latin?: boolean;
}

/** Query options of `GET /v1/stats/auto-hashtag`. */
export interface AutoHashtagOptions {
  /** Maximum number of hashtags to append (API default 2). */
  readonly maxHashtags?: number;
  /** `end` appends hashtags at the end, `auto` places them anywhere. */
  readonly hashtagPosition?: string;
}

/** Parameters of `GET /v1/images/quote` (all required except `showQuoteMark`). */
export interface QuoteImageParams {
  readonly quote: string;
  readonly author: string;
  readonly fontSize: number;
  readonly quoteFont: string;
  readonly quoteFontColor: string;
  readonly authorFont: string;
  readonly authorFontColor: string;
  readonly enableHighlight: number;
  readonly highlightColor: string;
  readonly bgType: string;
  readonly backgroundColor: string;
  readonly gradientType: string;
  readonly gradientColor1: string;
  readonly gradientColor2: string;
  readonly brandLogo: string;
  readonly animation: string;
  readonly showQuoteMark?: number;
}

/** Constructor options for {@link RiteKitClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth client id sent as the `client_id` query parameter. */
  clientId?: string;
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

const DEFAULT_BASE_URL = "https://api.ritekit.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function errorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the RiteKit API.
 *
 * @example
 * const client = new RiteKitClient({ clientId: process.env.RITEKIT_CLIENT_ID });
 * const trending = await client.trendingHashtags({ green: true });
 */
export class RiteKitClient {
  readonly baseUrl: string;
  readonly clientId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.clientId = options.clientId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.clientId !== undefined && this.clientId.length > 0 && !url.searchParams.has("client_id")) {
      url.searchParams.set("client_id", this.clientId);
    }
    return url;
  }

  /** `GET /v1/emoji/auto-emojify` — text of the post with emoji added. */
  async autoEmojify(text: string, options: RequestOptions = {}): Promise<EmojifyResponse> {
    return this.requestJson<EmojifyResponse>(
      "GET",
      "/v1/emoji/auto-emojify",
      {},
      { text },
      "application/json",
      options
    );
  }

  /** `GET /v1/emoji/suggestions` — emoji suggestions for a given text. */
  async emojiSuggestions(text: string, options: RequestOptions = {}): Promise<EmojiSuggestionsResponse> {
    return this.requestJson<EmojiSuggestionsResponse>(
      "GET",
      "/v1/emoji/suggestions",
      {},
      { text },
      "application/json",
      options
    );
  }

  /** `GET /v1/images/animate` — animated GIF for an image URL. */
  async animateImage(url: string, type: string, options: RequestOptions = {}): Promise<BinaryResponse> {
    return this.requestBinary("GET", "/v1/images/animate", {}, { url, type }, "image/gif", options);
  }

  /** `GET /v1/images/logo` — company logo for a website domain. */
  async companyLogo(domain: string, options: RequestOptions = {}): Promise<BinaryResponse> {
    return this.requestBinary("GET", "/v1/images/logo", {}, { domain }, "image/png", options);
  }

  /** `GET /v1/images/quote` — image URL created from text and style parameters. */
  async textToImage(params: QuoteImageParams, options: RequestOptions = {}): Promise<QuoteImageResponse> {
    const query: Record<string, QueryValue> = {
      quote: params.quote,
      author: params.author,
      fontSize: params.fontSize,
      quoteFont: params.quoteFont,
      quoteFontColor: params.quoteFontColor,
      authorFont: params.authorFont,
      authorFontColor: params.authorFontColor,
      enableHighlight: params.enableHighlight,
      highlightColor: params.highlightColor,
      bgType: params.bgType,
      backgroundColor: params.backgroundColor,
      gradientType: params.gradientType,
      gradientColor1: params.gradientColor1,
      gradientColor2: params.gradientColor2,
      brandLogo: params.brandLogo,
      animation: params.animation,
      showQuoteMark: params.showQuoteMark,
    };
    return this.requestJson<QuoteImageResponse>(
      "GET",
      "/v1/images/quote",
      {},
      query,
      "application/json",
      options
    );
  }

  /** `GET /v1/link/cta` — CTAs available for the authenticated user. */
  async listCtas(options: RequestOptions = {}): Promise<CtaListResponse> {
    return this.requestJson<CtaListResponse>("GET", "/v1/link/cta", {}, {}, "application/json", options);
  }

  /** `GET /v1/link/short-link` — shortened link using a given CTA. */
  async shortenLink(url: string, cta: number, options: RequestOptions = {}): Promise<ShortLinkResponse> {
    return this.requestJson<ShortLinkResponse>(
      "GET",
      "/v1/link/short-link",
      {},
      { url, cta },
      "application/json",
      options
    );
  }

  /** `GET /v1/search/trending` — hashtags currently trending on Twitter. */
  async trendingHashtags(query: TrendingQuery = {}, options: RequestOptions = {}): Promise<TrendingResponse> {
    return this.requestJson<TrendingResponse>(
      "GET",
      "/v1/search/trending",
      {},
      { green: flag(query.green), latin: flag(query.latin) },
      "application/json",
      options
    );
  }

  /** `GET /v1/stats/auto-hashtag` — auto-hashtagged text of the post. */
  async autoHashtag(
    post: string,
    options: AutoHashtagOptions = {},
    requestOptions: RequestOptions = {}
  ): Promise<AutoHashtagResponse> {
    return this.requestJson<AutoHashtagResponse>(
      "GET",
      "/v1/stats/auto-hashtag",
      {},
      { post, maxHashtags: options.maxHashtags, hashtagPosition: options.hashtagPosition },
      "application/json",
      requestOptions
    );
  }

  /** `GET /v1/stats/hashtag-suggestions` — hashtag suggestions for a topic. */
  async hashtagSuggestions(text: string, options: RequestOptions = {}): Promise<HashtagSuggestionsResponse> {
    return this.requestJson<HashtagSuggestionsResponse>(
      "GET",
      "/v1/stats/hashtag-suggestions",
      {},
      { text },
      "application/json",
      options
    );
  }

  /** `GET /v1/stats/history/{hashtag}` — 30 days of history for one hashtag. */
  async hashtagHistory(hashtag: string, options: RequestOptions = {}): Promise<HashtagHistoryResponse> {
    return this.requestJson<HashtagHistoryResponse>(
      "GET",
      "/v1/stats/history/{hashtag}",
      { hashtag },
      {},
      "application/json",
      options
    );
  }

  /** `GET /v1/stats/multiple-hashtags` — real-time stats for up to 100 hashtags. */
  async hashtagStats(tags: readonly string[], options: RequestOptions = {}): Promise<HashtagStatsResponse> {
    return this.requestJson<HashtagStatsResponse>(
      "GET",
      "/v1/stats/multiple-hashtags",
      {},
      { tags: tags.join(",") },
      "application/json",
      options
    );
  }

  /** `GET /v2/instagram/hashtags-cleaner` — remove banned hashtags from a post. */
  async instagramHashtagsCleaner(post: string, options: RequestOptions = {}): Promise<InstagramCleanerResponse> {
    return this.requestJson<InstagramCleanerResponse>(
      "GET",
      "/v2/instagram/hashtags-cleaner",
      {},
      { post },
      "application/json",
      options
    );
  }

  private async requestJson<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    accept: string,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, pathParams, query, accept, options);
    const text = await response.text();
    if (text.length === 0) {
      throw new ApiError("Empty response body", response.status, text);
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async requestBinary(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    accept: string,
    options: RequestOptions
  ): Promise<BinaryResponse> {
    const response = await this.send(method, path, pathParams, query, accept, options);
    const buffer = await response.arrayBuffer();
    return { contentType: response.headers.get("Content-Type"), bytes: new Uint8Array(buffer) };
  }

  private async send(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    accept: string,
    options: RequestOptions
  ): Promise<Response> {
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
        headers.set("Accept", accept);

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          errorBody(text)
        );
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

function flag(value: boolean | undefined): QueryValue {
  if (value === undefined) {
    return undefined;
  }
  return value ? "1" : "0";
}

/** Convenience factory mirroring `new RiteKitClient(options)`. */
export function createClient(options: ClientOptions = {}): RiteKitClient {
  return new RiteKitClient(options);
}
