/**
 * Zero-dependency TypeScript SDK for the Bing Image Search API
 * (`apisguru-apis-microsoft.com-cognitiveservices-imagesearch-1.0-swagger`).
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
  { method: "GET", path: "/images/details", operationId: "Images_Details" },
  { method: "GET", path: "/images/search", operationId: "Images_Search" },
  { method: "GET", path: "/images/trending", operationId: "Images_Trending" },
];

/** Default service root taken from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing/v7.0";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object shape used for response payloads. */
export type JsonRecord = Record<string, unknown>;

/** Adult-content filter values accepted by `safeSearch`. */
export type SafeSearch = "Off" | "Moderate" | "Strict";

/** Image aspect-ratio filter values. */
export type ImageAspect = "All" | "Square" | "Wide" | "Tall";

/** Dominant colour filter values. */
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

/** Recency filter values. */
export type Freshness = "Day" | "Week" | "Month";

/** Content filter values. */
export type ImageContent = "Face" | "Portrait";

/** Image-kind filter values. */
export type ImageType = "AnimatedGif" | "Clipart" | "Line" | "Photo" | "Shopping" | "Transparent";

/** License filter values. */
export type ImageLicense =
  | "All"
  | "Any"
  | "Public"
  | "Share"
  | "ShareCommercially"
  | "Modify"
  | "ModifyCommercially";

/** Size filter values. */
export type ImageSize = "All" | "Small" | "Medium" | "Large" | "Wallpaper";

/** Insight modules requestable from `GET /images/details`. */
export type ImageInsightModule =
  | "All"
  | "BRQ"
  | "Caption"
  | "Collections"
  | "Recipes"
  | "PagesIncluding"
  | "RecognizedEntities"
  | "RelatedSearches"
  | "ShoppingSources"
  | "SimilarImages"
  | "SimilarProducts"
  | "Tags";

/** Crop strategy for the Insights endpoint. */
export type ImageCropType = "Rectangular";

/** Request headers shared by every operation. */
export interface BingHeaders {
  /** Media type of the response (`application/json` or `application/ld+json`). */
  accept?: string;
  /** Comma-delimited list of preferred user-interface languages. */
  acceptLanguage?: string;
  /** Originating user agent. */
  userAgent?: string;
  /** Stable per-user Bing client id echoed back across calls. */
  clientId?: string;
  /** IPv4 or IPv6 address of the client device. */
  clientIp?: string;
  /** Semicolon-delimited geographical location key/value pairs. */
  location?: string;
  /** Value of the `X-BingApis-SDK` header. */
  bingApisSdk?: string;
}

/** Query parameters shared by every operation. */
export interface CommonParams extends BingHeaders {
  /** Two-character country code of the country supplying the results. */
  cc?: string;
  /** Market of the results in `<language>-<country>` form, e.g. `en-US`. */
  mkt?: string;
  /** Adult-content filter. */
  safeSearch?: SafeSearch;
  /** Two-letter ISO 639-1 language code for user-interface strings. */
  setLang?: string;
}

/** Parameters of `GET /images/details`. */
export interface DetailsParams extends CommonParams {
  /** User's search query term. */
  q: string;
  /** Bottom coordinate of the crop region, `0.0` through `1.0`. */
  cab?: number;
  /** Left coordinate of the crop region, `0.0` through `1.0`. */
  cal?: number;
  /** Right coordinate of the crop region, `0.0` through `1.0`. */
  car?: number;
  /** Top coordinate of the crop region, `0.0` through `1.0`. */
  cat?: number;
  /** Crop strategy applied to the coordinates above. */
  ct?: ImageCropType;
  /** Unique image id, returned first in the image list. */
  id?: string;
  /** URL of the image to get insights for. */
  imgUrl?: string;
  /** Insights token of a previously returned image. */
  insightsToken?: string;
  /** Comma-delimited insight modules to request. */
  modules?: readonly ImageInsightModule[];
}

/** Parameters of `GET /images/search`. */
export interface SearchParams extends CommonParams {
  /** User's search query term. */
  q: string;
  /** Aspect-ratio filter. */
  aspect?: ImageAspect;
  /** Dominant-colour filter. */
  color?: ImageColor;
  /** Number of images to return (default 35, maximum 150). */
  count?: number;
  /** Recency filter. */
  freshness?: Freshness;
  /** Exact image height in pixels. */
  height?: number;
  /** Unique image id, returned first in the image list. */
  id?: string;
  /** Content filter. */
  imageContent?: ImageContent;
  /** Image-kind filter. */
  imageType?: ImageType;
  /** License filter. */
  license?: ImageLicense;
  /** Upper bound on file size in bytes. */
  maxFileSize?: number;
  /** Upper bound on image height in pixels. */
  maxHeight?: number;
  /** Upper bound on image width in pixels. */
  maxWidth?: number;
  /** Lower bound on file size in bytes. */
  minFileSize?: number;
  /** Lower bound on image height in pixels. */
  minHeight?: number;
  /** Lower bound on image width in pixels. */
  minWidth?: number;
  /** Zero-based number of images to skip. */
  offset?: number;
  /** Size filter. */
  size?: ImageSize;
  /** Exact image width in pixels. */
  width?: number;
}

/** Parameters of `GET /images/trending`. */
export type TrendingParams = CommonParams;

/** Metadata about one image thumbnail. */
export interface Thumbnail {
  readonly width?: number;
  readonly height?: number;
  readonly url?: string;
}

/** One image result. */
export interface ImageResult extends JsonRecord {
  readonly name?: string;
  readonly contentUrl?: string;
  readonly hostPageUrl?: string;
  readonly thumbnailUrl?: string;
  readonly imageId?: string;
  readonly imageInsightsToken?: string;
  readonly width?: number;
  readonly height?: number;
  readonly thumbnail?: Thumbnail;
}

/** Named list wrapper used throughout Bing responses. */
export interface NamedList<T> extends JsonRecord {
  readonly value?: readonly T[];
}

/** Response of `GET /images/details`. */
export interface ImageInsights extends JsonRecord {
  readonly _type?: string;
  readonly imageInsightsToken?: string;
  readonly bestRepresentativeQuery?: JsonRecord;
  readonly imageCaption?: JsonRecord;
  readonly imageTags?: NamedList<JsonRecord>;
  readonly pagesIncluding?: NamedList<ImageResult>;
  readonly relatedSearches?: NamedList<JsonRecord>;
  readonly visuallySimilarImages?: NamedList<ImageResult>;
}

/** Response of `GET /images/search`. */
export interface Images extends JsonRecord {
  readonly _type?: string;
  readonly totalEstimatedMatches?: number;
  readonly nextOffset?: number;
  readonly value?: readonly ImageResult[];
}

/** One trending category. */
export interface TrendingImagesTile extends JsonRecord {
  readonly title?: string;
  readonly image?: JsonRecord;
  readonly tiles?: readonly JsonRecord[];
}

/** Response of `GET /images/trending`. */
export interface TrendingImages extends JsonRecord {
  readonly _type?: string;
  readonly categories?: readonly TrendingImagesTile[];
}

/** Error payload returned by the API for non-2xx responses. */
export interface ErrorResponse extends JsonRecord {
  readonly _type?: string;
  readonly code?: string;
  readonly message?: string;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller-owned abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link ImagesSearchClient}. */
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

const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const HEADER_NAMES: Record<keyof BingHeaders, string> = {
  accept: "Accept",
  acceptLanguage: "Accept-Language",
  userAgent: "User-Agent",
  clientId: "X-MSEdge-ClientID",
  clientIp: "X-MSEdge-ClientIP",
  location: "X-Search-Location",
  bingApisSdk: "X-BingApis-SDK",
};

const HEADER_KEYS = Object.keys(HEADER_NAMES) as (keyof BingHeaders)[];

function pickHeaders(source: BingHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of HEADER_KEYS) {
    const value = source[key];
    if (value !== undefined && value !== "") {
      out[HEADER_NAMES[key]] = value;
    }
  }
  return out;
}

function compact(source: Record<string, unknown>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    out[key] = Array.isArray(value) ? value.join(",") : (value as QueryValue);
  }
  return out;
}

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Bing Image Search API.
 *
 * @example
 * const client = new ImagesSearchClient({ apiKey: process.env.BING_KEY });
 * const page = await client.imagesSearch({ q: "edgar degas", count: 20 });
 */
export class ImagesSearchClient {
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

  /** `GET /images/details` — insights about a single image. */
  async imagesDetails(params: DetailsParams, options: RequestOptions = {}): Promise<ImageInsights> {
    return this.request<ImageInsights>(
      "GET",
      "/images/details",
      compact({
        q: params.q,
        cab: params.cab,
        cal: params.cal,
        car: params.car,
        cat: params.cat,
        ct: params.ct,
        id: params.id,
        imgUrl: params.imgUrl,
        insightsToken: params.insightsToken,
        modules: params.modules,
        cc: params.cc,
        mkt: params.mkt,
        safeSearch: params.safeSearch,
        setLang: params.setLang,
      }),
      pickHeaders(params),
      options
    );
  }

  /** `GET /images/search` — image results for a query. */
  async imagesSearch(params: SearchParams, options: RequestOptions = {}): Promise<Images> {
    return this.request<Images>(
      "GET",
      "/images/search",
      compact({
        q: params.q,
        aspect: params.aspect,
        color: params.color,
        count: params.count,
        freshness: params.freshness,
        height: params.height,
        id: params.id,
        imageContent: params.imageContent,
        imageType: params.imageType,
        license: params.license,
        maxFileSize: params.maxFileSize,
        maxHeight: params.maxHeight,
        maxWidth: params.maxWidth,
        minFileSize: params.minFileSize,
        minHeight: params.minHeight,
        minWidth: params.minWidth,
        offset: params.offset,
        size: params.size,
        width: params.width,
        cc: params.cc,
        mkt: params.mkt,
        safeSearch: params.safeSearch,
        setLang: params.setLang,
      }),
      pickHeaders(params),
      options
    );
  }

  /** `GET /images/trending` — trending images grouped by category. */
  async imagesTrending(params: TrendingParams = {}, options: RequestOptions = {}): Promise<TrendingImages> {
    return this.request<TrendingImages>(
      "GET",
      "/images/trending",
      compact({
        cc: params.cc,
        mkt: params.mkt,
        safeSearch: params.safeSearch,
        setLang: params.setLang,
      }),
      pickHeaders(params),
      options
    );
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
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

/** Convenience factory mirroring `new ImagesSearchClient(options)`. */
export function createClient(options: ClientOptions = {}): ImagesSearchClient {
  return new ImagesSearchClient(options);
}
