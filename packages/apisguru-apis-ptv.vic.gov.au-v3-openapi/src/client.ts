/**
 * Zero-dependency TypeScript SDK for the PTV Timetable API (version 3).
 *
 * Built on Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`) so
 * it runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Transport modes used across the PTV API: train, tram, bus, V/Line, night bus. */
export type RouteTypeId = 0 | 1 | 2 | 3 | 4;

export type ExpandOption =
  | "All"
  | "Stop"
  | "Route"
  | "Run"
  | "Direction"
  | "Disruption"
  | "VehicleDescriptor"
  | "VehiclePosition"
  | "None";

export type DisruptionStatusFilter = "current" | "planned";

export type QueryScalar = string | number | boolean | null | undefined;
export type QueryValue = QueryScalar | readonly QueryScalar[];
export type QueryParams = { readonly [key: string]: QueryValue };
export type PathParams = { readonly [key: string]: string | number };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface Status {
  readonly version?: string;
  readonly health?: number;
}

export interface StopModel {
  readonly stop_id?: number;
  readonly stop_name?: string;
  readonly stop_suburb?: string;
  readonly stop_landmark?: string;
  readonly stop_latitude?: number;
  readonly stop_longitude?: number;
  readonly stop_distance?: number;
  readonly stop_sequence?: number;
  readonly route_type?: number;
}

export interface Departure {
  readonly stop_id?: number;
  readonly route_id?: number;
  readonly run_id?: number;
  readonly run_ref?: string;
  readonly direction_id?: number;
  readonly disruption_ids?: readonly number[];
  readonly scheduled_departure_utc?: string;
  readonly estimated_departure_utc?: string;
  readonly at_platform?: boolean;
  readonly platform_number?: string;
  readonly flags?: string;
  readonly departure_sequence?: number;
}

export interface Direction {
  readonly direction_id?: number;
  readonly direction_name?: string;
  readonly route_id?: number;
  readonly route_type?: number;
  readonly route_direction_description?: string;
}

export interface Disruption {
  readonly disruption_id?: number;
  readonly title?: string;
  readonly description?: string;
  readonly disruption_type?: string;
  readonly disruption_status?: string;
  readonly colour?: string;
  readonly display_on_board?: boolean;
  readonly display_status?: boolean;
  readonly from_date?: string;
  readonly to_date?: string;
  readonly last_updated?: string;
  readonly published_on?: string;
  readonly url?: string;
}

export interface Run {
  readonly run_id?: number;
  readonly run_ref?: string;
  readonly route_id?: number;
  readonly route_type?: number;
  readonly direction_id?: number;
  readonly final_stop_id?: number;
  readonly destination_name?: string;
  readonly status?: string;
  readonly run_sequence?: number;
  readonly express_stop_count?: number;
}

export interface RouteType {
  readonly route_type?: number;
  readonly route_type_name?: string;
}

export interface ResultRoute {
  readonly route_id?: number;
  readonly route_name?: string;
  readonly route_number?: string;
  readonly route_type?: number;
  readonly route_gtfs_id?: string;
}

export interface ResultStop extends StopModel {
  readonly routes?: readonly ResultRoute[];
}

export interface ResultOutlet {
  readonly outlet_name?: string;
  readonly outlet_business?: string;
  readonly outlet_suburb?: string;
  readonly outlet_postcode?: number;
  readonly outlet_latitude?: number;
  readonly outlet_longitude?: number;
  readonly outlet_notes?: string;
  readonly outlet_distance?: number;
}

export interface DeparturesResponse {
  readonly departures?: readonly Departure[];
  readonly stops?: { readonly [key: string]: StopModel };
  readonly routes?: { readonly [key: string]: Json };
  readonly runs?: { readonly [key: string]: Run };
  readonly directions?: { readonly [key: string]: Direction };
  readonly disruptions?: { readonly [key: string]: Disruption };
  readonly status?: Status;
}

export interface DirectionsResponse {
  readonly directions?: readonly Direction[];
  readonly status?: Status;
}

export interface DisruptionResponse {
  readonly disruption?: Disruption;
  readonly status?: Status;
}

export interface DisruptionsResponse {
  readonly disruptions?: { readonly [key: string]: readonly Disruption[] };
  readonly status?: Status;
}

export interface DisruptionModesResponse {
  readonly disruption_modes?: readonly { readonly disruption_mode?: number; readonly disruption_mode_name?: string }[];
  readonly status?: Status;
}

export interface OutletResponse {
  readonly outlets?: readonly ResultOutlet[];
  readonly status?: Status;
}

export interface RouteResponse {
  readonly route?: Json;
  readonly status?: Status;
}

export interface RouteTypesResponse {
  readonly route_types?: readonly RouteType[];
  readonly status?: Status;
}

export interface RunsResponse {
  readonly runs?: readonly Run[];
  readonly status?: Status;
}

export interface RunResponse {
  readonly run?: Run;
  readonly status?: Status;
}

export interface SearchResult {
  readonly stops?: readonly ResultStop[];
  readonly routes?: readonly ResultRoute[];
  readonly outlets?: readonly ResultOutlet[];
  readonly status?: Status;
}

export interface StopsByDistanceResponse {
  readonly stops?: readonly StopModel[];
  readonly disruptions?: { readonly [key: string]: Disruption };
  readonly status?: Status;
}

export interface StopsOnRouteResponse {
  readonly stops?: readonly (StopModel & { readonly disruption_ids?: readonly number[] })[];
  readonly disruptions?: { readonly [key: string]: Disruption };
  readonly geopath?: readonly Json[];
  readonly status?: Status;
}

export interface StopResponse {
  readonly stop?: StopModel & {
    readonly station_type?: string;
    readonly station_description?: string;
    readonly disruption_ids?: readonly number[];
  };
  readonly disruptions?: { readonly [key: string]: Disruption };
  readonly status?: Status;
}

export interface StoppingPattern {
  readonly departures?: readonly Departure[];
  readonly stops?: { readonly [key: string]: StopModel };
  readonly routes?: { readonly [key: string]: Json };
  readonly runs?: { readonly [key: string]: Run };
  readonly directions?: { readonly [key: string]: Direction };
  readonly disruptions?: readonly Disruption[];
  readonly status?: Status;
}

export interface FareEstimate {
  readonly zone_1?: { readonly min_zone?: number; readonly max_zone?: number; readonly fare_estimate?: number };
  readonly zone_2?: { readonly min_zone?: number; readonly max_zone?: number; readonly fare_estimate?: number };
  readonly is_early_touch_off?: boolean;
  readonly is_journey_in_free_tram_zone?: boolean;
  readonly travelled_route_types?: readonly number[];
  readonly status?: Status;
}

export interface DeparturesQuery {
  readonly platform_numbers?: readonly number[];
  readonly direction_id?: number;
  readonly gtfs?: boolean;
  readonly date_utc?: string;
  readonly max_results?: number;
  readonly include_cancelled?: boolean;
  readonly look_backwards?: boolean;
  readonly expand?: readonly ExpandOption[];
  readonly include_geopath?: boolean;
}

export interface DisruptionsQuery {
  readonly route_types?: readonly RouteTypeId[];
  readonly disruption_modes?: readonly number[];
  readonly disruption_status?: DisruptionStatusFilter;
}

export interface FareEstimateQuery {
  readonly journey_touch_on_utc?: string;
  readonly journey_touch_off_utc?: string;
  readonly is_journey_in_free_tram_zone?: boolean;
  readonly travelled_route_types?: readonly RouteTypeId[];
}

export interface SearchQuery {
  readonly route_types?: readonly RouteTypeId[];
  readonly latitude?: number;
  readonly longitude?: number;
  readonly max_distance?: number;
  readonly include_addresses?: boolean;
  readonly include_outlets?: boolean;
  readonly match_stop_by_suburb?: boolean;
  readonly match_route_by_suburb?: boolean;
  readonly match_stop_by_gtfs_stop_id?: boolean;
}

export interface StopsByLocationQuery {
  readonly route_types?: readonly RouteTypeId[];
  readonly max_results?: number;
  readonly max_distance?: number;
  readonly stop_disruptions?: boolean;
}

export interface StopsForRouteQuery {
  readonly direction_id?: number;
  readonly stop_disruptions?: boolean;
  readonly include_geopath?: boolean;
  readonly geopath_utc?: string;
}

export interface StopDetailsQuery {
  readonly stop_location?: boolean;
  readonly stop_amenities?: boolean;
  readonly stop_accessibility?: boolean;
  readonly stop_contact?: boolean;
  readonly stop_ticket?: boolean;
  readonly gtfs?: boolean;
  readonly stop_staffing?: boolean;
  readonly stop_disruptions?: boolean;
}

export interface RunsQuery {
  readonly expand?: readonly ExpandOption[];
  readonly date_utc?: string;
  readonly include_geopath?: boolean;
}

export interface RunsExpandQuery {
  readonly expand: readonly ExpandOption[];
  readonly date_utc?: string;
  readonly include_geopath?: boolean;
}

export interface PatternsQuery {
  readonly expand: readonly ExpandOption[];
  readonly stop_id?: number;
  readonly date_utc?: string;
  readonly include_skipped_stops?: boolean;
  readonly include_geopath?: boolean;
}

export interface RoutesQuery {
  readonly route_types?: readonly RouteTypeId[];
  readonly route_name?: string;
}

export interface RouteByIdQuery {
  readonly include_geopath?: boolean;
  readonly geopath_utc?: string;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  /** PTV developer id, appended as `devid` on every request. */
  readonly devid?: string;
  /** Signs `pathname + search` (HMAC-SHA1 of the request path with your private key). */
  readonly signature?: (requestPath: string) => string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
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

const DEFAULT_BASE_URL = "https://timetableapi.ptv.vic.gov.au";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    UNSAFE_CHARS.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function appendQueryValue(url: URL, key: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    const parts = value
      .filter((item) => item !== undefined && item !== null)
      .map((item) => String(item));
    if (parts.length > 0) url.searchParams.set(key, parts.join(","));
    return;
  }
  url.searchParams.set(key, String(value));
}

function appendQuery(url: URL, query?: object): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    appendQueryValue(url, key, value);
  }
}

export function buildUrl<Q extends object = QueryParams>(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: Q
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  appendQuery(url, query);
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v3/departures/route_type/{route_type}/stop/{stop_id}", operationId: "Departures_GetForStop" },
  { method: "GET", path: "/v3/departures/route_type/{route_type}/stop/{stop_id}/route/{route_id}", operationId: "Departures_GetForStopAndRoute" },
  { method: "GET", path: "/v3/directions/route/{route_id}", operationId: "Directions_ForRoute" },
  { method: "GET", path: "/v3/directions/{direction_id}", operationId: "Directions_ForDirection" },
  { method: "GET", path: "/v3/directions/{direction_id}/route_type/{route_type}", operationId: "Directions_ForDirectionAndType" },
  { method: "GET", path: "/v3/disruptions", operationId: "Disruptions_GetAllDisruptions" },
  { method: "GET", path: "/v3/disruptions/modes", operationId: "Disruptions_GetDisruptionModes" },
  { method: "GET", path: "/v3/disruptions/route/{route_id}", operationId: "Disruptions_GetDisruptionsByRoute" },
  { method: "GET", path: "/v3/disruptions/route/{route_id}/stop/{stop_id}", operationId: "Disruptions_GetDisruptionsByRouteAndStop" },
  { method: "GET", path: "/v3/disruptions/stop/{stop_id}", operationId: "Disruptions_GetDisruptionsByStop" },
  { method: "GET", path: "/v3/disruptions/{disruption_id}", operationId: "Disruptions_GetDisruptionById" },
  { method: "GET", path: "/v3/fare_estimate/min_zone/{minZone}/max_zone/{maxZone}", operationId: "FareEstimate_GetFareEstimateByZone" },
  { method: "GET", path: "/v3/outlets", operationId: "Outlets_GetAllOutlets" },
  { method: "GET", path: "/v3/outlets/location/{latitude},{longitude}", operationId: "Outlets_GetOutletsByGeolocation" },
  { method: "GET", path: "/v3/pattern/run/{run_ref}/route_type/{route_type}", operationId: "Patterns_GetPatternByRun" },
  { method: "GET", path: "/v3/route_types", operationId: "RouteTypes_GetRouteTypes" },
  { method: "GET", path: "/v3/routes", operationId: "Routes_OneOrMoreRoutes" },
  { method: "GET", path: "/v3/routes/{route_id}", operationId: "Routes_RouteFromId" },
  { method: "GET", path: "/v3/runs/route/{route_id}", operationId: "Runs_ForRoute" },
  { method: "GET", path: "/v3/runs/route/{route_id}/route_type/{route_type}", operationId: "Runs_ForRouteAndRouteType" },
  { method: "GET", path: "/v3/runs/{run_ref}", operationId: "Runs_ForRun" },
  { method: "GET", path: "/v3/runs/{run_ref}/route_type/{route_type}", operationId: "Runs_ForRunAndRouteType" },
  { method: "GET", path: "/v3/search/{search_term}", operationId: "Search_Search" },
  { method: "GET", path: "/v3/stops/location/{latitude},{longitude}", operationId: "Stops_StopsByGeolocation" },
  { method: "GET", path: "/v3/stops/route/{route_id}/route_type/{route_type}", operationId: "Stops_StopsForRoute" },
  { method: "GET", path: "/v3/stops/{stop_id}/route_type/{route_type}", operationId: "Stops_StopDetails" },
];

export class PtvClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly devid: string | undefined;
  private readonly signature: ((requestPath: string) => string) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.devid = config.devid;
    this.signature = config.signature;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    this.defaultHeaders = headers;
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    query?: object
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    if (this.devid !== undefined) url.searchParams.set("devid", this.devid);
    if (this.signature !== undefined) {
      url.searchParams.set("signature", this.signature(`${url.pathname}${url.search}`));
    }
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`PTV request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  departuresForStop(routeType: RouteTypeId, stopId: number, query?: DeparturesQuery): Promise<DeparturesResponse> {
    return this.send("GET", "/v3/departures/route_type/{route_type}/stop/{stop_id}", { route_type: routeType, stop_id: stopId }, query);
  }

  departuresForStopAndRoute(
    routeType: RouteTypeId,
    stopId: number,
    routeId: string,
    query?: DeparturesQuery
  ): Promise<DeparturesResponse> {
    return this.send(
      "GET",
      "/v3/departures/route_type/{route_type}/stop/{stop_id}/route/{route_id}",
      { route_type: routeType, stop_id: stopId, route_id: routeId },
      query
    );
  }

  directionsForRoute(routeId: number): Promise<DirectionsResponse> {
    return this.send("GET", "/v3/directions/route/{route_id}", { route_id: routeId });
  }

  directionsForDirection(directionId: number): Promise<DirectionsResponse> {
    return this.send("GET", "/v3/directions/{direction_id}", { direction_id: directionId });
  }

  directionsForDirectionAndType(directionId: number, routeType: RouteTypeId): Promise<DirectionsResponse> {
    return this.send("GET", "/v3/directions/{direction_id}/route_type/{route_type}", {
      direction_id: directionId,
      route_type: routeType,
    });
  }

  disruptions(query?: DisruptionsQuery): Promise<DisruptionsResponse> {
    return this.send("GET", "/v3/disruptions", undefined, query);
  }

  disruptionModes(): Promise<DisruptionModesResponse> {
    return this.send("GET", "/v3/disruptions/modes");
  }

  disruptionsForRoute(routeId: number, status?: DisruptionStatusFilter): Promise<DisruptionsResponse> {
    return this.send("GET", "/v3/disruptions/route/{route_id}", { route_id: routeId }, { disruption_status: status });
  }

  disruptionsForRouteAndStop(
    routeId: number,
    stopId: number,
    status?: DisruptionStatusFilter
  ): Promise<DisruptionsResponse> {
    return this.send(
      "GET",
      "/v3/disruptions/route/{route_id}/stop/{stop_id}",
      { route_id: routeId, stop_id: stopId },
      { disruption_status: status }
    );
  }

  disruptionsForStop(stopId: number, status?: DisruptionStatusFilter): Promise<DisruptionsResponse> {
    return this.send("GET", "/v3/disruptions/stop/{stop_id}", { stop_id: stopId }, { disruption_status: status });
  }

  disruption(disruptionId: number): Promise<DisruptionResponse> {
    return this.send("GET", "/v3/disruptions/{disruption_id}", { disruption_id: disruptionId });
  }

  fareEstimate(minZone: number, maxZone: number, query?: FareEstimateQuery): Promise<FareEstimate> {
    return this.send(
      "GET",
      "/v3/fare_estimate/min_zone/{minZone}/max_zone/{maxZone}",
      { minZone, maxZone },
      query
    );
  }

  outlets(maxResults?: number): Promise<OutletResponse> {
    return this.send("GET", "/v3/outlets", undefined, { max_results: maxResults });
  }

  outletsNear(latitude: number, longitude: number, maxDistance?: number, maxResults?: number): Promise<OutletResponse> {
    return this.send(
      "GET",
      "/v3/outlets/location/{latitude},{longitude}",
      { latitude, longitude },
      { max_distance: maxDistance, max_results: maxResults }
    );
  }

  patternForRun(runRef: string, routeType: RouteTypeId, query: PatternsQuery): Promise<StoppingPattern> {
    return this.send(
      "GET",
      "/v3/pattern/run/{run_ref}/route_type/{route_type}",
      { run_ref: runRef, route_type: routeType },
      query
    );
  }

  routeTypes(): Promise<RouteTypesResponse> {
    return this.send("GET", "/v3/route_types");
  }

  routes(query?: RoutesQuery): Promise<RouteResponse> {
    return this.send("GET", "/v3/routes", undefined, query);
  }

  route(routeId: number, query?: RouteByIdQuery): Promise<RouteResponse> {
    return this.send("GET", "/v3/routes/{route_id}", { route_id: routeId }, query);
  }

  runsForRoute(routeId: number, query?: RunsQuery): Promise<RunsResponse> {
    return this.send("GET", "/v3/runs/route/{route_id}", { route_id: routeId }, query);
  }

  runsForRouteAndType(routeId: number, routeType: RouteTypeId, query: RunsExpandQuery): Promise<RunsResponse> {
    return this.send("GET", "/v3/runs/route/{route_id}/route_type/{route_type}", { route_id: routeId, route_type: routeType }, query);
  }

  run(runRef: string, query: RunsExpandQuery): Promise<RunsResponse> {
    return this.send("GET", "/v3/runs/{run_ref}", { run_ref: runRef }, query);
  }

  runForType(runRef: string, routeType: RouteTypeId, query: RunsExpandQuery): Promise<RunResponse> {
    return this.send("GET", "/v3/runs/{run_ref}/route_type/{route_type}", { run_ref: runRef, route_type: routeType }, query);
  }

  search(searchTerm: string, query?: SearchQuery): Promise<SearchResult> {
    return this.send("GET", "/v3/search/{search_term}", { search_term: searchTerm }, query);
  }

  stopsNear(latitude: number, longitude: number, query?: StopsByLocationQuery): Promise<StopsByDistanceResponse> {
    return this.send("GET", "/v3/stops/location/{latitude},{longitude}", { latitude, longitude }, query);
  }

  stopsForRoute(routeId: number, routeType: RouteTypeId, query?: StopsForRouteQuery): Promise<StopsOnRouteResponse> {
    return this.send("GET", "/v3/stops/route/{route_id}/route_type/{route_type}", { route_id: routeId, route_type: routeType }, query);
  }

  stopDetails(stopId: number, routeType: RouteTypeId, query?: StopDetailsQuery): Promise<StopResponse> {
    return this.send("GET", "/v3/stops/{stop_id}/route_type/{route_type}", { stop_id: stopId, route_type: routeType }, query);
  }
}

export function createClient(config: ClientConfig = {}): PtvClient {
  return new PtvClient(config);
}
