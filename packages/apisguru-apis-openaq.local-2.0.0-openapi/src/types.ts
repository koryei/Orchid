/**
 * Public types of the OpenAQ SDK. Type-only, so this module is erased at
 * runtime and costs nothing in the minified gzipped bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Constructor options for the SDK client. */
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
/** Extra runtime-adjacent types shared by the client and the MCP server. */

/** One row of the route table. */
export interface Route extends EndpointSpec {
  /** The original `METHOD /path` row. */
  readonly route: string;
  /** Path parameter names in declaration order. */
  readonly params: readonly string[];
}

/** Response decoding strategy for one request. */
export type ResponseKind = "json" | "binary" | "text";

/** Binary payload returned by the vector-tile endpoints. */
export type ArrayBufferResult = ArrayBuffer;

/** Call options accepted by the generic request function. */
export interface CallOptions {
  /** Values for the path parameters declared in the route. */
  pathParams?: Record<string, PathValue>;
  /** Query string parameters. */
  query?: object;
  signal?: AbortSignal;
  /** Overrides the decoding strategy derived from the path suffix. */
  kind?: ResponseKind;
}
