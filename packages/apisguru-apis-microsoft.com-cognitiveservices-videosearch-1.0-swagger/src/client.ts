/**
 * Zero-dependency TypeScript SDK for the Microsoft Cognitive Services
 * Video Search API (`apisguru-apis-microsoft.com-cognitiveservices-videosearch-1.0-swagger`).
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
  { method: "GET", path: "/videos/details", operationId: "Videos_Details" },
  { method: "GET", path: "/videos/search", operationId: "Videos_Search" },
  { method: "GET", path: "/videos/trending", operationId: "Videos_Trending" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Filter values accepted by the video search endpoints. */
export type VideoResolution = "All" | "SD480p" | "HD720p" | "HD1080p";
export type VideoLength = "All" | "Short" | "Medium" | "Long";
export type VideoPricing = "All" | "Free" | "Paid";
export type SafeSearch = "Off" | "Moderate" | "Strict";
export type TextFormat = "Raw" | "Html";
export type Freshness = "Day" | "Week" | "Month";
export type VideoInsightModule = "All" | "RelatedVideos" | "VideoResult";

/** A video entry returned by the API. */
export interface VideoObject {
  readonly name?: string;
  readonly videoId?: string;
  readonly contentUrl?: string;
  readonly hostPageUrl?: string;
  readonly thumbnailUrl?: string;
  readonly viewCount?: number;
  readonly [key: string]: unknown;
}

/** A query suggestion or expansion. */
export interface QueryObject {
  readonly text: string;
  readonly displayText?: string;
  readonly webSearchUrl?: string;
  readonly [key: string]: unknown;
}

/** Paged answer returned by `GET /videos/search`. */
export interface VideosAnswer {
  readonly _type?: string;
  readonly value: readonly VideoObject[];
  readonly totalEstimatedMatches?: number;
  readonly nextOffset?: number;
  readonly queryExpansions?: readonly QueryObject[];
  readonly [key: string]: unknown;
}

/** Insight answer returned by `GET /videos/details`. */
export interface VideoDetailsAnswer {
  readonly _type?: string;
  readonly videoResult?: VideoObject;
  readonly relatedVideos?: { readonly value?: readonly VideoObject[] };
  readonly [key: string]: unknown;
}

/** Trending answer returned by `GET /videos/trending`. */
export interface TrendingVideosAnswer {
  readonly _type?: string;
  readonly bannerTiles?: readonly TrendingTile[];
  readonly categories?: readonly TrendingCategory[];
  readonly [key: string]: unknown;
}

/** One trending tile (image + query). */
export interface TrendingTile {
  readonly image?: { readonly thumbnailUrl?: string; readonly contentUrl?: string };
  readonly query?: QueryObject;
  readonly [key: string]: unknown;
}

/** One trending category grouping. */
export interface TrendingCategory {
  readonly title: string;
  readonly subcategories?: readonly {
    readonly title: string;
    readonly tiles?: readonly TrendingTile[];
  }[];
  readonly [key: string]: unknown;
}

/** Query parameters shared by the three video endpoints. */
export interface VideoParams {
  /** The user's search query string (required by search and details). */
  q?: string;
  /** Number of videos to return (search only, max 105). */
  count?: number;
  /** Zero-based offset for paging (search only). */
  offset?: number;
  /** A video ID used for insights or to pin a video first (search and details). */
  id?: string;
  /** Insights to request (details only). */
  modules?: readonly VideoInsightModule[];
  /** Two-character country code, only `us` is supported. */
  cc?: string;
  /** Market in `<language>-<country>` form, for example `en-US`. */
  mkt?: string;
  resolution?: VideoResolution;
  safeSearch?: SafeSearch;
  setLang?: string;
  textDecorations?: boolean;
  textFormat?: TextFormat;
  freshness?: Freshness;
  length?: VideoLength;
  pricing?: VideoPricing;
}

/** Request headers shared by the three video endpoints. */
export interface VideoHeaders {
  /** Media type of the response (`application/json` or `application/ld+json`). */
  accept?: string;
  acceptLanguage?: string;
  userAgent?: string;
  /** Bing client ID, returned as `X-MSEdge-ClientID` on responses. */
  clientId?: string;
  clientIp?: string;
  /** `lat:<v>;long:<v>;re:<v>` style location descriptor. */
  location?: string;
  /** Value of the required `X-BingApis-SDK` header, defaults to `true`. */
  bingApisSdk?: string;
}

/** Constructor options for {@link VideoSearchClient}. */
export interface ClientOptions {
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
  apiKey?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: VideoHeaders;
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

const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing/v7.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";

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

function setQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length > 0) url.searchParams.set(key, value.join(","));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function headerEntries(headers: VideoHeaders | undefined): [string, string][] {
  if (!headers) return [];
  const out: [string, string][] = [];
  const push = (name: string, value: string | undefined): void => {
    if (value !== undefined && value !== "") out.push([name, value]);
  };
  push("Accept", headers.accept);
  push("Accept-Language", headers.acceptLanguage);
  push("User-Agent", headers.userAgent);
  push("X-MSEdge-ClientID", headers.clientId);
  push("X-MSEdge-ClientIP", headers.clientIp);
  push("X-Search-Location", headers.location);
  push("X-BingApis-SDK", headers.bingApisSdk ?? "true");
  return out;
}

/**
 * Typed client for the Bing / Cognitive Services Video Search API.
 *
 * @example
 * const client = new VideoSearchClient({ apiKey: "..." });
 * const videos = await client.searchVideos({ q: "cars" });
 */
export class VideoSearchClient {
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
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
    setQuery(url, query);
    return url;
  }

  /** `GET /videos/search` — videos relevant to the search query. */
  async searchVideos(
    params: VideoParams & { q: string },
    options: RequestOptions = {}
  ): Promise<VideosAnswer> {
    return this.request<VideosAnswer>("/videos/search", params, options);
  }

  /** `GET /videos/details` — insights about one video, such as related videos. */
  async getVideoDetails(
    params: VideoParams & { q: string },
    options: RequestOptions = {}
  ): Promise<VideoDetailsAnswer> {
    return this.request<VideoDetailsAnswer>("/videos/details", params, options);
  }

  /** `GET /videos/trending` — videos trending across Bing users. */
  async getTrendingVideos(
    params: VideoParams = {},
    options: RequestOptions = {}
  ): Promise<TrendingVideosAnswer> {
    return this.request<TrendingVideosAnswer>("/videos/trending", params, options);
  }

  private async request<T>(
    path: string,
    query: VideoParams,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query });
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined && this.apiKey !== "") {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        for (const [key, value] of headerEntries(options.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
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
        signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new VideoSearchClient(options)`. */
export function createClient(options: ClientOptions = {}): VideoSearchClient {
  return new VideoSearchClient(options);
}
