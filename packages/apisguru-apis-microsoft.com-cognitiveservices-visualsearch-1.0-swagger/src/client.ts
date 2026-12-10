/**
 * Zero-dependency TypeScript SDK for the Microsoft Visual Search API.
 * Uses only Web Standards: fetch, URL, Headers, FormData, Blob, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/images/visualsearch", operationId: "Images_VisualSearch" },
];

export type SafeSearch = "Off" | "Moderate" | "Strict";

export interface CropArea {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface ImageInfo {
  cropArea?: CropArea;
  imageInsightsToken?: string;
  url?: string;
}

export interface Filters {
  site?: string;
}

export interface KnowledgeRequest {
  filters?: Filters;
}

export interface VisualSearchRequest {
  imageInfo?: ImageInfo;
  knowledgeRequest?: KnowledgeRequest;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface NormalizedQuadrilateral {
  topLeft?: Point2D;
  topRight?: Point2D;
  bottomRight?: Point2D;
  bottomLeft?: Point2D;
}

export interface ImageTagRegion {
  queryRectangle?: NormalizedQuadrilateral;
  displayRectangle?: NormalizedQuadrilateral;
}

export interface AggregateRating {
  bestRating?: number;
  ratingValue?: number;
  reviewCount?: number;
  text?: string;
}

export interface Organization {
  name?: string;
  url?: string;
}

export interface Offer {
  aggregateRating?: AggregateRating;
  availability?: string;
  lastUpdated?: string;
  price?: number;
  priceCurrency?: string;
  seller?: Organization;
  name?: string;
  url?: string;
}

export interface AggregateOffer extends Offer {
  offers?: Offer[];
}

export interface ImagesImageMetadata {
  aggregateOffer?: AggregateOffer;
  recipeSourcesCount?: number;
  shoppingSourcesCount?: number;
}

export interface ImageObject {
  accentColor?: string;
  contentSize?: string;
  contentUrl?: string;
  encodingFormat?: string;
  height?: number;
  width?: number;
  hostPageDisplayUrl?: string;
  hostPageUrl?: string;
  imageId?: string;
  imageInsightsToken?: string;
  insightsMetadata?: ImagesImageMetadata;
  name?: string;
  thumbnail?: ImageObject;
  thumbnailUrl?: string;
  visualWords?: string;
}

export interface Thing {
  alternateName?: string;
  bingId?: string;
  description?: string;
  image?: ImageObject;
  name?: string;
  url?: string;
  id?: string;
  readLink?: string;
  webSearchUrl?: string;
  text?: string;
  thumbnailUrl?: string;
  datePublished?: string;
  provider?: Thing[];
}

export interface Recipe extends Thing {
  cookTime?: string;
  prepTime?: string;
  totalTime?: string;
}

export interface Query extends Thing {
  displayText?: string;
  searchLink?: string;
}

export interface RecipesModule {
  value?: Recipe[];
}

export interface RelatedSearchesModule {
  value?: Query[];
}

export interface ImagesModule {
  value?: ImageObject[];
}

export interface ImageAction {
  _type?: string;
  actionType?: string;
  displayName?: string;
  isTopAction?: boolean;
  serviceUrl?: string;
  result?: Thing[];
  data?: AggregateOffer | ImagesModule | RecipesModule | RelatedSearchesModule;
}

export interface ImageTag extends Thing {
  actions?: ImageAction[];
  boundingBox?: ImageTagRegion;
  displayName?: string;
}

export interface ImageKnowledge {
  _type?: string;
  id?: string;
  readLink?: string;
  webSearchUrl?: string;
  image?: ImageObject;
  tags?: ImageTag[];
}

export interface ErrorDetail {
  code?: string;
  message?: string;
  moreDetails?: string;
  parameter?: string;
  subCode?: string;
  value?: string;
}

export interface ErrorResponse {
  _type?: string;
  id?: string;
  readLink?: string;
  webSearchUrl?: string;
  errors?: ErrorDetail[];
}

export type ImageBinary = Blob | Uint8Array | ArrayBuffer | string;

export interface VisualSearchParams {
  /** Ocp-Apim-Subscription-Key. Falls back to the client-level key when omitted. */
  subscriptionKey?: string;
  /** JSON encoded VisualSearchRequest form field. */
  knowledgeRequest?: string | VisualSearchRequest;
  /** Image binary form field (name "image"). */
  image?: ImageBinary;
  /** Market code such as en-US. */
  market?: string;
  safeSearch?: SafeSearch;
  /** ISO 639-1 two letter language code for user interface strings. */
  setLang?: string;
  accept?: string;
  acceptLanguage?: string;
  clientId?: string;
  clientIp?: string;
  location?: string;
  userAgent?: string;
  signal?: AbortSignal;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  subscriptionKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

export const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing/v7.0";

function resolveBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = resolveBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function toBlob(value: ImageBinary): Blob {
  if (typeof value === "string") return new Blob([value]);
  if (value instanceof Blob) return value;
  const source = value instanceof ArrayBuffer ? new Uint8Array(value) : value;
  const copy = new Uint8Array(new ArrayBuffer(source.length));
  copy.set(source);
  return new Blob([copy]);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class VisualSearchClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly subscriptionKey: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.subscriptionKey = options.subscriptionKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private buildBody(params: VisualSearchParams): FormData {
    const form = new FormData();
    if (params.knowledgeRequest !== undefined) {
      const raw =
        typeof params.knowledgeRequest === "string"
          ? params.knowledgeRequest
          : JSON.stringify(params.knowledgeRequest);
      form.append("knowledgeRequest", raw);
    }
    if (params.image !== undefined) {
      form.append("image", toBlob(params.image), "image");
    }
    return form;
  }

  private buildHeaders(params: VisualSearchParams, key: string): Headers {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeaderValue(value));
    }
    headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(key));
    headers.set("X-BingApis-SDK", "true");
    if (params.accept !== undefined) headers.set("Accept", sanitizeHeaderValue(params.accept));
    if (params.acceptLanguage !== undefined) {
      headers.set("Accept-Language", sanitizeHeaderValue(params.acceptLanguage));
    }
    if (params.clientId !== undefined) {
      headers.set("X-MSEdge-ClientID", sanitizeHeaderValue(params.clientId));
    }
    if (params.clientIp !== undefined) {
      headers.set("X-MSEdge-ClientIP", sanitizeHeaderValue(params.clientIp));
    }
    if (params.location !== undefined) {
      headers.set("X-Search-Location", sanitizeHeaderValue(params.location));
    }
    if (params.userAgent !== undefined) {
      headers.set("User-Agent", sanitizeHeaderValue(params.userAgent));
    }
    return headers;
  }

  private async request(params: VisualSearchParams): Promise<ImageKnowledge> {
    const key = params.subscriptionKey ?? this.subscriptionKey;
    if (!key) {
      throw new Error("subscriptionKey is required");
    }
    const url = buildUrl(this.baseUrl, "/images/visualsearch", {
      mkt: params.market,
      safeSearch: params.safeSearch,
      setLang: params.setLang,
    });
    const body = this.buildBody(params);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.buildHeaders(params, key);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text,
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as ImageKnowledge;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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
        params.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Discover insights about an image (POST /images/visualsearch). */
  async visualSearch(params: VisualSearchParams = {}): Promise<ImageKnowledge> {
    return this.request(params);
  }
}

export function createClient(options: ClientOptions = {}): VisualSearchClient {
  return new VisualSearchClient(options);
}
