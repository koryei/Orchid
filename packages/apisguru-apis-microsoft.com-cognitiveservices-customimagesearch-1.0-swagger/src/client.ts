/**
 * Zero-dependency TypeScript SDK for the Bing Custom Image Search API
 * (`apisguru-apis-microsoft.com-cognitiveservices-customimagesearch-1.0-swagger`).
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
  { method: "GET", path: "/images/search", operationId: "CustomInstance_ImageSearch" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Filter images by aspect ratio. */
export type ImageAspect = "All" | "Square" | "Wide" | "Tall";

/** Filter images by dominant colour. */
export type ImageColor =
  | "ColorOnly"
  | "Monochrome"
  | "Black"
  | "Blue"
  | "Brown"
  | "Gray"
  | "Green"
  | "Orange"
  | "Pink"
  | "Purple"
  | "Red"
  | "Teal"
  | "White"
  | "Yellow";

/** Filter images by discovery window. */
export type Freshness = "Day" | "Week" | "Month";

/** Filter images by depicted content. */
export type ImageContent = "Face" | "Portrait";

/** Filter images by image type. */
export type ImageType = "AnimatedGif" | "Clipart" | "Line" | "Photo" | "Shopping" | "Transparent";

/** Filter images by license type. */
export type ImageLicense =
  | "All"
  | "Any"
  | "Public"
  | "Share"
  | "ShareCommercially"
  | "Modify"
  | "ModifyCommercially";

/** Adult-content filter level. */
export type SafeSearch = "Off" | "Moderate" | "Strict";

/** Filter images by size bucket. */
export type ImageSize = "All" | "Small" | "Medium" | "Large" | "Wallpaper";

/** Thumbnail projection of an image. */
export interface ImageThumbnail {
  readonly height?: number;
  readonly width?: number;
}

/** A single image result. */
export interface ImageObject {
  readonly _type?: string;
  readonly accentColor?: string;
  readonly contentSize?: string;
  readonly contentUrl?: string;
  readonly datePublished?: string;
  readonly encodingFormat?: string;
  readonly height?: number;
  readonly hostPageDisplayUrl?: string;
  readonly hostPageUrl?: string;
  readonly imageId?: string;
  readonly imageInsightsToken?: string;
  readonly name?: string;
  readonly thumbnail?: ImageThumbnail;
  readonly thumbnailUrl?: string;
  readonly webSearchUrl?: string;
  readonly width?: number;
}

/** A related query suggestion. */
export interface Query {
  readonly displayText?: string;
  readonly searchLink?: string;
  readonly text: string;
  readonly thumbnail?: ImageObject;
  readonly webSearchUrl?: string;
}

/** Pivot suggestions for a query. */
export interface PivotSuggestion {
  readonly pivot?: string;
  readonly suggestions?: readonly Query[];
}

/** Successful `GET /images/search` payload. */
export interface Images {
  readonly _type?: string;
  readonly id?: string;
  readonly readLink?: string;
  readonly webSearchUrl?: string;
  readonly nextOffset?: number;
  readonly totalEstimatedMatches?: number;
  readonly pivotSuggestions?: readonly PivotSuggestion[];
  readonly queryExpansions?: readonly Query[];
  readonly relatedSearches?: readonly Query[];
  readonly value: readonly ImageObject[];
}

/** A single error entry of an {@link ErrorResponse}. */
export interface BingError {
  readonly code?: string;
  readonly message?: string;
  readonly moreDetails?: string;
  readonly parameter?: string;
  readonly subCode?: string;
  readonly value?: string;
}

/** Error payload returned by the API on failure. */
export interface ErrorResponse {
  readonly _type?: string;
  readonly id?: string;
  readonly errors: readonly BingError[];
}

/** Header values accepted by `GET /images/search`. */
export interface SearchHeaders {
  /** Response media type, e.g. `application/json` or `application/ld+json`. */
  accept?: string;
  /** Comma-delimited UI languages; requires `countryCode`. */
  acceptLanguage?: string;
  /** User agent string forwarded to Bing. */
  userAgent?: string;
  /** Bing client id used to keep flight assignment stable. */
  clientId?: string;
  /** IPv4/IPv6 address of the client device. */
  clientIp?: string;
  /** Semicolon-delimited `key:value` location pairs (`lat`, `long`, `re` required). */
  location?: string;
}

/** Parameters accepted by {@link OrchidClient.customInstanceImageSearch}. */
export interface ImageSearchParams {
  /** The identifier for the custom search configuration (required). */
  customConfig: string;
  /** The user's search query term (required). */
  q: string;
  aspect?: ImageAspect;
  color?: ImageColor;
  /** Two character country code (`cc`). */
  countryCode?: string;
  count?: number;
  freshness?: Freshness;
  height?: number;
  /** Image id to promote to the first result position. */
  id?: string;
  imageContent?: ImageContent;
  imageType?: ImageType;
  license?: ImageLicense;
  /** Market in `<language>-<country>` form (`mkt`). */
  market?: string;
  maxFileSize?: number;
  maxHeight?: number;
  maxWidth?: number;
  minFileSize?: number;
  minHeight?: number;
  minWidth?: number;
  offset?: number;
  safeSearch?: SafeSearch;
  setLang?: string;
  size?: ImageSize;
  width?: number;
  /** Swagger compliance header `X-BingApis-SDK` (only `"true"` is valid). */
  bingApisSdk?: "true";
  /** Per-call subscription key overriding the client key. */
  apiKey?: string;
  headers?: SearchHeaders;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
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

const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bingcustomsearch/v7.0";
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

/**
 * Typed client for the Bing Custom Image Search API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.BING_KEY });
 * const images = await client.customInstanceImageSearch({ customConfig: "cfg", q: "orchids" });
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

  /** `GET /images/search` — customised image search results. */
  async customInstanceImageSearch(
    params: ImageSearchParams,
    options: RequestOptions = {}
  ): Promise<Images> {
    if (!params.customConfig) {
      throw new Error("customConfig is required");
    }
    if (!params.q) {
      throw new Error("q is required");
    }
    const query: Record<string, QueryValue> = {
      customConfig: params.customConfig,
      q: params.q,
      aspect: params.aspect,
      color: params.color,
      cc: params.countryCode,
      count: params.count,
      freshness: params.freshness,
      height: params.height,
      id: params.id,
      imageContent: params.imageContent,
      imageType: params.imageType,
      license: params.license,
      mkt: params.market,
      maxFileSize: params.maxFileSize,
      maxHeight: params.maxHeight,
      maxWidth: params.maxWidth,
      minFileSize: params.minFileSize,
      minHeight: params.minHeight,
      minWidth: params.minWidth,
      offset: params.offset,
      safeSearch: params.safeSearch,
      setLang: params.setLang,
      size: params.size,
      width: params.width,
    };
    const extra: Record<string, string> = { "X-BingApis-SDK": params.bingApisSdk ?? "true" };
    const h = params.headers;
    if (h?.accept) extra["Accept"] = h.accept;
    if (h?.acceptLanguage) extra["Accept-Language"] = h.acceptLanguage;
    if (h?.userAgent) extra["User-Agent"] = h.userAgent;
    if (h?.clientId) extra["X-MSEdge-ClientID"] = h.clientId;
    if (h?.clientIp) extra["X-MSEdge-ClientIP"] = h.clientIp;
    if (h?.location) extra["X-Search-Location"] = h.location;
    const key = params.apiKey ?? this.apiKey;
    if (key) {
      extra[SUBSCRIPTION_HEADER] = key;
    }
    return this.request<Images>("GET", "/images/search", query, extra, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string>,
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
