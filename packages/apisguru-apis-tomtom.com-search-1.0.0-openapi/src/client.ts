/**
 * Zero-dependency TypeScript SDK for the TomTom Search API
 * (`apisguru-apis-tomtom.com-search-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value (path parameter, query parameter, JSON body, header,
 * API key) is validated before it can reach the network.
 */

import {
  assertBaseUrl,
  assertPayloadSize,
  hasControlChars,
  isAllowedProtocol,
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/search/{versionNumber}/additionalData.{ext}", operationId: "getAdditionalData" },
  { method: "GET", path: "/search/{versionNumber}/cS/{category}.{ext}", operationId: "categorySearchLowBandwidth" },
  { method: "GET", path: "/search/{versionNumber}/categorySearch/{query}.{ext}", operationId: "categorySearch" },
  { method: "GET", path: "/search/{versionNumber}/geocode/{query}.{ext}", operationId: "geocode" },
  { method: "GET", path: "/search/{versionNumber}/geometryFilter.{ext}", operationId: "geometryFilter" },
  { method: "POST", path: "/search/{versionNumber}/geometryFilter.{ext}", operationId: "geometryFilterPost" },
  { method: "GET", path: "/search/{versionNumber}/geometrySearch/{query}.{ext}", operationId: "geometrySearch" },
  { method: "POST", path: "/search/{versionNumber}/geometrySearch/{query}.{ext}", operationId: "geometrySearchPost" },
  { method: "GET", path: "/search/{versionNumber}/nearbySearch/.{ext}", operationId: "nearbySearch" },
  { method: "GET", path: "/search/{versionNumber}/poiSearch/{query}.{ext}", operationId: "poiSearch" },
  {
    method: "GET",
    path: "/search/{versionNumber}/reverseGeocode/crossStreet/{position}.{ext}",
    operationId: "reverseGeocodeCrossStreet",
  },
  { method: "GET", path: "/search/{versionNumber}/reverseGeocode/{position}.{ext}", operationId: "reverseGeocode" },
  {
    method: "GET",
    path: "/search/{versionNumber}/routedFilter/{position}/{heading}.{ext}",
    operationId: "routedFilter",
  },
  {
    method: "POST",
    path: "/search/{versionNumber}/routedFilter/{position}/{heading}.{ext}",
    operationId: "routedFilterPost",
  },
  {
    method: "GET",
    path: "/search/{versionNumber}/routedSearch/{query}/{position}/{heading}.{ext}",
    operationId: "routedSearch",
  },
  { method: "GET", path: "/search/{versionNumber}/s/{query}.{ext}", operationId: "searchLowBandwidth" },
  { method: "GET", path: "/search/{versionNumber}/search/{query}.{ext}", operationId: "fuzzySearch" },
  { method: "POST", path: "/search/{versionNumber}/searchAlongRoute/{query}.{ext}", operationId: "searchAlongRoute" },
  { method: "GET", path: "/search/{versionNumber}/structuredGeocode.{ext}", operationId: "structuredGeocode" },
];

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
  /** Service version number; the OpenAPI document declares only `2`. */
  versionNumber?: number;
  /** Expected response format (default `json`). */
  ext?: ExtFormat;
  /** Additional query parameters forwarded verbatim. */
  [param: string]: ParamValue;
}

/** Query parameters shared by the fuzzy, category, POI and low-bandwidth search operations. */
export interface SearchParams extends CommonParams {
  /** Interpret the query as partial input and enter predictive mode. */
  typeahead?: boolean;
  /** Maximum number of search results (default 10, max 100). */
  limit?: number;
  /** Starting offset of the returned results (max 1900). */
  ofs?: number;
  /** Comma separated country codes limiting the search. */
  countrySet?: string;
  /** Latitude the results should be biased to. */
  lat?: number;
  /** Longitude the results should be biased to. */
  lon?: number;
  /** Radius in meters constraining the results around the position. */
  radius?: number;
  /** Top-left corner of the bounding box (`lat,lon`). */
  topLeft?: string;
  /** Bottom-right corner of the bounding box (`lat,lon`). */
  btmRight?: string;
  /** IETF language tag of the returned results. */
  language?: string;
  /** Indexes for which extended postal codes are included. */
  extendedPostalCodesFor?: string;
  /** Minimum fuzziness level (1-4). */
  minFuzzyLevel?: number;
  /** Maximum fuzziness level (1-4). */
  maxFuzzyLevel?: number;
  /** Comma separated list of indexes to search. */
  idxSet?: string;
  /** Geopolitical view. */
  view?: View;
  /** Interpret the query as a stored geocode (deprecated by the API). */
  storeResult?: boolean;
}

/** Parameters of `additionalData` (geometry UUIDs previously returned by a search). */
export interface AdditionalDataParams extends CommonParams {
  /** Comma separated list of geometry UUIDs. */
  geometries: string;
  /** Precision of the returned geometries (0-22). */
  geometriesZoom?: number;
}

/** Parameters of the geometry based search operations. */
export interface GeometrySearchParams extends SearchParams {
  /** JSON encoded list of CIRCLE / POLYGON geometries. */
  geometryList?: string;
}

/** Parameters of `geometryFilter` (GET variant, geometry and POI lists in the query string). */
export interface GeometryFilterParams extends CommonParams {
  /** JSON encoded list of geometries to filter by. */
  geometryList: string;
  /** JSON encoded list of POIs to filter. */
  poiList: string;
}

/** Parameters of `nearbySearch`. */
export interface NearbySearchParams extends SearchParams {
  /** Latitude of the search centre. */
  lat: number;
  /** Longitude of the search centre. */
  lon: number;
}

/** Parameters of `geocode`. */
export interface GeocodeParams extends SearchParams {
  /** Interpret the query as a stored geocode (deprecated by the API). */
  storeResult?: boolean;
}

/** Parameters of `reverseGeocode`. */
export interface ReverseGeocodeParams extends CommonParams {
  /** Include proprietary geospatial keys in the response (deprecated). */
  spatialKeys?: boolean;
  /** Return the posted speed limit where available. */
  returnSpeedLimit?: boolean;
  /** Directional heading in degrees, clockwise from north. */
  heading?: number;
  /** Maximum distance in meters from the position (default 10000). */
  radius?: number;
  /** Street number used to resolve the side of the street. */
  number?: string;
  /** Return the road use array for street level reverse geocodes. */
  returnRoadUse?: boolean;
  /** Restrict the reverse geocode to the given road use types. */
  roadUse?: string;
  /** JSON-P callback method name. */
  callback?: string;
  /** IETF language tag of the returned results. */
  language?: string;
}

/** Parameters of `reverseGeocodeCrossStreet`. */
export interface CrossStreetParams extends CommonParams {
  /** Maximum number of cross streets to return (default 1, max 100). */
  limit?: number;
  /** Include proprietary geospatial keys in the response (deprecated). */
  spatialKeys?: boolean;
  /** Directional heading in degrees, clockwise from north. */
  heading?: number;
  /** Maximum distance in meters from the position (default 10000). */
  radius?: number;
  /** IETF language tag of the returned results. */
  language?: string;
}

/** Parameters of `routedFilter` (GET variant, POI list in the query string). */
export interface RoutedFilterParams extends CommonParams {
  /** JSON encoded list of POIs to filter. */
  poiList: string;
  /** Only accept results arriving from the routing engine within this time limit. */
  routingTimeout?: number;
}

/** Parameters of `routedSearch`. */
export interface RoutedSearchParams extends SearchParams {
  /** Multiplies the limit to gather more candidate POIs (default 2). */
  multiplier?: number;
  /** Routing engine time limit in milliseconds (default 4000). */
  routingTimeout?: number;
}

/** Parameters of `searchAlongRoute`. */
export interface AlongRouteParams extends CommonParams {
  /** Maximum detour time in seconds (max 3600). */
  maxDetourTime: number;
  /** Maximum number of search results. */
  limit?: number;
}

/** Parameters of `structuredGeocode`. */
export interface StructuredGeocodeParams extends CommonParams {
  /** Two or three letter country code, e.g. `NL`. */
  countryCode: string;
  /** Maximum number of search results. */
  limit?: number;
  /** Starting offset of the returned results. */
  ofs?: number;
  /** Street number of the structured address. */
  streetNumber?: string;
  /** Street name of the structured address. */
  streetName?: string;
  /** Cross street name of the structured address. */
  crossStreet?: string;
  /** Municipality (city or town). */
  municipality?: string;
  /** Municipality subdivision (sub or super city). */
  municipalitySubdivision?: string;
  /** Named area of the structured address. */
  countryTertiarySubdivision?: string;
  /** County of the structured address. */
  countrySecondarySubdivision?: string;
  /** State or province of the structured address. */
  countrySubdivision?: string;
  /** Zip or postal code of the structured address. */
  postalCode?: string;
  /** IETF language tag of the returned results. */
  language?: string;
  /** Indexes for which extended postal codes are included. */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([a-zA-Z]+)\}/g;
const PATH_ONLY_KEYS = new Set<string>(["versionNumber", "ext"]);
const SECRET_PARAM = /key|token|secret|password|authorization/i;
const REDACTED = "[REDACTED]";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function pathValue(value: ParamValue, fallback: string): string {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  return String(value);
}

function queryOf(params: Record<string, ParamValue>): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (PATH_ONLY_KEYS.has(key)) continue;
    if (value === undefined || value === null || value === "") continue;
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
      if (SECRET_PARAM.test(key)) {
        parsed.searchParams.set(key, REDACTED);
      }
    }
    return parsed.toString();
  } catch {
    return REDACTED;
  }
}

function redactBody(body: unknown): unknown {
  if (body === null || typeof body !== "object") {
    return body;
  }
  if (Array.isArray(body)) {
    return body.map((entry) => redactBody(entry));
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    out[key] = SECRET_PARAM.test(key) ? REDACTED : redactBody(value);
  }
  return out;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    assertPayloadSize(text);
  } catch {
    throw new ApiError("Response payload too large", ok ? 200 : 413, undefined);
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return text;
  }
}

/**
 * Typed client for the TomTom Search API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TOMTOM_API_KEY });
 * const hits = await client.fuzzySearch("pizza", { limit: 5, countrySet: "NL" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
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
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = assertBaseUrl(this.baseUrl);
    let url: URL;
    try {
      url = new URL(`${base}${path}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (!isAllowedProtocol(url)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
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

  /** `GET /search/{versionNumber}/additionalData.{ext}` — geometry payloads for search results. */
  getAdditionalData(params: AdditionalDataParams, options: RequestOptions = {}): Promise<AdditionalDataResponse> {
    return this.send<AdditionalDataResponse>(
      "GET",
      "/search/{versionNumber}/additionalData.{ext}",
      {},
      params,
      undefined,
      options
    );
  }

  /** `GET /search/{versionNumber}/cS/{category}.{ext}` — low bandwidth category search (deprecated). */
  categorySearchLowBandwidth(
    category: string,
    params: SearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/cS/{category}.{ext}",
      { category },
      params,
      undefined,
      options
    );
  }

  /** `GET /search/{versionNumber}/categorySearch/{query}.{ext}` — category search. */
  categorySearch(query: string, params: SearchParams = {}, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/categorySearch/{query}.{ext}",
      { query },
      params,
      undefined,
      options
    );
  }

  /** `GET /search/{versionNumber}/geocode/{query}.{ext}` — geocode a free form address. */
  geocode(query: string, params: GeocodeParams = {}, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/geocode/{query}.{ext}",
      { query },
      params,
      undefined,
      options
    );
  }

  /** `GET /search/{versionNumber}/geometryFilter.{ext}` — filter geometries and POIs passed in the query string. */
  geometryFilter(params: GeometryFilterParams, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.send<SearchResponse>("GET", "/search/{versionNumber}/geometryFilter.{ext}", {}, params, undefined, options);
  }

  /** `POST /search/{versionNumber}/geometryFilter.{ext}` — filter geometries and POIs passed in the body. */
  geometryFilterPost(
    body: GeometryFilterRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.send<SearchResponse>("POST", "/search/{versionNumber}/geometryFilter.{ext}", {}, params, body, options);
  }

  /** `GET /search/{versionNumber}/geometrySearch/{query}.{ext}` — search inside geometries given in the query string. */
  geometrySearch(
    query: string,
    params: GeometrySearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/geometrySearch/{query}.{ext}",
      { query },
      params,
      undefined,
      options
    );
  }

  /** `POST /search/{versionNumber}/geometrySearch/{query}.{ext}` — search inside geometries given in the body. */
  geometrySearchPost(
    query: string,
    body: GeometrySearchRequest,
    params: GeometrySearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "POST",
      "/search/{versionNumber}/geometrySearch/{query}.{ext}",
      { query },
      params,
      body,
      options
    );
  }

  /** `GET /search/{versionNumber}/nearbySearch/.{ext}` — search around a latitude/longitude. */
  nearbySearch(params: NearbySearchParams, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.send<SearchResponse>("GET", "/search/{versionNumber}/nearbySearch/.{ext}", {}, params, undefined, options);
  }

  /** `GET /search/{versionNumber}/poiSearch/{query}.{ext}` — points of interest search. */
  poiSearch(query: string, params: SearchParams = {}, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/poiSearch/{query}.{ext}",
      { query },
      params,
      undefined,
      options
    );
  }

  /** `GET /search/{versionNumber}/reverseGeocode/crossStreet/{position}.{ext}` — cross street lookup. */
  reverseGeocodeCrossStreet(
    position: string,
    params: CrossStreetParams = {},
    options: RequestOptions = {}
  ): Promise<ReverseGeocodeResponse> {
    return this.send<ReverseGeocodeResponse>(
      "GET",
      "/search/{versionNumber}/reverseGeocode/crossStreet/{position}.{ext}",
      { position },
      params,
      undefined,
      options
    );
  }

  /** `GET /search/{versionNumber}/reverseGeocode/{position}.{ext}` — reverse geocode a position. */
  reverseGeocode(
    position: string,
    params: ReverseGeocodeParams = {},
    options: RequestOptions = {}
  ): Promise<ReverseGeocodeResponse> {
    return this.send<ReverseGeocodeResponse>(
      "GET",
      "/search/{versionNumber}/reverseGeocode/{position}.{ext}",
      { position },
      params,
      undefined,
      options
    );
  }

  /** `GET /search/{versionNumber}/routedFilter/{position}/{heading}.{ext}` — filter POIs from the query string (deprecated). */
  routedFilter(
    position: string,
    heading: number,
    params: RoutedFilterParams,
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/routedFilter/{position}/{heading}.{ext}",
      { position, heading },
      params,
      undefined,
      options
    );
  }

  /** `POST /search/{versionNumber}/routedFilter/{position}/{heading}.{ext}` — filter POIs from the body (deprecated). */
  routedFilterPost(
    position: string,
    heading: number,
    body: PoiListRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "POST",
      "/search/{versionNumber}/routedFilter/{position}/{heading}.{ext}",
      { position, heading },
      params,
      body,
      options
    );
  }

  /** `GET /search/{versionNumber}/routedSearch/{query}/{position}/{heading}.{ext}` — route aware search (deprecated). */
  routedSearch(
    query: string,
    position: string,
    heading: number,
    params: RoutedSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/routedSearch/{query}/{position}/{heading}.{ext}",
      { query, position, heading },
      params,
      undefined,
      options
    );
  }

  /** `GET /search/{versionNumber}/s/{query}.{ext}` — low bandwidth search (deprecated). */
  searchLowBandwidth(query: string, params: SearchParams = {}, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.send<SearchResponse>("GET", "/search/{versionNumber}/s/{query}.{ext}", { query }, params, undefined, options);
  }

  /** `GET /search/{versionNumber}/search/{query}.{ext}` — fuzzy search across addresses, POIs and geographies. */
  fuzzySearch(query: string, params: SearchParams = {}, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/search/{query}.{ext}",
      { query },
      params,
      undefined,
      options
    );
  }

  /** `POST /search/{versionNumber}/searchAlongRoute/{query}.{ext}` — search along a route polyline. */
  searchAlongRoute(
    query: string,
    body: AlongRouteRequest,
    params: AlongRouteParams,
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "POST",
      "/search/{versionNumber}/searchAlongRoute/{query}.{ext}",
      { query },
      params,
      body,
      options
    );
  }

  /** `GET /search/{versionNumber}/structuredGeocode.{ext}` — geocode a structured address. */
  structuredGeocode(params: StructuredGeocodeParams, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.send<SearchResponse>(
      "GET",
      "/search/{versionNumber}/structuredGeocode.{ext}",
      {},
      params,
      undefined,
      options
    );
  }

  private fillPath(template: string, values: Record<string, string | number>): string {
    return template.replace(PATH_PARAM, (_match: string, key: string) => {
      const value = values[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(sanitizePathValue(key, String(value)));
    });
  }

  private send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string | number>,
    params: Record<string, ParamValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const versionNumber = pathValue(params.versionNumber, String(DEFAULT_VERSION));
    const ext = pathValue(params.ext, DEFAULT_EXT);
    const path = this.fillPath(template, { versionNumber, ext, ...pathParams });
    return this.request<T>(method, path, queryOf(params), body, options);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${redactUrl(url.toString())}`,
          response.status,
          redactBody(parsed)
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
    throw new Error(`Request failed: ${method} ${redactUrl(url.toString())}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After") ?? "0";
    const seconds = /^\d+$/.test(raw) ? Number(raw) : 0;
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
