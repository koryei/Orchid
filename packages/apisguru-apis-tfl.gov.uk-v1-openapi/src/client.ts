/**
 * Zero-dependency TypeScript SDK for the Transport for London Unified API
 * (`apisguru-apis-tfl.gov.uk-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Scalar shape of a declared OpenAPI parameter. */
export type ParamType = "string" | "number" | "integer" | "boolean" | "array";

/** Parsed query-string parameter declaration. */
export interface QueryParam {
  readonly name: string;
  readonly type: ParamType;
  readonly required: boolean;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Templated path parameter names, in `{name}` order of appearance. */
  readonly pathParams?: readonly string[];
  /** Query parameters encoded as `name:type` with a trailing `!` when required. */
  readonly query?: readonly string[];
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/AccidentStats/{year}", operationId: "AccidentStats_Get", pathParams: ["year"] },
  { method: "GET", path: "/AirQuality", operationId: "AirQuality_Get" },
  { method: "GET", path: "/BikePoint", operationId: "BikePoint_GetAll" },
  { method: "GET", path: "/BikePoint/Search", operationId: "BikePoint_Search", query: ["query:s!"] },
  { method: "GET", path: "/BikePoint/{id}", operationId: "BikePoint_Get", pathParams: ["id"] },
  {
    method: "GET",
    path: "/Cabwise/search",
    operationId: "Cabwise_Get",
    query: [
      "lat:n!",
      "lon:n!",
      "optype:s",
      "wc:s",
      "radius:n",
      "name:s",
      "maxResults:i",
      "legacyFormat:b",
      "forceXml:b",
      "twentyFourSevenOnly:b",
    ],
  },
  {
    method: "GET",
    path: "/Journey/JourneyResults/{from}/to/{to}",
    operationId: "Journey_JourneyResults",
    pathParams: ["from", "to"],
    query: [
      "via:s",
      "nationalSearch:b",
      "date:s",
      "time:s",
      "timeIs:s",
      "journeyPreference:s",
      "mode:a",
      "accessibilityPreference:a",
      "fromName:s",
      "toName:s",
      "viaName:s",
      "maxTransferMinutes:s",
      "maxWalkingMinutes:s",
      "walkingSpeed:s",
      "cyclePreference:s",
      "adjustment:s",
      "bikeProficiency:a",
      "alternativeCycle:b",
      "alternativeWalking:b",
      "applyHtmlMarkup:b",
      "useMultiModalCall:b",
      "walkingOptimization:b",
      "taxiOnlyTrip:b",
      "routeBetweenEntrances:b",
      "useRealTimeLiveArrivals:b",
      "calcOneDirection:b",
    ],
  },
  { method: "GET", path: "/Journey/Meta/Modes", operationId: "Journey_Meta" },
  { method: "GET", path: "/Line/Meta/DisruptionCategories", operationId: "Line_MetaDisruptionCategories" },
  { method: "GET", path: "/Line/Meta/Modes", operationId: "Line_MetaModes" },
  { method: "GET", path: "/Line/Meta/ServiceTypes", operationId: "Line_MetaServiceTypes" },
  { method: "GET", path: "/Line/Meta/Severity", operationId: "Line_MetaSeverity" },
  { method: "GET", path: "/Line/Mode/{modes}", operationId: "Line_GetByMode", pathParams: ["modes"] },
  {
    method: "GET",
    path: "/Line/Mode/{modes}/Disruption",
    operationId: "Line_DisruptionByMode",
    pathParams: ["modes"],
  },
  {
    method: "GET",
    path: "/Line/Mode/{modes}/Route",
    operationId: "Line_RouteByMode",
    pathParams: ["modes"],
    query: ["serviceTypes:a"],
  },
  {
    method: "GET",
    path: "/Line/Mode/{modes}/Status",
    operationId: "Line_StatusByMode",
    pathParams: ["modes"],
    query: ["detail:b", "severityLevel:s"],
  },
  { method: "GET", path: "/Line/Route", operationId: "Line_Route", query: ["serviceTypes:a"] },
  {
    method: "GET",
    path: "/Line/Search/{query}",
    operationId: "Line_Search",
    pathParams: ["query"],
    query: ["modes:a", "serviceTypes:a"],
  },
  { method: "GET", path: "/Line/Status/{severity}", operationId: "Line_StatusBySeverity", pathParams: ["severity"] },
  { method: "GET", path: "/Line/{ids}", operationId: "Line_Get", pathParams: ["ids"] },
  {
    method: "GET",
    path: "/Line/{ids}/Arrivals/{stopPointId}",
    operationId: "Line_Arrivals",
    pathParams: ["ids", "stopPointId"],
    query: ["direction:s", "destinationStationId:s"],
  },
  { method: "GET", path: "/Line/{ids}/Disruption", operationId: "Line_Disruption", pathParams: ["ids"] },
  {
    method: "GET",
    path: "/Line/{ids}/Route",
    operationId: "Line_LineRoutesByIds",
    pathParams: ["ids"],
    query: ["serviceTypes:a"],
  },
  {
    method: "GET",
    path: "/Line/{ids}/Status",
    operationId: "Line_StatusByIds",
    pathParams: ["ids"],
    query: ["detail:b"],
  },
  {
    method: "GET",
    path: "/Line/{ids}/Status/{StartDate}/to/{EndDate}",
    operationId: "Line_Status",
    pathParams: ["ids", "StartDate", "EndDate"],
    query: ["detail:b", "startDate:s!", "endDate:s!", "dateRange.startDate:s", "dateRange.endDate:s"],
  },
  {
    method: "GET",
    path: "/Line/{id}/Route/Sequence/{direction}",
    operationId: "Line_RouteSequence",
    pathParams: ["id", "direction"],
    query: ["serviceTypes:a", "excludeCrowding:b"],
  },
  {
    method: "GET",
    path: "/Line/{id}/StopPoints",
    operationId: "Line_StopPoints",
    pathParams: ["id"],
    query: ["tflOperatedNationalRailStationsOnly:b"],
  },
  {
    method: "GET",
    path: "/Line/{id}/Timetable/{fromStopPointId}",
    operationId: "Line_Timetable",
    pathParams: ["fromStopPointId", "id"],
  },
  {
    method: "GET",
    path: "/Line/{id}/Timetable/{fromStopPointId}/to/{toStopPointId}",
    operationId: "Line_TimetableTo",
    pathParams: ["fromStopPointId", "id", "toStopPointId"],
  },
  { method: "GET", path: "/Mode/ActiveServiceTypes", operationId: "Mode_GetActiveServiceTypes" },
  {
    method: "GET",
    path: "/Mode/{mode}/Arrivals",
    operationId: "Mode_Arrivals",
    pathParams: ["mode"],
    query: ["count:i"],
  },
  {
    method: "GET",
    path: "/Occupancy/BikePoints/{ids}",
    operationId: "Occupancy_GetBikePointsOccupancies",
    pathParams: ["ids"],
  },
  { method: "GET", path: "/Occupancy/CarPark", operationId: "Occupancy_GetAllCarParks" },
  { method: "GET", path: "/Occupancy/CarPark/{id}", operationId: "Occupancy_Get", pathParams: ["id"] },
  { method: "GET", path: "/Occupancy/ChargeConnector", operationId: "Occupancy_GetAllChargeConnectorStatus" },
  {
    method: "GET",
    path: "/Occupancy/ChargeConnector/{ids}",
    operationId: "Occupancy_GetChargeConnectorStatus",
    pathParams: ["ids"],
  },
  {
    method: "GET",
    path: "/Place",
    operationId: "Place_GetByGeo",
    query: [
      "radius:n",
      "categories:a",
      "includeChildren:b",
      "type:a",
      "activeOnly:b",
      "numberOfPlacesToReturn:i",
      "placeGeo.swLat:n",
      "placeGeo.swLon:n",
      "placeGeo.neLat:n",
      "placeGeo.neLon:n",
      "placeGeo.lat:n",
      "placeGeo.lon:n",
    ],
  },
  {
    method: "GET",
    path: "/Place/Address/Streets/{Postcode}",
    operationId: "Place_GetStreetsByPostCode",
    pathParams: ["Postcode"],
    query: ["postcode:s!", "postcodeInput.postcode:s"],
  },
  { method: "GET", path: "/Place/Meta/Categories", operationId: "Place_MetaCategories" },
  { method: "GET", path: "/Place/Meta/PlaceTypes", operationId: "Place_MetaPlaceTypes" },
  { method: "GET", path: "/Place/Search", operationId: "Place_Search", query: ["name:s!", "types:a"] },
  {
    method: "GET",
    path: "/Place/Type/{types}",
    operationId: "Place_GetByType",
    pathParams: ["types"],
    query: ["activeOnly:b"],
  },
  { method: "GET", path: "/Place/{id}", operationId: "Place_Get", pathParams: ["id"], query: ["includeChildren:b"] },
  {
    method: "GET",
    path: "/Place/{type}/At/{Lat}/{Lon}",
    operationId: "Place_GetAt",
    pathParams: ["type", "Lat", "Lon"],
    query: ["lat:s!", "lon:s!", "location.lat:n!", "location.lon:n!"],
  },
  {
    method: "GET",
    path: "/Place/{type}/overlay/{z}/{Lat}/{Lon}/{width}/{height}",
    operationId: "Place_GetOverlay",
    pathParams: ["z", "type", "width", "height", "Lat", "Lon"],
    query: ["lat:s!", "lon:s!", "location.lat:n!", "location.lon:n!"],
  },
  { method: "GET", path: "/Road", operationId: "Road_Get" },
  { method: "GET", path: "/Road/Meta/Categories", operationId: "Road_MetaCategories" },
  { method: "GET", path: "/Road/Meta/Severities", operationId: "Road_MetaSeverities" },
  {
    method: "GET",
    path: "/Road/all/Disruption/{disruptionIds}",
    operationId: "Road_DisruptionById",
    pathParams: ["disruptionIds"],
    query: ["stripContent:b"],
  },
  {
    method: "GET",
    path: "/Road/all/Street/Disruption",
    operationId: "Road_DisruptedStreets",
    query: ["startDate:s!", "endDate:s!"],
  },
  { method: "GET", path: "/Road/{ids}", operationId: "Road_GetByIds", pathParams: ["ids"] },
  {
    method: "GET",
    path: "/Road/{ids}/Disruption",
    operationId: "Road_Disruption",
    pathParams: ["ids"],
    query: ["stripContent:b", "severities:a", "categories:a", "closures:b"],
  },
  {
    method: "GET",
    path: "/Road/{ids}/Status",
    operationId: "Road_Status",
    pathParams: ["ids"],
    query: ["dateRangeNullable.startDate:s", "dateRangeNullable.endDate:s"],
  },
  { method: "GET", path: "/Search", operationId: "Search_Get", query: ["query:s!"] },
  { method: "GET", path: "/Search/BusSchedules", operationId: "Search_BusSchedules", query: ["query:s!"] },
  { method: "GET", path: "/Search/Meta/Categories", operationId: "Search_MetaCategories" },
  { method: "GET", path: "/Search/Meta/SearchProviders", operationId: "Search_MetaSearchProviders" },
  { method: "GET", path: "/Search/Meta/Sorts", operationId: "Search_MetaSorts" },
  {
    method: "GET",
    path: "/StopPoint",
    operationId: "StopPoint_GetByGeoPoint",
    query: [
      "stopTypes:a!",
      "radius:i",
      "useStopPointHierarchy:b",
      "modes:a",
      "categories:a",
      "returnLines:b",
      "location.lat:n!",
      "location.lon:n!",
    ],
  },
  { method: "GET", path: "/StopPoint/Meta/Categories", operationId: "StopPoint_MetaCategories" },
  { method: "GET", path: "/StopPoint/Meta/Modes", operationId: "StopPoint_MetaModes" },
  { method: "GET", path: "/StopPoint/Meta/StopTypes", operationId: "StopPoint_MetaStopTypes" },
  {
    method: "GET",
    path: "/StopPoint/Mode/{modes}",
    operationId: "StopPoint_GetByMode",
    pathParams: ["modes"],
    query: ["page:i"],
  },
  {
    method: "GET",
    path: "/StopPoint/Mode/{modes}/Disruption",
    operationId: "StopPoint_DisruptionByMode",
    pathParams: ["modes"],
    query: ["includeRouteBlockedStops:b"],
  },
  {
    method: "GET",
    path: "/StopPoint/Search",
    operationId: "StopPoint_SearchByQuery",
    query: [
      "query:s!",
      "modes:a",
      "faresOnly:b",
      "maxResults:i",
      "lines:a",
      "includeHubs:b",
      "tflOperatedNationalRailStationsOnly:b",
    ],
  },
  {
    method: "GET",
    path: "/StopPoint/Search/{query}",
    operationId: "StopPoint_Search",
    pathParams: ["query"],
    query: ["modes:a", "faresOnly:b", "maxResults:i", "lines:a", "includeHubs:b", "tflOperatedNationalRailStationsOnly:b"],
  },
  {
    method: "GET",
    path: "/StopPoint/ServiceTypes",
    operationId: "StopPoint_GetServiceTypes",
    query: ["id:s!", "lineIds:a", "modes:a"],
  },
  {
    method: "GET",
    path: "/StopPoint/Sms/{id}",
    operationId: "StopPoint_GetBySms",
    pathParams: ["id"],
    query: ["output:s"],
  },
  { method: "GET", path: "/StopPoint/Type/{types}", operationId: "StopPoint_GetByType", pathParams: ["types"] },
  {
    method: "GET",
    path: "/StopPoint/Type/{types}/page/{page}",
    operationId: "StopPoint_GetByTypeWithPagination",
    pathParams: ["types", "page"],
  },
  {
    method: "GET",
    path: "/StopPoint/{ids}",
    operationId: "StopPoint_Get",
    pathParams: ["ids"],
    query: ["includeCrowdingData:b"],
  },
  {
    method: "GET",
    path: "/StopPoint/{ids}/Disruption",
    operationId: "StopPoint_Disruption",
    pathParams: ["ids"],
    query: ["getFamily:b", "includeRouteBlockedStops:b", "flattenResponse:b"],
  },
  {
    method: "GET",
    path: "/StopPoint/{id}/ArrivalDepartures",
    operationId: "StopPoint_ArrivalDepartures",
    pathParams: ["id"],
    query: ["lineIds:a!"],
  },
  { method: "GET", path: "/StopPoint/{id}/Arrivals", operationId: "StopPoint_Arrivals", pathParams: ["id"] },
  {
    method: "GET",
    path: "/StopPoint/{id}/CanReachOnLine/{lineId}",
    operationId: "StopPoint_ReachableFrom",
    pathParams: ["id", "lineId"],
    query: ["serviceTypes:a"],
  },
  {
    method: "GET",
    path: "/StopPoint/{id}/Crowding/{line}",
    operationId: "StopPoint_Crowding",
    pathParams: ["id", "line"],
    query: ["direction:s!"],
  },
  {
    method: "GET",
    path: "/StopPoint/{id}/DirectionTo/{toStopPointId}",
    operationId: "StopPoint_Direction",
    pathParams: ["id", "toStopPointId"],
    query: ["lineId:s"],
  },
  {
    method: "GET",
    path: "/StopPoint/{id}/Route",
    operationId: "StopPoint_Route",
    pathParams: ["id"],
    query: ["serviceTypes:a"],
  },
  {
    method: "GET",
    path: "/StopPoint/{id}/placeTypes",
    operationId: "StopPoint_GetPlaceTypes",
    pathParams: ["id"],
    query: ["placeTypes:a!"],
  },
  {
    method: "GET",
    path: "/StopPoint/{stopPointId}/CarParks",
    operationId: "StopPoint_GetCarParksById",
    pathParams: ["stopPointId"],
  },
  {
    method: "GET",
    path: "/StopPoint/{stopPointId}/TaxiRanks",
    operationId: "StopPoint_GetTaxiRanksByIds",
    pathParams: ["stopPointId"],
  },
  {
    method: "GET",
    path: "/TravelTimes/compareOverlay/{z}/mapcenter/{mapCenterLat}/{mapCenterLon}/pinlocation/{pinLat}/{pinLon}/dimensions/{width}/{height}",
    operationId: "TravelTime_GetCompareOverlay",
    pathParams: ["z", "pinLat", "pinLon", "mapCenterLat", "mapCenterLon", "width", "height"],
    query: [
      "scenarioTitle:s!",
      "timeOfDayId:s!",
      "modeId:s!",
      "direction:s!",
      "travelTimeInterval:i!",
      "compareType:s!",
      "compareValue:s!",
    ],
  },
  {
    method: "GET",
    path: "/TravelTimes/overlay/{z}/mapcenter/{mapCenterLat}/{mapCenterLon}/pinlocation/{pinLat}/{pinLon}/dimensions/{width}/{height}",
    operationId: "TravelTime_GetOverlay",
    pathParams: ["z", "pinLat", "pinLon", "mapCenterLat", "mapCenterLon", "width", "height"],
    query: ["scenarioTitle:s!", "timeOfDayId:s!", "modeId:s!", "direction:s!", "travelTimeInterval:i!"],
  },
  { method: "GET", path: "/Vehicle/{ids}/Arrivals", operationId: "Vehicle_Get", pathParams: ["ids"] },
];

const TYPE_CODES: Readonly<Record<string, ParamType>> = {
  s: "string",
  string: "string",
  n: "number",
  number: "number",
  i: "integer",
  integer: "integer",
  b: "boolean",
  boolean: "boolean",
  a: "array",
  array: "array",
};

/** Decode a compact `name:type` (optionally `!`-suffixed) query declaration. */
export function parseQueryParam(entry: string): QueryParam {
  const required = entry.endsWith("!");
  const body = required ? entry.slice(0, -1) : entry;
  const separator = body.indexOf(":");
  const name = separator < 0 ? body : body.slice(0, separator);
  const rawType = separator < 0 ? "s" : body.slice(separator + 1);
  return { name, type: TYPE_CODES[rawType] ?? "string", required };
}

/** Look up a declared operation by its OpenAPI `operationId`. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted for a templated path parameter. */
export type PathValue = string | number | readonly string[];

/** Value accepted for a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Per-operation arguments: templated path values plus query values. */
export interface CallParams {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link TflClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** TfL application key sent as the `app_key` query parameter. */
  appKey?: string;
  /** TfL application id sent as the `app_id` query parameter. */
  appId?: string;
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

/** Bound convenience method for one operation. */
export type Operation = (params?: CallParams, options?: RequestOptions) => Promise<unknown>;

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://api.digital.tfl.gov.uk";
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function renderPathValue(value: PathValue): string {
  const parts = typeof value === "string" || typeof value === "number" ? [String(value)] : value.map(String);
  return parts.map(encodeURIComponent).join(",");
}

/**
 * Typed client for the Transport for London Unified API.
 *
 * @example
 * const client = new TflClient({ appKey: process.env.TFL_APP_KEY });
 * const stops = await client.call("StopPoint_Search", { path: { query: "waterloo" } });
 */
export class TflClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appId = options.appId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Bound method per declared operation, keyed by `operationId`. */
  operations(): Record<string, Operation> {
    const map: Record<string, Operation> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      map[endpoint.operationId] = (params, options) => this.call(endpoint.operationId, params, options);
    }
    return map;
  }

  /** Build a same-origin URL for a known endpoint. */
  buildUrl(endpoint: EndpointSpec, params: CallParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const rendered = endpoint.path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params.path?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return renderPathValue(value);
    });
    const url = new URL(`${base}${rendered}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }

    for (const entry of endpoint.query ?? []) {
      const param = parseQueryParam(entry);
      if (param.required && params.query?.[param.name] === undefined) {
        throw new Error(`Missing required query parameter: ${param.name}`);
      }
    }

    for (const [key, value] of Object.entries(params.query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }

    if (this.appKey !== undefined) {
      url.searchParams.set("app_key", this.appKey);
    }
    if (this.appId !== undefined) {
      url.searchParams.set("app_id", this.appId);
    }
    return url;
  }

  /** Execute a declared operation by `operationId`. */
  async call<T = unknown>(operationId: string, params: CallParams = {}, options: RequestOptions = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint, params, options);
  }

  private async request<T>(endpoint: EndpointSpec, params: CallParams, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(endpoint, params);
    const label = `${endpoint.method} ${endpoint.path}`;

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

        const response = await this.fetchFn(url, { method: endpoint.method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${label}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${label}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new TflClient(options)`. */
export function createClient(options: ClientOptions = {}): TflClient {
  return new TflClient(options);
}
