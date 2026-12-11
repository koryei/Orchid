/**
 * Zero-dependency TypeScript SDK for the TomTom Search API.
 *
 * Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`). Every
 * operation is generated from one compact route table, and every untrusted
 * value is validated before it can reach the network.
 */

import {
  assertBaseUrl,
  assertPayloadSize,
  hasControlChars,
  isUnsafeKey,
  sanitizeHeaderValue,
  sanitizePathValue,
  sanitizeQueryValue,
  serializeBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or path parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Response formats supported by the `ext` path parameter. */
export type ExtFormat = "json" | "jsonp" | "js" | "xml";

/** Geopolitical view used when a map has disputed borders. */
export type View = "Unified" | "IN" | "PK" | "IL" | "MA";

/** Parameters shared by every operation (path parameters plus open query passthrough). */
export interface CommonParams {
  versionNumber?: number;
  ext?: ExtFormat;
  [param: string]: ParamValue;
}

/** Query parameters shared by the search, geocode and POI operations. */
export interface SearchParams extends CommonParams {
  typeahead?: boolean;
  limit?: number;
  ofs?: number;
  countrySet?: string;
  lat?: number;
  lon?: number;
  radius?: number;
  topLeft?: string;
  btmRight?: string;
  language?: string;
  extendedPostalCodesFor?: string;
  minFuzzyLevel?: number;
  maxFuzzyLevel?: number;
  idxSet?: string;
  view?: View;
  storeResult?: boolean;
}

/** Parameters of `getAdditionalData`. */
export interface AdditionalDataParams extends CommonParams {
  geometries: string;
  geometriesZoom?: number;
}

/** Parameters of the geometry based search operations. */
export interface GeometrySearchParams extends SearchParams {
  geometryList?: string;
}

/** Parameters of the GET variant of `geometryFilter`. */
export interface GeometryFilterParams extends CommonParams {
  geometryList: string;
  poiList: string;
}

/** Parameters of `nearbySearch`. */
export interface NearbySearchParams extends SearchParams {
  lat: number;
  lon: number;
}

/** Parameters of `geocode`. */
export interface GeocodeParams extends SearchParams {
  storeResult?: boolean;
}

/** Parameters of `reverseGeocode`. */
export interface ReverseGeocodeParams extends CommonParams {
  spatialKeys?: boolean;
  returnSpeedLimit?: boolean;
  heading?: number;
  radius?: number;
  number?: string;
  returnRoadUse?: boolean;
  roadUse?: string;
  callback?: string;
  language?: string;
}

/** Parameters of `reverseGeocodeCrossStreet`. */
export interface CrossStreetParams extends CommonParams {
  limit?: number;
  spatialKeys?: boolean;
  heading?: number;
  radius?: number;
  language?: string;
}

/** Parameters of the GET variant of `routedFilter`. */
export interface RoutedFilterParams extends CommonParams {
  poiList: string;
  routingTimeout?: number;
}

/** Parameters of `routedSearch`. */
export interface RoutedSearchParams extends SearchParams {
  multiplier?: number;
  routingTimeout?: number;
}

/** Parameters of `searchAlongRoute`. */
export interface AlongRouteParams extends CommonParams {
  maxDetourTime: number;
  limit?: number;
}

/** Parameters of `structuredGeocode`. */
export interface StructuredGeocodeParams extends CommonParams {
  countryCode: string;
  limit?: number;
  ofs?: number;
  streetNumber?: string;
  streetName?: string;
  crossStreet?: string;
  municipality?: string;
  municipalitySubdivision?: string;
  countryTertiarySubdivision?: string;
  countrySecondarySubdivision?: string;
  countrySubdivision?: string;
  postalCode?: string;
  language?: string;
  extendedPostalCodesFor?: string;
}

/** Position expressed in decimal degrees. */
export interface Position {
  readonly lat?: number;
  readonly lon?: number;
}

/** One geometry of a filter or search request. */
export interface Geometry {
  readonly type: string;
  readonly position?: string;
  readonly radius?: number;
  readonly vertices?: readonly string[];
}

/** One POI entry of a filter request. */
export interface PoiEntry {
  readonly poi?: { readonly name?: string };
  readonly address?: { readonly freeformAddress?: string };
  readonly position?: Position;
}

/** Body of `geometryFilterPost`. */
export interface GeometryFilterRequest {
  readonly geometryList?: readonly Geometry[];
  readonly poiList?: readonly PoiEntry[];
}

/** Body of `geometrySearchPost`. */
export interface GeometrySearchRequest {
  readonly geometryList?: readonly Geometry[];
}

/** Body of `routedFilterPost`. */
export interface PoiListRequest {
  readonly poiList?: readonly PoiEntry[];
}

/** Body of `searchAlongRoute`. */
export interface AlongRouteRequest {
  readonly route?: { readonly points?: readonly Position[] };
}

/** One search hit returned by the Search API. */
export interface SearchResult {
  readonly type?: string;
  readonly id?: string;
  readonly score?: number;
  readonly dist?: number;
  readonly poi?: { readonly name?: string; readonly phone?: string; readonly url?: string };
  readonly address?: {
    readonly freeformAddress?: string;
    readonly countryCode?: string;
    readonly country?: string;
    readonly municipality?: string;
    readonly postalCode?: string;
    readonly streetName?: string;
    readonly streetNumber?: string;
  };
  readonly position?: Position;
  readonly viewport?: { readonly topLeftPoint?: Position; readonly btmRightPoint?: Position };
}

/** Envelope returned by the search, geocode and filter operations. */
export interface SearchResponse {
  readonly summary?: {
    readonly query?: string;
    readonly queryType?: string;
    readonly numResults?: number;
    readonly offset?: number;
    readonly totalResults?: number;
    readonly fuzzyLevel?: number;
    readonly geoBias?: Position;
  };
  readonly results?: readonly SearchResult[];
}

/** One reverse geocoded address. */
export interface ReverseGeocodeAddress {
  readonly address?: SearchResult["address"];
  readonly position?: string;
  readonly roadUse?: readonly string[];
  readonly speedLimit?: string;
}

/** Envelope returned by the reverse geocoding operations. */
export interface ReverseGeocodeResponse {
  readonly summary?: SearchResponse["summary"];
  readonly addresses?: readonly ReverseGeocodeAddress[];
}

/** Envelope returned by the additional data operation. */
export interface AdditionalDataResponse {
  readonly geometryData?: Readonly<Record<string, unknown>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** TomTom API key, sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.tomtom.com";
const DEFAULT_VERSION = 2;
const DEFAULT_EXT = "json";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([a-zA-Z]+)\}/g;
const PATH_ONLY = new Set<string>(["versionNumber", "ext"]);
const SECRET = /key|token|secret|password|authorization/i;
const REDACTED = "[REDACTED]";
const ORIGIN_MISMATCH = "URL origin mismatch (SSRF blocked)";
const PREFIX = "/search/{versionNumber}/";

interface Route {
  readonly method: string;
  readonly path: string;
  readonly op: string;
  readonly keys: readonly string[];
}

/**
 * One `METHOD tail operationId` entry per OpenAPI operation. The full path is
 * `PREFIX + tail + ".{ext}"`, so shared segments are stored exactly once.
 */
const ROUTES: readonly Route[] = [
  "GET additionalData getAdditionalData",
  "GET cS/{category} categorySearchLowBandwidth",
  "GET categorySearch/{query} categorySearch",
  "GET geocode/{query} geocode",
  "GET geometryFilter geometryFilter",
  "POST geometryFilter geometryFilterPost",
  "GET geometrySearch/{query} geometrySearch",
  "POST geometrySearch/{query} geometrySearchPost",
  "GET nearbySearch/ nearbySearch",
  "GET poiSearch/{query} poiSearch",
  "GET reverseGeocode/crossStreet/{position} reverseGeocodeCrossStreet",
  "GET reverseGeocode/{position} reverseGeocode",
  "GET routedFilter/{position}/{heading} routedFilter",
  "POST routedFilter/{position}/{heading} routedFilterPost",
  "GET routedSearch/{query}/{position}/{heading} routedSearch",
  "GET s/{query} searchLowBandwidth",
  "GET search/{query} fuzzySearch",
  "POST searchAlongRoute/{query} searchAlongRoute",
  "GET structuredGeocode structuredGeocode",
].map((entry) => {
  const [method = "", tail = "", op = ""] = entry.split(" ");
  return {
    method,
    path: `${PREFIX}${tail}.{ext}`,
    op,
    keys: [...tail.matchAll(/\{([a-zA-Z]+)\}/g)].map((match) => match[1] ?? ""),
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(({ method, path, op }) => ({
  method,
  path,
  operationId: op,
}));

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function pathValue(value: ParamValue, fallback: string): string {
  return value === undefined || value === null || value === "" ? fallback : String(value);
}

function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(PATH_PARAM, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(sanitizePathValue(key, String(value)));
  });
}

function queryOf(params: Record<string, ParamValue>): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (PATH_ONLY.has(key) || value === undefined || value === null || value === "") continue;
    if (isUnsafeKey(key)) {
      throw new Error("Unsafe query parameter name rejected");
    }
    out[key] = value;
  }
  return out;
}

function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    for (const key of [...parsed.searchParams.keys()]) {
      if (SECRET.test(key)) parsed.searchParams.set(key, REDACTED);
    }
    return parsed.toString();
  } catch {
    return REDACTED;
  }
}

function redactBody(body: unknown): unknown {
  if (body === null || typeof body !== "object") return body;
  if (Array.isArray(body)) return body.map((entry) => redactBody(entry));
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    out[key] = SECRET.test(key) ? REDACTED : redactBody(value);
  }
  return out;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    assertPayloadSize(text);
  } catch {
    throw new ApiError("Response payload too large", ok ? 200 : 413, undefined);
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, undefined);
    return text;
  }
}

/** Typed client for the TomTom Search API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  private readonly headers: Record<string, string>;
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
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
      throw new Error(ORIGIN_MISMATCH);
    }
    const base = assertBaseUrl(this.baseUrl);
    let url: URL;
    try {
      url = new URL(`${base}${path}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (url.origin !== new URL(base).origin || url.username !== "" || url.password !== "") {
      throw new Error(ORIGIN_MISMATCH);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") continue;
      if (isUnsafeKey(key)) {
        throw new Error("Unsafe query parameter name rejected");
      }
      url.searchParams.set(key, sanitizeQueryValue(String(value)));
    }
    if (this.apiKey !== undefined && this.apiKey !== "") {
      url.searchParams.set("key", sanitizeQueryValue(this.apiKey));
    }
    return url;
  }

  /** Resolve a route into a request; used by the generated endpoint methods. */
  send<T>(
    route: Route,
    values: Record<string, string | number>,
    params: Record<string, ParamValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillTemplate(route.path, {
      ...values,
      versionNumber: pathValue(params.versionNumber, String(DEFAULT_VERSION)),
      ext: pathValue(params.ext, DEFAULT_EXT),
    });
    return this.request<T>(route.method, path, queryOf(params), body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, ParamValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serializeBody(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (hasControlChars(key) || key.trim() === "") {
            throw new Error("Invalid header name");
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) return parsed as T;
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${redactUrl(url.toString())}`,
          response.status,
          redactBody(parsed)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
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

    if (lastError instanceof Error) throw lastError;
    throw new Error(`Request failed: ${method} ${redactUrl(url.toString())}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After") ?? "0";
    const seconds = /^\d+$/.test(raw) ? Number(raw) : 0;
    return seconds > 0 ? Math.min(seconds * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
  }
}

type EndpointMethod = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

const proto = OrchidClient.prototype as unknown as Record<string, EndpointMethod>;

for (const route of ROUTES) {
  proto[route.op] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const values: Record<string, string | number> = {};
    route.keys.forEach((key, index) => {
      values[key] = args[index] as string | number;
    });
    const post = route.method !== "GET";
    const offset = route.keys.length;
    const body = post ? args[offset] : undefined;
    const params = (args[offset + (post ? 1 : 0)] ?? {}) as Record<string, ParamValue>;
    const options = (args[offset + (post ? 2 : 1)] ?? {}) as RequestOptions;
    return this.send(route, values, params, body, options);
  };
}

/**
 * Typed surface of the generated endpoint methods (one per OpenAPI operation).
 * Declaration only: the implementations are installed from `ROUTES` above.
 */
export interface OrchidClient {
  getAdditionalData(params: AdditionalDataParams, options?: RequestOptions): Promise<AdditionalDataResponse>;
  categorySearchLowBandwidth(
    category: string,
    params?: SearchParams,
    options?: RequestOptions
  ): Promise<SearchResponse>;
  categorySearch(query: string, params?: SearchParams, options?: RequestOptions): Promise<SearchResponse>;
  geocode(query: string, params?: GeocodeParams, options?: RequestOptions): Promise<SearchResponse>;
  geometryFilter(params: GeometryFilterParams, options?: RequestOptions): Promise<SearchResponse>;
  geometryFilterPost(
    body: GeometryFilterRequest,
    params?: CommonParams,
    options?: RequestOptions
  ): Promise<SearchResponse>;
  geometrySearch(query: string, params?: GeometrySearchParams, options?: RequestOptions): Promise<SearchResponse>;
  geometrySearchPost(
    query: string,
    body: GeometrySearchRequest,
    params?: GeometrySearchParams,
    options?: RequestOptions
  ): Promise<SearchResponse>;
  nearbySearch(params: NearbySearchParams, options?: RequestOptions): Promise<SearchResponse>;
  poiSearch(query: string, params?: SearchParams, options?: RequestOptions): Promise<SearchResponse>;
  reverseGeocodeCrossStreet(
    position: string,
    params?: CrossStreetParams,
    options?: RequestOptions
  ): Promise<ReverseGeocodeResponse>;
  reverseGeocode(
    position: string,
    params?: ReverseGeocodeParams,
    options?: RequestOptions
  ): Promise<ReverseGeocodeResponse>;
  routedFilter(
    position: string,
    heading: number,
    params: RoutedFilterParams,
    options?: RequestOptions
  ): Promise<SearchResponse>;
  routedFilterPost(
    position: string,
    heading: number,
    body: PoiListRequest,
    params?: CommonParams,
    options?: RequestOptions
  ): Promise<SearchResponse>;
  routedSearch(
    query: string,
    position: string,
    heading: number,
    params?: RoutedSearchParams,
    options?: RequestOptions
  ): Promise<SearchResponse>;
  searchLowBandwidth(query: string, params?: SearchParams, options?: RequestOptions): Promise<SearchResponse>;
  fuzzySearch(query: string, params?: SearchParams, options?: RequestOptions): Promise<SearchResponse>;
  searchAlongRoute(
    query: string,
    body: AlongRouteRequest,
    params: AlongRouteParams,
    options?: RequestOptions
  ): Promise<SearchResponse>;
  structuredGeocode(params: StructuredGeocodeParams, options?: RequestOptions): Promise<SearchResponse>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
