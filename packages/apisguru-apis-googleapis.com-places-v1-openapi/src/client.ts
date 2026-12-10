/**
 * Zero-dependency TypeScript SDK for the Google Places API (New) v1
 * (`apisguru-apis-googleapis.com-places-v1-openapi`).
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
  { method: "POST", path: "/v1/places:autocomplete", operationId: "places.places.autocomplete" },
  { method: "POST", path: "/v1/places:searchNearby", operationId: "places.places.searchNearby" },
  { method: "POST", path: "/v1/places:searchText", operationId: "places.places.searchText" },
  { method: "GET", path: "/v1/{name}", operationId: "places.places.photos.getMedia" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Google API system query parameters. */
export interface CommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** An object that represents a latitude/longitude pair. */
export interface LatLng {
  latitude?: number;
  longitude?: number;
}

/** Circle with a LatLng as center and radius. */
export interface Circle {
  center?: LatLng;
  radius?: number;
}

/** A latitude-longitude viewport, represented by two opposite points. */
export interface Viewport {
  low?: LatLng;
  high?: LatLng;
}

/** Request proto for AutocompletePlaces. */
export interface AutocompletePlacesRequest {
  input: string;
  includeQueryPredictions?: boolean;
  includedPrimaryTypes?: string[];
  includedRegionCodes?: string[];
  inputOffset?: number;
  languageCode?: string;
  locationBias?: { circle?: Circle; rectangle?: Viewport };
  locationRestriction?: { circle?: Circle; rectangle?: Viewport };
  origin?: LatLng;
  regionCode?: string;
  sessionToken?: string;
}

/** Identifies a substring within a given text. */
export interface StringRange {
  startOffset?: number;
  endOffset?: number;
}

/** Text representing a Place or query prediction. */
export interface FormattableText {
  text?: string;
  matches?: StringRange[];
}

/** Breakdown of a prediction into main and secondary text. */
export interface StructuredFormat {
  mainText?: FormattableText;
  secondaryText?: FormattableText;
}

/** Prediction results for a Place Autocomplete prediction. */
export interface PlacePrediction {
  place?: string;
  placeId?: string;
  text?: FormattableText;
  structuredFormat?: StructuredFormat;
  types?: string[];
  distanceMeters?: number;
}

/** Prediction results for a Query Autocomplete prediction. */
export interface QueryPrediction {
  text?: FormattableText;
  structuredFormat?: StructuredFormat;
}

/** An Autocomplete suggestion result. */
export interface AutocompleteSuggestion {
  placePrediction?: PlacePrediction;
  queryPrediction?: QueryPrediction;
}

/** Response proto for AutocompletePlaces. */
export interface AutocompletePlacesResponse {
  suggestions?: AutocompleteSuggestion[];
}

/** All the information representing a Place. */
export interface Place {
  id?: string;
  name?: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  adrFormatAddress?: string;
  location?: LatLng;
  viewport?: Viewport;
  types?: string[];
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string; languageCode?: string };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  googleMapsUri?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  businessStatus?: string;
  utcOffsetMinutes?: number;
  photos?: Photo[];
  readonly [field: string]: unknown;
}

/** Information about a photo of a place. */
export interface Photo {
  name?: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions?: AuthorAttribution[];
}

/** Information about the author of user generated content. */
export interface AuthorAttribution {
  displayName?: string;
  uri?: string;
  photoUri?: string;
}

/** Request proto for Search Nearby. */
export interface SearchNearbyRequest {
  locationRestriction: { circle?: Circle };
  includedTypes?: string[];
  excludedTypes?: string[];
  includedPrimaryTypes?: string[];
  excludedPrimaryTypes?: string[];
  maxResultCount?: number;
  languageCode?: string;
  regionCode?: string;
  rankPreference?: "RANK_PREFERENCE_UNSPECIFIED" | "DISTANCE" | "POPULARITY";
}

/** Response proto for Search Nearby. */
export interface SearchNearbyResponse {
  places?: Place[];
}

/** Request proto for SearchText. */
export interface SearchTextRequest {
  textQuery: string;
  includedType?: string;
  languageCode?: string;
  locationBias?: { circle?: Circle; rectangle?: Viewport };
  locationRestriction?: { rectangle?: Viewport };
  maxResultCount?: number;
  minRating?: number;
  openNow?: boolean;
  priceLevels?: string[];
  rankPreference?: "RANK_PREFERENCE_UNSPECIFIED" | "DISTANCE" | "RELEVANCE";
  regionCode?: string;
  strictTypeFiltering?: boolean;
}

/** Response proto for SearchText. */
export interface SearchTextResponse {
  places?: Place[];
}

/** A photo media from Places API. */
export interface PhotoMedia {
  name?: string;
  photoUri?: string;
}

/** Parameters accepted by {@link OrchidClient.getPhotoMedia}. */
export interface PhotoMediaParams extends CommonParams {
  maxHeightPx?: number;
  maxWidthPx?: number;
  skipHttpRedirect?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent as `Authorization`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://places.googleapis.com";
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

function commonQuery(params: CommonParams | undefined): Record<string, QueryValue> {
  if (!params) {
    return {};
  }
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

function encodeResourceName(name: string): string {
  if (name.length === 0) {
    throw new Error("Resource name must not be empty");
  }
  const segments = name.split("/");
  for (const segment of segments) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error("Invalid resource name segment");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Typed client for the Google Places API (New) v1.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.PLACES_KEY });
 * const res = await client.searchText({ textQuery: "coffee in Sydney" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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

  /** `POST /v1/places:autocomplete` — returns predictions for the given input. */
  async autocompletePlaces(
    body: AutocompletePlacesRequest,
    params?: CommonParams,
    options: RequestOptions = {}
  ): Promise<AutocompletePlacesResponse> {
    return this.request<AutocompletePlacesResponse>(
      "POST",
      "/v1/places:autocomplete",
      this.withKey(commonQuery(params)),
      body,
      options
    );
  }

  /** `POST /v1/places:searchNearby` — search for places near a location. */
  async searchNearby(
    body: SearchNearbyRequest,
    params?: CommonParams,
    options: RequestOptions = {}
  ): Promise<SearchNearbyResponse> {
    return this.request<SearchNearbyResponse>(
      "POST",
      "/v1/places:searchNearby",
      this.withKey(commonQuery(params)),
      body,
      options
    );
  }

  /** `POST /v1/places:searchText` — text query based place search. */
  async searchText(
    body: SearchTextRequest,
    params?: CommonParams,
    options: RequestOptions = {}
  ): Promise<SearchTextResponse> {
    return this.request<SearchTextResponse>(
      "POST",
      "/v1/places:searchText",
      this.withKey(commonQuery(params)),
      body,
      options
    );
  }

  /** `GET /v1/{name}` — get a photo media with a photo reference string. */
  async getPhotoMedia(
    name: string,
    params: PhotoMediaParams = {},
    options: RequestOptions = {}
  ): Promise<PhotoMedia> {
    const path = `/v1/${encodeResourceName(name)}`;
    const query: Record<string, QueryValue> = {
      ...commonQuery(params),
      maxHeightPx: params.maxHeightPx,
      maxWidthPx: params.maxWidthPx,
      skipHttpRedirect: params.skipHttpRedirect,
    };
    return this.request<PhotoMedia>("GET", path, this.withKey(query), undefined, options);
  }

  private withKey(query: Record<string, QueryValue>): Record<string, QueryValue> {
    if (query.key === undefined && this.apiKey !== undefined) {
      return { ...query, key: this.apiKey };
    }
    return query;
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
