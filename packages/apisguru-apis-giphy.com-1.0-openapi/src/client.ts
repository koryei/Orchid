/**
 * Zero-dependency TypeScript SDK for the Giphy API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Image {
  frames?: string;
  height?: string;
  mp4?: string;
  mp4_size?: string;
  size?: string;
  url?: string;
  webp?: string;
  webp_size?: string;
  width?: string;
}

export interface Images {
  downsized?: Image;
  downsized_large?: Image;
  downsized_medium?: Image;
  downsized_small?: Image;
  downsized_still?: Image;
  fixed_height?: Image;
  fixed_height_downsampled?: Image;
  fixed_height_small?: Image;
  fixed_height_small_still?: Image;
  fixed_height_still?: Image;
  fixed_width?: Image;
  fixed_width_downsampled?: Image;
  fixed_width_small?: Image;
  fixed_width_small_still?: Image;
  fixed_width_still?: Image;
  looping?: Image;
  original?: Image;
  original_still?: Image;
  preview?: Image;
  preview_gif?: Image;
}

export interface User {
  avatar_url?: string;
  banner_url?: string;
  display_name?: string;
  profile_url?: string;
  twitter?: string;
  username?: string;
}

export interface Gif {
  bitly_url?: string;
  content_url?: string;
  create_datetime?: string;
  embded_url?: string;
  featured_tags?: string[];
  id?: string;
  images?: Images;
  import_datetime?: string;
  rating?: string;
  slug?: string;
  source?: string;
  source_post_url?: string;
  source_tld?: string;
  tags?: string[];
  trending_datetime?: string;
  type?: "gif";
  update_datetime?: string;
  url?: string;
  user?: User;
  username?: string;
}

export interface Meta {
  msg?: string;
  response_id?: string;
  status?: number;
}

export interface Pagination {
  count?: number;
  offset?: number;
  total_count?: number;
}

export interface GifCollection {
  data?: Gif[];
  meta?: Meta;
  pagination?: Pagination;
}

export interface GifEnvelope {
  data?: Gif;
  meta?: Meta;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface ApiKeyParam {
  apiKey?: string;
}

export interface GetGifsByIdParams extends ApiKeyParam {
  ids?: string;
}

export interface RandomGifParams extends ApiKeyParam {
  tag?: string;
  rating?: string;
}

export interface SearchGifsParams extends ApiKeyParam {
  q: string;
  limit?: number;
  offset?: number;
  rating?: string;
  lang?: string;
}

export interface TranslateGifParams extends ApiKeyParam {
  s: string;
}

export interface TrendingGifsParams extends ApiKeyParam {
  limit?: number;
  offset?: number;
  rating?: string;
}

export interface GetGifByIdParams extends ApiKeyParam {
  gifId: number;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/gifs", operationId: "getGifsById" },
  { method: "GET", path: "/gifs/random", operationId: "randomGif" },
  { method: "GET", path: "/gifs/search", operationId: "searchGifs" },
  { method: "GET", path: "/gifs/translate", operationId: "translateGif" },
  { method: "GET", path: "/gifs/trending", operationId: "trendingGifs" },
  { method: "GET", path: "/gifs/{gifId}", operationId: "getGifById" },
  { method: "GET", path: "/stickers/random", operationId: "randomSticker" },
  { method: "GET", path: "/stickers/search", operationId: "searchStickers" },
  { method: "GET", path: "/stickers/translate", operationId: "translateSticker" },
  { method: "GET", path: "/stickers/trending", operationId: "trendingStickers" },
];

const DEFAULT_BASE_URL = "https://api.giphy.com/v1";

type QueryValue = string | number | undefined;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function fillPath(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requireString(value: string | undefined, name: string): string {
  if (value === undefined || value.trim() === "") {
    throw new Error(`${name} is required`);
  }
  return value;
}

function requireGifId(value: number): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error("gifId must be a positive integer");
  }
  return value;
}

export class GiphyClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private authKey(override: string | undefined): string {
    return requireString(override ?? this.apiKey, "apiKey");
  }

  private async request<T>(method: string, path: string, query: Record<string, QueryValue>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private collection(
    path: string,
    params: ApiKeyParam,
    query: Record<string, QueryValue>
  ): Promise<GifCollection> {
    return this.request<GifCollection>("GET", path, { ...query, api_key: this.authKey(params.apiKey) });
  }

  private envelope(path: string, params: ApiKeyParam, query: Record<string, QueryValue>): Promise<GifEnvelope> {
    return this.request<GifEnvelope>("GET", path, { ...query, api_key: this.authKey(params.apiKey) });
  }

  /** Get GIFs by ID (GET /gifs). */
  async getGifsById(params: GetGifsByIdParams = {}): Promise<GifCollection> {
    return this.collection("/gifs", params, { ids: params.ids });
  }

  /** Random GIF (GET /gifs/random). */
  async randomGif(params: RandomGifParams = {}): Promise<GifEnvelope> {
    return this.envelope("/gifs/random", params, { tag: params.tag, rating: params.rating });
  }

  /** Search GIFs (GET /gifs/search). */
  async searchGifs(params: SearchGifsParams): Promise<GifCollection> {
    requireString(params.q, "q");
    return this.collection("/gifs/search", params, {
      q: params.q,
      limit: params.limit,
      offset: params.offset,
      rating: params.rating,
      lang: params.lang,
    });
  }

  /** Translate phrase to GIF (GET /gifs/translate). */
  async translateGif(params: TranslateGifParams): Promise<GifEnvelope> {
    requireString(params.s, "s");
    return this.envelope("/gifs/translate", params, { s: params.s });
  }

  /** Trending GIFs (GET /gifs/trending). */
  async trendingGifs(params: TrendingGifsParams = {}): Promise<GifCollection> {
    return this.collection("/gifs/trending", params, {
      limit: params.limit,
      offset: params.offset,
      rating: params.rating,
    });
  }

  /** Get GIF by ID (GET /gifs/{gifId}). */
  async getGifById(params: GetGifByIdParams): Promise<GifEnvelope> {
    const gifId = requireGifId(params.gifId);
    return this.envelope(fillPath("/gifs/{gifId}", { gifId }), params, {});
  }

  /** Random Sticker (GET /stickers/random). */
  async randomSticker(params: RandomGifParams = {}): Promise<GifEnvelope> {
    return this.envelope("/stickers/random", params, { tag: params.tag, rating: params.rating });
  }

  /** Search Stickers (GET /stickers/search). */
  async searchStickers(params: SearchGifsParams): Promise<GifCollection> {
    requireString(params.q, "q");
    return this.collection("/stickers/search", params, {
      q: params.q,
      limit: params.limit,
      offset: params.offset,
      rating: params.rating,
      lang: params.lang,
    });
  }

  /** Translate phrase to Sticker (GET /stickers/translate). */
  async translateSticker(params: TranslateGifParams): Promise<GifEnvelope> {
    requireString(params.s, "s");
    return this.envelope("/stickers/translate", params, { s: params.s });
  }

  /** Trending Stickers (GET /stickers/trending). */
  async trendingStickers(params: TrendingGifsParams = {}): Promise<GifCollection> {
    return this.collection("/stickers/trending", params, {
      limit: params.limit,
      offset: params.offset,
      rating: params.rating,
    });
  }
}

export function createClient(options: ClientOptions = {}): GiphyClient {
  return new GiphyClient(options);
}
