/**
 * Zero-dependency TypeScript SDK for the OpenAQ API 2.0.0
 * (`apisguru-apis-openaq.local-2.0.0-openapi`).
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
  { method: "GET", path: "/favicon.ico", operationId: "favico_favicon_ico_get" },
  { method: "GET", path: "/ping", operationId: "pong_ping_get" },
  { method: "GET", path: "/v1/cities", operationId: "cities_getv1_v1_cities_get" },
  { method: "GET", path: "/v1/countries", operationId: "countries_getv1_v1_countries_get" },
  { method: "GET", path: "/v1/countries/{country_id}", operationId: "countries_get_v1_countries__country_id__get" },
  { method: "GET", path: "/v1/latest", operationId: "latest_v1_get_v1_latest_get" },
  { method: "GET", path: "/v1/latest/{location_id}", operationId: "latest_v1_get_v1_latest__location_id__get" },
  { method: "GET", path: "/v1/locations", operationId: "locationsv1_get_v1_locations_get" },
  { method: "GET", path: "/v1/locations/{location_id}", operationId: "locationsv1_get_v1_locations__location_id__get" },
  { method: "GET", path: "/v1/measurements", operationId: "measurements_get_v1_v1_measurements_get" },
  { method: "GET", path: "/v1/parameters", operationId: "parameters_getv1_v1_parameters_get" },
  { method: "GET", path: "/v1/sources", operationId: "sources_v1_get_v1_sources_get" },
  { method: "GET", path: "/v2/averages", operationId: "averages_v2_get_v2_averages_get" },
  { method: "GET", path: "/v2/cities", operationId: "cities_get_v2_cities_get" },
  { method: "GET", path: "/v2/countries", operationId: "countries_get_v2_countries_get" },
  { method: "GET", path: "/v2/countries/{country_id}", operationId: "countries_get_v2_countries__country_id__get" },
  { method: "GET", path: "/v2/latest", operationId: "latest_get_v2_latest_get" },
  { method: "GET", path: "/v2/latest/{location_id}", operationId: "latest_get_v2_latest__location_id__get" },
  { method: "GET", path: "/v2/locations", operationId: "locations_get_v2_locations_get" },
  { method: "GET", path: "/v2/locations/tiles/mobile-generalized/tiles.json", operationId: "mobilegentilejson_v2_locations_tiles_mobile_generalized_tiles_json_get" },
  { method: "GET", path: "/v2/locations/tiles/mobile-generalized/{z}/{x}/{y}.pbf", operationId: "get_mobilegentile_v2_locations_tiles_mobile_generalized__z___x___y__pbf_get" },
  { method: "GET", path: "/v2/locations/tiles/mobile/tiles.json", operationId: "mobiletilejson_v2_locations_tiles_mobile_tiles_json_get" },
  { method: "GET", path: "/v2/locations/tiles/mobile/{z}/{x}/{y}.pbf", operationId: "get_mobiletile_v2_locations_tiles_mobile__z___x___y__pbf_get" },
  { method: "GET", path: "/v2/locations/tiles/tiles.json", operationId: "tilejson_v2_locations_tiles_tiles_json_get" },
  { method: "GET", path: "/v2/locations/tiles/viewer", operationId: "demo_v2_locations_tiles_viewer_get" },
  { method: "GET", path: "/v2/locations/tiles/{z}/{x}/{y}.pbf", operationId: "get_tile_v2_locations_tiles__z___x___y__pbf_get" },
  { method: "GET", path: "/v2/locations/{location_id}", operationId: "locations_get_v2_locations__location_id__get" },
  { method: "GET", path: "/v2/manufacturers", operationId: "mfr_get_v2_manufacturers_get" },
  { method: "GET", path: "/v2/measurements", operationId: "measurements_get_v2_measurements_get" },
  { method: "GET", path: "/v2/models", operationId: "model_get_v2_models_get" },
  { method: "GET", path: "/v2/parameters", operationId: "parameters_get_v2_parameters_get" },
  { method: "GET", path: "/v2/projects", operationId: "projects_get_v2_projects_get" },
  { method: "GET", path: "/v2/projects/{project_id}", operationId: "projects_get_v2_projects__project_id__get" },
  { method: "GET", path: "/v2/sources", operationId: "sources_get_v2_sources_get" },
  { method: "GET", path: "/v2/sources/readme/{slug}", operationId: "readme_get_v2_sources_readme__slug__get" },
  { method: "GET", path: "/v2/summary", operationId: "summary_get_v2_summary_get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary JSON payload returned by untyped operations. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Sort direction enumeration. */
export type Sort = "asc" | "desc";
/** Source entity type enumeration. */
export type EntityType = "government" | "community" | "research";
/** Sensor type enumeration. */
export type SensorType = "reference grade" | "low-cost sensor";
/** Aggregation space enumeration. */
export type Spatial = "country" | "location" | "project" | "total";
/** Aggregation time enumeration. */
export type Temporal = "day" | "month" | "year" | "moy" | "dow" | "hour" | "hod";
/** Cities ordering enumeration. */
export type CitiesOrder = "city" | "country" | "firstUpdated" | "lastUpdated";
/** Countries ordering enumeration. */
export type CountriesOrder = "country" | "firstUpdated" | "lastUpdated" | "locations" | "count";
/** Locations ordering enumeration. */
export type LocationsOrder =
  | "city"
  | "country"
  | "location"
  | "sourceName"
  | "firstUpdated"
  | "lastUpdated"
  | "count"
  | "random";
/** Measurements ordering enumeration. */
export type MeasurementsOrder = "city" | "country" | "location" | "datetime";
/** v1 sources ordering enumeration. */
export type SourcesV1Order = "name";
/** v2 sources ordering enumeration. */
export type SourcesOrder = "sourceName" | "firstUpdated" | "lastUpdated";
/** Projects ordering enumeration. */
export type ProjectsOrder = "id" | "name" | "subtitle" | "firstUpdated" | "lastUpdated";

/** Metadata envelope returned alongside results. */
export interface Meta {
  readonly found?: number;
  readonly license?: string;
  readonly limit?: number;
  readonly name?: string;
  readonly page?: number;
  readonly website?: string;
}

/** Generic result envelope. */
export interface OpenAQResult {
  readonly meta?: Meta;
  readonly results?: readonly Record<string, unknown>[];
}

/** One row of the cities listing. */
export interface CitiesRow {
  readonly city: string;
  readonly count: number;
  readonly country?: string;
  readonly firstUpdated: string;
  readonly lastUpdated: string;
  readonly locations: number;
  readonly parameters: readonly string[];
}

/** Cities result envelope. */
export interface OpenAQCitiesResult {
  readonly meta?: Meta;
  readonly results: readonly CitiesRow[];
}

/** One row of the countries listing. */
export interface CountriesRow {
  readonly cities: number;
  readonly code: string;
  readonly count: number;
  readonly firstUpdated: string;
  readonly lastUpdated: string;
  readonly locations: number;
  readonly name: string;
  readonly parameters: readonly string[];
  readonly sources: number;
}

/** Countries result envelope. */
export interface OpenAQCountriesResult {
  readonly meta?: Meta;
  readonly results: readonly CountriesRow[];
}

/** One row of the parameters listing. */
export interface ParametersRow {
  readonly description: string;
  readonly displayName: string;
  readonly id: number;
  readonly isCore?: boolean;
  readonly maxColorValue?: number;
  readonly name: string;
  readonly preferredUnit: string;
}

/** Parameters result envelope. */
export interface OpenAQParametersResult {
  readonly meta?: Meta;
  readonly results: readonly ParametersRow[];
}

/** Per-parameter details attached to a project row. */
export interface ProjectParameterDetails {
  readonly average: number;
  readonly count: number;
  readonly displayName?: string;
  readonly firstUpdated: string;
  readonly lastUpdated: string;
  readonly lastValue: number;
  readonly locations: number;
  readonly parameter: string;
  readonly parameterId: number;
  readonly unit: string;
}

/** One row of the projects listing. */
export interface ProjectsRow {
  readonly bbox?: readonly number[];
  readonly countries?: readonly string[];
  readonly entity?: string;
  readonly firstUpdated: string;
  readonly id: number;
  readonly isAnalysis?: boolean;
  readonly isMobile?: boolean;
  readonly lastUpdated: string;
  readonly locationIds: readonly number[];
  readonly locations: number;
  readonly measurements: number;
  readonly name: string;
  readonly parameters: readonly ProjectParameterDetails[];
  readonly sensorType?: string;
  readonly sources?: readonly unknown[];
  readonly subtitle: string;
}

/** Projects result envelope. */
export interface OpenAQProjectsResult {
  readonly meta?: Meta;
  readonly results: readonly ProjectsRow[];
}

/** Measurements result envelope. */
export interface MeasurementsResult {
  readonly meta?: Meta;
  readonly results?: readonly Record<string, unknown>[];
}

/** TileJSON 2.2.0 document describing a vector tile source. */
export interface TileJSON {
  readonly attribution?: string;
  readonly bounds?: readonly number[];
  readonly data?: readonly string[];
  readonly description?: string;
  readonly grids?: readonly string[];
  readonly legend?: string;
  readonly maxzoom?: number;
  readonly minzoom?: number;
  readonly name?: string;
  readonly scheme?: string;
  readonly template?: string;
  readonly tilejson?: string;
  readonly tiles: readonly string[];
  readonly version?: string;
}

/** Constructor options for {@link OpenAQClient}. */
export interface ClientOptions {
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
  /** Upper bound for a single response body in bytes (default 8 MiB). */
  maxResponseBytes?: number;
  /** Maximum accepted JSON nesting depth (default 64). */
  maxJsonDepth?: number;
  /** Credential source; concurrent callers share a single in-flight refresh. */
  tokenProvider?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

/** Paging and sorting parameters shared by the v1/v2 listing endpoints. */
export interface PagingParams {
  limit?: number;
  page?: number;
  offset?: number;
  sort?: Sort;
}

/** Country filters shared by most endpoints. */
export interface CountryFilterParams {
  country_id?: string;
  country?: readonly string[];
}

/** City filter. */
export interface CityFilterParams {
  city?: readonly string[];
}

/** Geographic filters. */
export interface GeoFilterParams {
  coordinates?: string;
  radius?: number;
  has_geo?: boolean;
}

/** Parameter filters. */
export interface ParameterFilterParams {
  parameter_id?: number;
  parameter?: readonly (number | string)[];
  unit?: readonly string[];
}

/** Location filters. */
export interface LocationFilterParams {
  location_id?: number;
  location?: readonly (number | string)[];
}

/** Sensor and source metadata filters. */
export interface SensorFilterParams {
  isMobile?: boolean;
  isAnalysis?: boolean;
  sourceName?: readonly string[];
  entity?: EntityType;
  sensorType?: SensorType;
  modelName?: readonly string[];
  manufacturerName?: readonly string[];
}

/** Raw-dump toggle. */
export interface DumpRawParams {
  dumpRaw?: boolean;
}

/** Parameters of `GET /v1/cities` and `GET /v2/cities`. */
export type CitiesParams = PagingParams &
  CountryFilterParams &
  CityFilterParams & { order_by?: CitiesOrder; entity?: string };

/** Parameters of `GET /v1/countries` and `GET /v2/countries`. */
export type CountriesParams = PagingParams & CountryFilterParams & { order_by?: CountriesOrder };

/** Parameters of `GET /v1/countries/{country_id}` and `GET /v2/countries/{country_id}`. */
export interface CountryParams {
  limit?: number;
  page?: number;
  offset?: number;
  sort?: Sort;
  country?: readonly string[];
  order_by?: CountriesOrder;
}

/** Query parameters shared by the latest/locations endpoints. */
export interface LatestQueryParams
  extends PagingParams,
    GeoFilterParams,
    ParameterFilterParams,
    CountryFilterParams,
    CityFilterParams,
    SensorFilterParams,
    DumpRawParams {
  location?: readonly (number | string)[];
  order_by?: LocationsOrder;
}

/** Parameters of `GET /v1/latest` and `GET /v2/latest`. */
export type LatestParams = LatestQueryParams & { location_id?: number };

/** Parameters of the `{location_id}` variants of latest/locations. */
export type LatestByLocationParams = LatestQueryParams;

/** Parameters of `GET /v1/locations` and `GET /v2/locations`. */
export type LocationsParams = LatestParams;

/** Parameters of the `{location_id}` variants of locations. */
export type LocationsByLocationParams = LatestQueryParams;

/** Parameters of `GET /v1/measurements` and `GET /v2/measurements`. */
export type MeasurementsParams = PagingParams &
  GeoFilterParams &
  ParameterFilterParams &
  CountryFilterParams &
  CityFilterParams &
  LocationFilterParams & {
    format?: string;
    date_from?: string;
    date_to?: string;
    order_by?: MeasurementsOrder;
    isMobile?: boolean;
    isAnalysis?: boolean;
    project?: number;
    entity?: EntityType;
    sensorType?: SensorType;
    value_from?: number;
    value_to?: number;
    include_fields?: string;
  };

/** Parameters of `GET /v1/parameters` and `GET /v2/parameters`. */
export type ParametersParams = PagingParams & {
  sourceName?: readonly string[];
  sourceId?: readonly number[];
  sourceSlug?: readonly string[];
  order_by?: string;
};

/** Parameters of `GET /v1/sources`. */
export type SourcesV1Params = PagingParams & { name?: string; order_by?: SourcesV1Order };

/** Parameters of `GET /v2/sources`. */
export type SourcesV2Params = PagingParams & {
  sourceName?: readonly string[];
  sourceId?: readonly number[];
  sourceSlug?: readonly string[];
  order_by?: SourcesOrder;
};

/** Parameters of `GET /v2/averages` (`spatial` and `temporal` are required). */
export interface AveragesParams extends PagingParams, CountryFilterParams {
  date_from?: string;
  date_to?: string;
  parameter_id?: number;
  parameter?: readonly (number | string)[];
  unit?: readonly string[];
  project_id?: number;
  project?: readonly (number | string)[];
  spatial: Spatial;
  temporal: Temporal;
  location?: readonly string[];
  group?: boolean;
}

/** Parameters of `GET /v2/projects`. */
export type ProjectsParams = PagingParams &
  CountryFilterParams &
  ParameterFilterParams & {
    project_id?: number;
    project?: readonly (number | string)[];
    order_by?: ProjectsOrder;
    isMobile?: boolean;
    isAnalysis?: boolean;
    entity?: string;
    sensorType?: string;
    sourceName?: readonly string[];
  };

/** Parameters of `GET /v2/projects/{project_id}`. */
export type ProjectParams = Omit<ProjectsParams, "project_id">;

/** Parameters of the vector-tile endpoints. */
export interface TileParams {
  parameter?: number | string;
  location?: readonly number[];
  lastUpdatedFrom?: string;
  lastUpdatedTo?: string;
  isMobile?: boolean;
  project?: number;
  isAnalysis?: boolean;
}

/** Parameters of `GET /v2/locations/tiles/mobile/{z}/{x}/{y}.pbf`. */
export interface MobileTileParams extends TileParams {
  dateFrom: string;
  dateTo: string;
}

/** Response decoding strategy for one request. */
type ResponseKind = "json" | "binary" | "text";

const DEFAULT_BASE_URL = "http://openaq.local";
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const DEFAULT_MAX_JSON_DEPTH = 64;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const SECRET_KEY_RE = /(?:authorization|token|secret|password|api[_-]?key|access[_-]?token|bearer)/i;
const ACCEPT_BY_KIND: Record<ResponseKind, string> = {
  json: "application/json",
  binary: "application/x-protobuf",
  text: "text/html",
};

/** Redact credential-looking material so errors never leak auth tokens. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(authorization\s*[:=]\s*)(?:bearer|basic|token)?\s*[^\s,;]+/gi, "$1[REDACTED]")
    .replace(/\b(?:bearer|basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "[REDACTED]")
    .replace(/\b(?:sk|pk|ak|ghp|gho|xox[bap])[_-]?[A-Za-z0-9]{8,}\b/gi, "[REDACTED]")
    .replace(/([?&](?:api[_-]?key|token|access_token|secret|password|sig)=)[^&\s]+/gi, "$1[REDACTED]");
}

/** Recursively redact values stored under credential-looking object keys. */
function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 16) {
    return value;
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      target[key] = SECRET_KEY_RE.test(key) ? "[REDACTED]" : redactValue(source[key], depth + 1);
    }
    return target;
  }
  return value;
}

/** True when a header name/value could split the header block (CRLF injection). */
export function isUnsafeHeader(name: string, value: string): boolean {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    return true;
  }
  if (/[\r\n\u0000-\u001f\u007f]/.test(value)) {
    return true;
  }
  return /__proto__|constructor|prototype/i.test(name);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[./\\%@\u0000-\u001f\u007f]/.test(raw) || /%2e|%2f|%5c|%25/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

function appendQuery(url: URL, params: object | undefined): void {
  if (!params) {
    return;
  }
  const entries = Object.entries(params as { [key: string]: unknown });
  for (const [key, raw] of entries) {
    if (isDangerousKey(key)) {
      throw new Error(`Unsafe query parameter name: ${key}`);
    }
    if (Array.isArray(raw)) {
      for (const item of raw) {
        appendQueryValue(url, key, item);
      }
      continue;
    }
    appendQueryValue(url, key, raw);
  }
}

function appendQueryValue(url: URL, key: string, value: unknown): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    url.searchParams.append(key, String(value));
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Measure JSON nesting depth without recursing into the parsed value. */
function nestingDepth(text: string): number {
  let depth = 0;
  let max = 0;
  let inString = false;
  let escaped = false;
  for (const char of text) {
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      depth += 1;
      if (depth > max) {
        max = depth;
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  return max;
}

/** Strip prototype-polluting keys from a parsed JSON value. */
function stripDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > 64) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isDangerousKey(key)) {
        continue;
      }
      target[key] = stripDangerousKeys(source[key], depth + 1);
    }
    return target;
  }
  return value;
}

/** Typed client for the OpenAQ API. */
export class OpenAQClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly maxResponseBytes: number;
  private readonly maxJsonDepth: number;
  private readonly tokenProvider: (() => Promise<string>) | null;
  private token: string | null = null;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.maxJsonDepth = options.maxJsonDepth ?? DEFAULT_MAX_JSON_DEPTH;
    this.tokenProvider = options.tokenProvider ?? null;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: object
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
    if (url.username || url.password) {
      throw new Error("Credentials in URL are not allowed");
    }
    appendQuery(url, query);
    return url;
  }

  /**
   * Resolve the bearer credential, deduplicating concurrent refreshes so a
   * burst of parallel calls performs exactly one token exchange.
   */
  async getToken(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    const provider = this.tokenProvider;
    if (!provider) {
      throw new Error("No token provider configured");
    }
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }
    const pending = provider().then(
      (token) => {
        if (this.refreshInFlight === pending) {
          this.refreshInFlight = null;
        }
        if (!token || /[\r\n]/.test(token)) {
          throw new Error("Invalid token received from provider");
        }
        this.token = token;
        return token;
      },
      (error: unknown) => {
        if (this.refreshInFlight === pending) {
          this.refreshInFlight = null;
        }
        throw error;
      }
    );
    this.refreshInFlight = pending;
    return pending;
  }

  /** Drop the cached credential so the next call refreshes it. */
  invalidateToken(): void {
    this.token = null;
  }

  /** `GET /favicon.ico` */
  favicon(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/favicon.ico", { signal: options.signal });
  }

  /** `GET /ping` */
  ping(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/ping", { signal: options.signal });
  }

  /** `GET /v1/cities` */
  citiesV1(params?: CitiesParams, options: RequestOptions = {}): Promise<OpenAQCitiesResult> {
    return this.request("GET", "/v1/cities", { query: params, signal: options.signal });
  }

  /** `GET /v1/countries` */
  countriesV1(params?: CountriesParams, options: RequestOptions = {}): Promise<OpenAQCountriesResult> {
    return this.request("GET", "/v1/countries", { query: params, signal: options.signal });
  }

  /** `GET /v1/countries/{country_id}` */
  countryV1(
    countryId: string,
    params?: CountryParams,
    options: RequestOptions = {}
  ): Promise<OpenAQCountriesResult> {
    return this.request("GET", "/v1/countries/{country_id}", {
      pathParams: { country_id: countryId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v1/latest` */
  latestV1(params?: LatestParams, options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v1/latest", { query: params, signal: options.signal });
  }

  /** `GET /v1/latest/{location_id}` */
  latestByLocationV1(
    locationId: number,
    params?: LatestByLocationParams,
    options: RequestOptions = {}
  ): Promise<OpenAQResult> {
    return this.request("GET", "/v1/latest/{location_id}", {
      pathParams: { location_id: locationId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v1/locations` */
  locationsV1(params?: LocationsParams, options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v1/locations", { query: params, signal: options.signal });
  }

  /** `GET /v1/locations/{location_id}` */
  locationV1(
    locationId: number,
    params?: LocationsByLocationParams,
    options: RequestOptions = {}
  ): Promise<OpenAQResult> {
    return this.request("GET", "/v1/locations/{location_id}", {
      pathParams: { location_id: locationId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v1/measurements` */
  measurementsV1(params?: MeasurementsParams, options: RequestOptions = {}): Promise<MeasurementsResult> {
    return this.request("GET", "/v1/measurements", { query: params, signal: options.signal });
  }

  /** `GET /v1/parameters` */
  parametersV1(params?: ParametersParams, options: RequestOptions = {}): Promise<OpenAQParametersResult> {
    return this.request("GET", "/v1/parameters", { query: params, signal: options.signal });
  }

  /** `GET /v1/sources` */
  sourcesV1(params?: SourcesV1Params, options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v1/sources", { query: params, signal: options.signal });
  }

  /** `GET /v2/averages` */
  averagesV2(params: AveragesParams, options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v2/averages", { query: params, signal: options.signal });
  }

  /** `GET /v2/cities` */
  citiesV2(params?: CitiesParams, options: RequestOptions = {}): Promise<OpenAQCitiesResult> {
    return this.request("GET", "/v2/cities", { query: params, signal: options.signal });
  }

  /** `GET /v2/countries` */
  countriesV2(params?: CountriesParams, options: RequestOptions = {}): Promise<OpenAQCountriesResult> {
    return this.request("GET", "/v2/countries", { query: params, signal: options.signal });
  }

  /** `GET /v2/countries/{country_id}` */
  countryV2(
    countryId: string,
    params?: CountryParams,
    options: RequestOptions = {}
  ): Promise<OpenAQCountriesResult> {
    return this.request("GET", "/v2/countries/{country_id}", {
      pathParams: { country_id: countryId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v2/latest` */
  latestV2(params?: LatestParams, options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v2/latest", { query: params, signal: options.signal });
  }

  /** `GET /v2/latest/{location_id}` */
  latestByLocationV2(
    locationId: number,
    params?: LatestByLocationParams,
    options: RequestOptions = {}
  ): Promise<OpenAQResult> {
    return this.request("GET", "/v2/latest/{location_id}", {
      pathParams: { location_id: locationId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v2/locations` */
  locationsV2(params?: LocationsParams, options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v2/locations", { query: params, signal: options.signal });
  }

  /** `GET /v2/locations/tiles/mobile-generalized/tiles.json` */
  mobileGeneralizedTileJson(options: RequestOptions = {}): Promise<TileJSON> {
    return this.request("GET", "/v2/locations/tiles/mobile-generalized/tiles.json", {
      signal: options.signal,
    });
  }

  /** `GET /v2/locations/tiles/mobile-generalized/{z}/{x}/{y}.pbf` */
  mobileGeneralizedTile(
    z: number,
    x: number,
    y: number,
    params?: TileParams,
    options: RequestOptions = {}
  ): Promise<ArrayBuffer> {
    return this.request("GET", "/v2/locations/tiles/mobile-generalized/{z}/{x}/{y}.pbf", {
      pathParams: { z, x, y },
      query: params,
      signal: options.signal,
      kind: "binary",
    });
  }

  /** `GET /v2/locations/tiles/mobile/tiles.json` */
  mobileTileJson(options: RequestOptions = {}): Promise<TileJSON> {
    return this.request("GET", "/v2/locations/tiles/mobile/tiles.json", { signal: options.signal });
  }

  /** `GET /v2/locations/tiles/mobile/{z}/{x}/{y}.pbf` */
  mobileTile(
    z: number,
    x: number,
    y: number,
    params: MobileTileParams,
    options: RequestOptions = {}
  ): Promise<ArrayBuffer> {
    return this.request("GET", "/v2/locations/tiles/mobile/{z}/{x}/{y}.pbf", {
      pathParams: { z, x, y },
      query: params,
      signal: options.signal,
      kind: "binary",
    });
  }

  /** `GET /v2/locations/tiles/tiles.json` */
  tileJson(options: RequestOptions = {}): Promise<TileJSON> {
    return this.request("GET", "/v2/locations/tiles/tiles.json", { signal: options.signal });
  }

  /** `GET /v2/locations/tiles/viewer` */
  tileViewer(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/v2/locations/tiles/viewer", {
      signal: options.signal,
      kind: "text",
    });
  }

  /** `GET /v2/locations/tiles/{z}/{x}/{y}.pbf` */
  tile(
    z: number,
    x: number,
    y: number,
    params?: TileParams,
    options: RequestOptions = {}
  ): Promise<ArrayBuffer> {
    return this.request("GET", "/v2/locations/tiles/{z}/{x}/{y}.pbf", {
      pathParams: { z, x, y },
      query: params,
      signal: options.signal,
      kind: "binary",
    });
  }

  /** `GET /v2/locations/{location_id}` */
  locationV2(
    locationId: number,
    params?: LocationsByLocationParams,
    options: RequestOptions = {}
  ): Promise<OpenAQResult> {
    return this.request("GET", "/v2/locations/{location_id}", {
      pathParams: { location_id: locationId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v2/manufacturers` */
  manufacturers(options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v2/manufacturers", { signal: options.signal });
  }

  /** `GET /v2/measurements` */
  measurementsV2(params?: MeasurementsParams, options: RequestOptions = {}): Promise<MeasurementsResult> {
    return this.request("GET", "/v2/measurements", { query: params, signal: options.signal });
  }

  /** `GET /v2/models` */
  models(options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v2/models", { signal: options.signal });
  }

  /** `GET /v2/parameters` */
  parametersV2(params?: ParametersParams, options: RequestOptions = {}): Promise<OpenAQParametersResult> {
    return this.request("GET", "/v2/parameters", { query: params, signal: options.signal });
  }

  /** `GET /v2/projects` */
  projects(params?: ProjectsParams, options: RequestOptions = {}): Promise<OpenAQProjectsResult> {
    return this.request("GET", "/v2/projects", { query: params, signal: options.signal });
  }

  /** `GET /v2/projects/{project_id}` */
  project(
    projectId: number,
    params?: ProjectParams,
    options: RequestOptions = {}
  ): Promise<OpenAQProjectsResult> {
    return this.request("GET", "/v2/projects/{project_id}", {
      pathParams: { project_id: projectId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v2/sources` */
  sourcesV2(params?: SourcesV2Params, options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v2/sources", { query: params, signal: options.signal });
  }

  /** `GET /v2/sources/readme/{slug}` */
  sourceReadme(slug: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/v2/sources/readme/{slug}", {
      pathParams: { slug },
      signal: options.signal,
    });
  }

  /** `GET /v2/summary` */
  summary(options: RequestOptions = {}): Promise<OpenAQResult> {
    return this.request("GET", "/v2/summary", { signal: options.signal });
  }

  private async request<T>(
    method: string,
    path: string,
    opts: {
      pathParams?: Record<string, PathValue>;
      query?: object;
      signal?: AbortSignal;
      kind?: ResponseKind;
    } = {}
  ): Promise<T> {
    const kind: ResponseKind = opts.kind ?? "json";
    const url = this.buildUrl(path, opts.pathParams ?? {}, opts.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (isUnsafeHeader(key, value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.tokenProvider) {
          const token = await this.getToken();
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        headers.set("Accept", ACCEPT_BY_KIND[kind]);

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });

        if (!response.ok) {
          const failureText = await readCappedText(response, this.maxResponseBytes);
          const decoded = decodeJson(failureText);
          const failureBody = decoded === MALFORMED ? redactSecrets(failureText) : redactValue(decoded);
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(
            redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
            response.status,
            failureBody
          );
        }

        if (kind === "binary") {
          const buffer = await readCappedArrayBuffer(response, this.maxResponseBytes);
          const binaryResult: unknown = buffer;
          return binaryResult as T;
        }
        const text = await readCappedText(response, this.maxResponseBytes);
        if (kind === "text") {
          const textResult: unknown = text;
          return textResult as T;
        }
        const parsed: unknown = text.length === 0 ? undefined : decodeJson(text, this.maxJsonDepth);
        if (parsed === MALFORMED) {
          throw new ApiError(
            "Malformed JSON response",
            response.status,
            redactSecrets(text.slice(0, 512))
          );
        }
        return stripDangerousKeys(parsed) as T;
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error
          ? new Error(redactSecrets(error.message))
          : new Error("Request failed");
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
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

const MALFORMED = Symbol("malformed-json");

function decodeJson(text: string, maxDepth = DEFAULT_MAX_JSON_DEPTH): unknown {
  if (nestingDepth(text) > maxDepth) {
    return MALFORMED;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return MALFORMED;
  }
}

async function readCappedText(response: Response, limit: number): Promise<string> {
  const buffer = await readCappedArrayBuffer(response, limit);
  return new TextDecoder().decode(buffer);
}

async function readCappedArrayBuffer(response: Response, limit: number): Promise<ArrayBuffer> {
  const declared = Number(response.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(declared) && declared > limit) {
    throw new Error(`Response body exceeds ${limit} bytes`);
  }
  if (!response.body) {
    return new ArrayBuffer(0);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (value) {
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new Error(`Response body exceeds ${limit} bytes`);
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged.buffer;
}

/** Convenience factory mirroring `new OpenAQClient(options)`. */
export function createClient(options: ClientOptions = {}): OpenAQClient {
  return new OpenAQClient(options);
}
