/**
 * Zero-dependency TypeScript SDK for the DFlight API (v1.0.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** GeoJSON geometry as returned by the DFlight API. */
export interface GeoJsonGeometry {
  type?: string;
  coordinates?: unknown;
  geometries?: unknown;
  heightInformation?: Record<string, unknown>;
}

/** GeoJSON Feature as returned by the DFlight API. */
export interface GeoJsonFeature {
  type?: string;
  geometry?: GeoJsonGeometry;
  properties?: Record<string, unknown>;
}

/** GeoJSON FeatureCollection as returned by the DFlight API. */
export interface FeatureCollection {
  type?: string;
  features?: GeoJsonFeature[];
}

/** Response envelope for single-collection endpoints. */
export interface FeaturesResponse {
  found: FeatureCollection;
}

/** Response envelope for airspace endpoints (one collection per requested type). */
export interface AirspaceResponse {
  found: FeatureCollection[];
}

/** A single FastAPI validation error entry. */
export interface ValidationError {
  loc?: (string | number)[];
  msg?: string;
  type?: string;
}

/** 422 validation error payload. */
export interface HttpValidationError {
  detail?: ValidationError[];
}

/** Geometry-defining arguments for point/distance requests. */
export interface ByDistance {
  latitude: number;
  longitude: number;
  distance: number;
}

/** Geometry-defining arguments for polygon requests. */
export interface ByPolygon {
  poly: Record<string, unknown>;
}

/** Geometry-defining arguments for along-route requests. */
export interface ByRoute {
  route: Record<string, unknown>;
}

export interface AirspaceByDistance extends ByDistance {
  asptypes: string[];
}

export interface AirspaceByPolygon extends ByPolygon {
  asptypes: string[];
}

export interface AirspaceByRoute extends ByRoute {
  asptypes: string[];
}

export interface WxByDistance extends ByDistance {
  wxtypes: string[];
  hours: number;
}

export interface WxByPolygon extends ByPolygon {
  wxtypes: string[];
  hours: number;
}

export interface WxByRoute extends ByRoute {
  wxtypes: string[];
  hours: number;
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: FetchLike;
  headers?: Record<string, string>;
  apiKey?: string;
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

const AERO = "/us/v1/aerodromes";
const ASP = "/us/v1/airspace";
const OBS = "/us/v1/obstacles";
const TFR = "/us/v1/restrictions";
const SSA = "/us/v1/ssa";
const UOA = "/us/v1/uoa";
const VEN = "/us/v1/venues";
const WX = "/us/v1/wx-forecast";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: `${AERO}/distance-query`, operationId: "aerodromes_by_distance_us_v1_aerodromes_distance_query_post" },
  { method: "POST", path: `${AERO}/polygon-query`, operationId: "aerodromes_by_poly_us_v1_aerodromes_polygon_query_post" },
  { method: "POST", path: `${AERO}/route-query`, operationId: "aerodromes_by_route_us_v1_aerodromes_route_query_post" },
  { method: "POST", path: `${ASP}/distance-query`, operationId: "asp_by_distance_us_v1_airspace_distance_query_post" },
  { method: "POST", path: `${ASP}/polygon-query`, operationId: "asp_by_poly_us_v1_airspace_polygon_query_post" },
  { method: "POST", path: `${ASP}/route-query`, operationId: "asp_by_route_us_v1_airspace_route_query_post" },
  { method: "POST", path: `${OBS}/distance-query`, operationId: "obstacles_by_distance_us_v1_obstacles_distance_query_post" },
  { method: "POST", path: `${OBS}/polygon-query`, operationId: "obstacles_by_poly_us_v1_obstacles_polygon_query_post" },
  { method: "POST", path: `${OBS}/route-query`, operationId: "obstacles_by_route_us_v1_obstacles_route_query_post" },
  { method: "POST", path: `${TFR}/distance-query`, operationId: "tfr_by_distance_us_v1_restrictions_distance_query_post" },
  { method: "POST", path: `${TFR}/polygon-query`, operationId: "tfr_by_poly_us_v1_restrictions_polygon_query_post" },
  { method: "POST", path: `${TFR}/route-query`, operationId: "tfr_by_route_us_v1_restrictions_route_query_post" },
  { method: "POST", path: `${SSA}/distance-query`, operationId: "ssa_by_distance_us_v1_ssa_distance_query_post" },
  { method: "POST", path: `${SSA}/polygon-query`, operationId: "ssa_by_poly_us_v1_ssa_polygon_query_post" },
  { method: "POST", path: `${SSA}/route-query`, operationId: "ssa_by_route_us_v1_ssa_route_query_post" },
  { method: "POST", path: `${UOA}/distance-query`, operationId: "uoa_by_distance_us_v1_uoa_distance_query_post" },
  { method: "POST", path: `${UOA}/polygon-query`, operationId: "uoa_by_poly_us_v1_uoa_polygon_query_post" },
  { method: "POST", path: `${UOA}/route-query`, operationId: "uoa_by_route_us_v1_uoa_route_query_post" },
  { method: "POST", path: `${VEN}/distance-query`, operationId: "ven_by_distance_us_v1_venues_distance_query_post" },
  { method: "POST", path: `${VEN}/polygon-query`, operationId: "ven_by_poly_us_v1_venues_polygon_query_post" },
  { method: "POST", path: `${VEN}/route-query`, operationId: "ven_by_route_us_v1_venues_route_query_post" },
  { method: "POST", path: `${WX}/distance-query`, operationId: "wx_by_distance_us_v1_wx_forecast_distance_query_post" },
  { method: "POST", path: `${WX}/polygon-query`, operationId: "wx_by_poly_us_v1_wx_forecast_polygon_query_post" },
  { method: "POST", path: `${WX}/route-query`, operationId: "wx_by_route_us_v1_wx_forecast_route_query_post" },
];

const DEFAULT_BASE_URL = "https://dflight-api.ljaero.com";

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertFinite(value: number, limit: number, label: string): void {
  if (!Number.isFinite(value) || Math.abs(value) > limit) {
    throw new Error(`${label} must be a finite number within +/-${limit}`);
  }
}

function assertDistance(value: number): void {
  if (!Number.isFinite(value) || value <= 0 || value > 25000) {
    throw new Error("distance must be a positive number of meters, at most 25000");
  }
}

function assertGeometry(value: Record<string, unknown>, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be a GeoJSON geometry object`);
  }
  const type = value.type;
  if (typeof type !== "string" || type.length === 0) {
    throw new Error(`${label} must include a GeoJSON type`);
  }
  if (!/^[A-Za-z]+$/.test(type)) {
    throw new Error(`${label} type contains forbidden characters`);
  }
  return value;
}

function assertList(values: string[], allowed: readonly string[], label: string): string[] {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error(`${label} must be a non-empty list`);
  }
  for (const value of values) {
    if (!allowed.includes(value)) {
      throw new Error(`Invalid ${label} entry: ${String(value)}`);
    }
  }
  return values;
}

function assertHours(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 24) {
    throw new Error("hours must be an integer between 1 and 24");
  }
  return value;
}

export const ASPTYPES = ["CAS", "SUA", "MAA", "MTR"] as const;
export const WXTYPES = [
  "CIG",
  "DEWPT",
  "SKY",
  "TEMP",
  "VIS",
  "WINDDIR",
  "WINDGUST",
  "WINDSPEED",
] as const;

export class DFlightClient {
  private readonly baseUrl: string;
  private readonly fetchFn: FetchLike;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey !== undefined) {
      headers["x-api-key"] = options.apiKey;
    }
    this.headers = headers;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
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
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error("Request failed");
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  private distanceBody(input: ByDistance): ByDistance {
    assertFinite(input.latitude, 90, "latitude");
    assertFinite(input.longitude, 180, "longitude");
    assertDistance(input.distance);
    return { latitude: input.latitude, longitude: input.longitude, distance: input.distance };
  }

  /** Aerodromes within a distance of a point. POST /us/v1/aerodromes/distance-query */
  async aerodromesByDistance(input: ByDistance): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${AERO}/distance-query`, this.distanceBody(input));
  }

  /** Aerodromes inside a GeoJSON polygon. POST /us/v1/aerodromes/polygon-query */
  async aerodromesByPolygon(input: ByPolygon): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${AERO}/polygon-query`, {
      poly: assertGeometry(input.poly, "poly"),
    });
  }

  /** Aerodromes along a GeoJSON LineString route. POST /us/v1/aerodromes/route-query */
  async aerodromesByRoute(input: ByRoute): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${AERO}/route-query`, {
      route: assertGeometry(input.route, "route"),
    });
  }

  /** Airspace of the requested types within a distance of a point. POST /us/v1/airspace/distance-query */
  async airspaceByDistance(input: AirspaceByDistance): Promise<AirspaceResponse> {
    return this.post<AirspaceResponse>(`${ASP}/distance-query`, {
      ...this.distanceBody(input),
      asptypes: assertList(input.asptypes, ASPTYPES, "asptypes"),
    });
  }

  /** Airspace of the requested types inside a GeoJSON polygon. POST /us/v1/airspace/polygon-query */
  async airspaceByPolygon(input: AirspaceByPolygon): Promise<AirspaceResponse> {
    return this.post<AirspaceResponse>(`${ASP}/polygon-query`, {
      poly: assertGeometry(input.poly, "poly"),
      asptypes: assertList(input.asptypes, ASPTYPES, "asptypes"),
    });
  }

  /** Airspace of the requested types traversed by a route. POST /us/v1/airspace/route-query */
  async airspaceByRoute(input: AirspaceByRoute): Promise<AirspaceResponse> {
    return this.post<AirspaceResponse>(`${ASP}/route-query`, {
      route: assertGeometry(input.route, "route"),
      asptypes: assertList(input.asptypes, ASPTYPES, "asptypes"),
    });
  }

  /** Surface obstacles within a distance of a point. POST /us/v1/obstacles/distance-query */
  async obstaclesByDistance(input: ByDistance): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${OBS}/distance-query`, this.distanceBody(input));
  }

  /** Surface obstacles inside a GeoJSON polygon. POST /us/v1/obstacles/polygon-query */
  async obstaclesByPolygon(input: ByPolygon): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${OBS}/polygon-query`, {
      poly: assertGeometry(input.poly, "poly"),
    });
  }

  /** Surface obstacles along a GeoJSON LineString route. POST /us/v1/obstacles/route-query */
  async obstaclesByRoute(input: ByRoute): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${OBS}/route-query`, {
      route: assertGeometry(input.route, "route"),
    });
  }

  /** Flight restrictions within a distance of a point. POST /us/v1/restrictions/distance-query */
  async restrictionsByDistance(input: ByDistance): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${TFR}/distance-query`, this.distanceBody(input));
  }

  /** Flight restrictions inside a GeoJSON polygon. POST /us/v1/restrictions/polygon-query */
  async restrictionsByPolygon(input: ByPolygon): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${TFR}/polygon-query`, {
      poly: assertGeometry(input.poly, "poly"),
    });
  }

  /** Flight restrictions along a GeoJSON LineString route. POST /us/v1/restrictions/route-query */
  async restrictionsByRoute(input: ByRoute): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${TFR}/route-query`, {
      route: assertGeometry(input.route, "route"),
    });
  }

  /** Special security areas within a distance of a point. POST /us/v1/ssa/distance-query */
  async specialSecurityAreasByDistance(input: ByDistance): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${SSA}/distance-query`, this.distanceBody(input));
  }

  /** Special security areas inside a GeoJSON polygon. POST /us/v1/ssa/polygon-query */
  async specialSecurityAreasByPolygon(input: ByPolygon): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${SSA}/polygon-query`, {
      poly: assertGeometry(input.poly, "poly"),
    });
  }

  /** Special security areas traversed by a route. POST /us/v1/ssa/route-query */
  async specialSecurityAreasByRoute(input: ByRoute): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${SSA}/route-query`, {
      route: assertGeometry(input.route, "route"),
    });
  }

  /** UAS Operating Areas within a distance of a point. POST /us/v1/uoa/distance-query */
  async uasOperatingAreasByDistance(input: ByDistance): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${UOA}/distance-query`, this.distanceBody(input));
  }

  /** UAS Operating Areas inside a GeoJSON polygon. POST /us/v1/uoa/polygon-query */
  async uasOperatingAreasByPolygon(input: ByPolygon): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${UOA}/polygon-query`, {
      poly: assertGeometry(input.poly, "poly"),
    });
  }

  /** UAS Operating Areas along a GeoJSON LineString route. POST /us/v1/uoa/route-query */
  async uasOperatingAreasByRoute(input: ByRoute): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${UOA}/route-query`, {
      route: assertGeometry(input.route, "route"),
    });
  }

  /** Restricted public venues within a distance of a point. POST /us/v1/venues/distance-query */
  async venuesByDistance(input: ByDistance): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${VEN}/distance-query`, this.distanceBody(input));
  }

  /** Restricted public venues inside a GeoJSON polygon. POST /us/v1/venues/polygon-query */
  async venuesByPolygon(input: ByPolygon): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${VEN}/polygon-query`, {
      poly: assertGeometry(input.poly, "poly"),
    });
  }

  /** Restricted public venues traversed by a route. POST /us/v1/venues/route-query */
  async venuesByRoute(input: ByRoute): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${VEN}/route-query`, {
      route: assertGeometry(input.route, "route"),
    });
  }

  /** Weather forecast values within a distance of a point. POST /us/v1/wx-forecast/distance-query */
  async weatherByDistance(input: WxByDistance): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${WX}/distance-query`, {
      ...this.distanceBody(input),
      wxtypes: assertList(input.wxtypes, WXTYPES, "wxtypes"),
      hours: assertHours(input.hours),
    });
  }

  /** Weather forecast values inside a GeoJSON polygon. POST /us/v1/wx-forecast/polygon-query */
  async weatherByPolygon(input: WxByPolygon): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${WX}/polygon-query`, {
      poly: assertGeometry(input.poly, "poly"),
      wxtypes: assertList(input.wxtypes, WXTYPES, "wxtypes"),
      hours: assertHours(input.hours),
    });
  }

  /** Weather forecast values along a GeoJSON LineString route. POST /us/v1/wx-forecast/route-query */
  async weatherByRoute(input: WxByRoute): Promise<FeaturesResponse> {
    return this.post<FeaturesResponse>(`${WX}/route-query`, {
      route: assertGeometry(input.route, "route"),
      wxtypes: assertList(input.wxtypes, WXTYPES, "wxtypes"),
      hours: assertHours(input.hours),
    });
  }
}

export function createClient(options: ClientOptions = {}): DFlightClient {
  return new DFlightClient(options);
}
