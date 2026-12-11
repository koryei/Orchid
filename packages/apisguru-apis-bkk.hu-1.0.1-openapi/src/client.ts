/**
 * Zero-dependency TypeScript SDK for the BKK FUTAR realCity Query Server API
 * (`apisguru-apis-bkk.hu-1.0.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one compact row in the table below; the client methods
 * and the `SDK_ENDPOINTS` manifest are both derived from it.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/{dialect}/api/where/";

type Row = readonly [method: string, suffix: string, operationId: string];

/** Every operation of the OpenAPI document: method, path suffix, operationId. */
const ROWS: readonly Row[] = [
  ["GET", "alert-search", "searchAlerts"],
  ["GET", "arrivals-and-departures-for-location", "getArrivalsAndDeparturesForLocation"],
  ["GET", "arrivals-and-departures-for-stop", "getArrivalsAndDeparturesForStop"],
  ["GET", "bicycle-rental", "getBicycleRentalStations"],
  ["GET", "booking-redirect", "bookingRedirect"],
  ["GET", "metadata", "getMetadata"],
  ["GET", "multi-route-details", "getMultiRouteDetails"],
  ["POST", "onboard-depart-search", "searchForOnboardDepartVehicles"],
  ["GET", "plan-access", "planAccess"],
  ["GET", "plan-trip", "planTrip"],
  ["GET", "references", "getReferences"],
  ["GET", "route-details", "getRouteDetails"],
  ["GET", "route-details-for-stop", "getRouteDetailsForStop"],
  ["GET", "schedule-for-stop", "getScheduleForStop"],
  ["GET", "search", "search"],
  ["GET", "statistics", "getStatistics"],
  ["GET", "stops-for-location", "getStopsForLocation"],
  ["GET", "ticketing-locations", "getTicketingData"],
  ["GET", "trip-details", "getTripDetails"],
  ["GET", "vehicle-for-trip", "getVehicleForTrip"],
  ["GET", "vehicles-for-location", "getVehiclesForLocation"],
  ["GET", "vehicles-for-route", "getVehiclesForRoute"],
  ["GET", "vehicles-for-stop", "getVehiclesForStop"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, suffix, operationId]) => ({
  method,
  path: BASE + suffix,
  operationId,
}));

/** Reference dialect segment used in every path. */
export type Dialect = "otp" | "mobile";

/** Supported API versions. */
export type ApiVersion = "2" | "3" | "4";

/** Reference selector accepted by `includeReferences`. */
export type ReferencesSchema =
  | "true"
  | "false"
  | "compact"
  | "agencies"
  | "routes"
  | "trips"
  | "stops"
  | "alerts"
  | "stations";

/** Traverse modes accepted by the planner endpoints. */
export type TraverseMode =
  | "WALK"
  | "BICYCLE"
  | "CAR"
  | "TRAM"
  | "SUBWAY"
  | "RAIL"
  | "BUS"
  | "FERRY"
  | "CABLE_CAR"
  | "GONDOLA"
  | "FUNICULAR"
  | "TRANSIT"
  | "AIRPLANE"
  | "TROLLEYBUS"
  | "MONORAIL"
  | "SUBURBAN_RAILWAY"
  | "COACH";

/** Walking speed profile accepted by the planner endpoints. */
export type WalkProfile = "SLOW" | "MID" | "FAST";

/** Route optimization goal accepted by the planner endpoints. */
export type OptimizeType = "BEST" | "WALK" | "TRANSFERS";

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Standard response envelope of the realCity Query Server API. */
export interface ApiEnvelope<T = JsonValue> {
  readonly code?: number;
  readonly currentTime?: number;
  readonly data?: T;
  readonly status?: string;
  readonly text?: string;
  readonly version?: number;
}

/** Result of an endpoint that answers with a redirect. */
export interface RedirectResult {
  readonly status: number;
  readonly location: string | null;
}

/** A single onboard position sent to the onboard depart search endpoint. */
export interface OnboardDepartPosition {
  lat: number;
  lon: number;
  timestamp: number;
  accuracy?: number | null;
  speed?: number | null;
}

/** Parameters shared by every operation. */
export interface CommonParams {
  dialect: Dialect;
  appVersion?: string;
  version?: ApiVersion;
  includeReferences?: readonly ReferencesSchema[];
  apiKey?: string;
}

/** Bounding-box / radius filters shared by the location endpoints. */
export interface LocationParams {
  lat?: number;
  lon?: number;
  latSpan?: number;
  lonSpan?: number;
  radius?: number;
  query?: string;
  minResult?: number;
}

/** Conditional request filters shared by the realtime endpoints. */
export interface ConditionalParams {
  ifModifiedSince?: number;
  ifModifiedSinceHeader?: string;
}

/** Parameters of `GET /{dialect}/api/where/alert-search`. */
export interface SearchAlertsParams extends CommonParams {
  query?: string;
  start?: number;
  end?: number;
  minResult?: number;
}

/** Parameters of `GET /{dialect}/api/where/arrivals-and-departures-for-location`. */
export interface ArrivalsForLocationParams extends CommonParams, LocationParams {
  groupLimit?: number;
  clientLon?: number;
  clientLat?: number;
  minutesBefore?: number;
  minutesAfter?: number;
  stopId?: readonly string[];
  includeRouteId?: readonly string[];
  time?: number;
  onlyDepartures?: boolean;
  limit?: number;
}

/** Parameters of `GET /{dialect}/api/where/arrivals-and-departures-for-stop`. */
export interface ArrivalsForStopParams extends CommonParams, LocationParams {
  minutesBefore?: number;
  minutesAfter?: number;
  stopId?: readonly string[];
  includeRouteId?: readonly string[];
  time?: number;
  onlyDepartures?: boolean;
  limit?: number;
}

/** Parameters of `GET /{dialect}/api/where/bicycle-rental`. */
export type BicycleRentalParams = CommonParams;

/** Parameters of `GET /{dialect}/api/where/booking-redirect`. */
export interface BookingRedirectParams {
  dialect: Dialect;
  routeId?: string;
  directionId?: string;
  tripId?: string;
  serviceDate?: string;
  boardStopId?: string;
  alightStopId?: string;
  version?: ApiVersion;
  appVersion?: string;
  apiKey?: string;
}

/** Parameters of `GET /{dialect}/api/where/metadata`. */
export interface MetadataParams extends CommonParams {
  time?: number;
}

/** Parameters of `GET /{dialect}/api/where/multi-route-details`. */
export interface MultiRouteDetailsParams extends CommonParams {
  routeId: readonly string[];
  date?: string;
  related?: boolean;
}

/** Parameters of `POST /{dialect}/api/where/onboard-depart-search`. */
export interface OnboardDepartSearchParams extends CommonParams {
  positions?: readonly OnboardDepartPosition[];
}

/** Parameters shared by `plan-trip` and `plan-access`. */
export interface PlanParams extends CommonParams {
  date?: string;
  time?: string;
  fromPlace: string;
  toPlace: string;
  mode: readonly TraverseMode[];
  shouldBuyTickets?: boolean;
  showIntermediateStops?: boolean;
  arriveBy?: boolean;
  wheelchair?: boolean;
  triangleSafetyFactor?: number;
  triangleSlopeFactor?: number;
  triangleTimeFactor?: number;
  optimize?: OptimizeType;
  walkProfile?: WalkProfile;
  numItineraries?: number;
}

/** Parameters of `GET /{dialect}/api/where/plan-access`. */
export type PlanAccessParams = PlanParams;

/** Parameters of `GET /{dialect}/api/where/plan-trip`. */
export type PlanTripParams = PlanParams;

/** Parameters of `GET /{dialect}/api/where/references`. */
export interface ReferencesParams extends CommonParams {
  agencyId?: readonly string[];
  alertId?: readonly string[];
  routeId?: readonly string[];
  stopId?: readonly string[];
}

/** Parameters of `GET /{dialect}/api/where/route-details`. */
export interface RouteDetailsParams extends CommonParams {
  routeId: string;
  date?: string;
  related?: boolean;
}

/** Parameters of `GET /{dialect}/api/where/route-details-for-stop`. */
export interface RouteDetailsForStopParams extends CommonParams {
  stopId?: string;
}

/** Parameters of `GET /{dialect}/api/where/schedule-for-stop`. */
export interface ScheduleForStopParams extends CommonParams {
  stopId?: readonly string[];
  date?: string;
  onlyDepartures?: boolean;
}

/** Parameters of `GET /{dialect}/api/where/search`. */
export interface SearchParams extends CommonParams {
  query?: string;
  lat?: number;
  lon?: number;
  minResult?: number;
}

/** Parameters of `GET /{dialect}/api/where/statistics`. */
export type StatisticsParams = CommonParams;

/** Parameters of `GET /{dialect}/api/where/stops-for-location`. */
export type StopsForLocationParams = CommonParams & LocationParams;

/** Parameters of `GET /{dialect}/api/where/ticketing-locations`. */
export interface TicketingParams extends CommonParams, ConditionalParams {
  full?: boolean;
}

/** Parameters of `GET /{dialect}/api/where/trip-details`. */
export interface TripDetailsParams extends CommonParams, ConditionalParams {
  vehicleId?: string;
  tripId?: string;
  date?: string;
}

/** Parameters of `GET /{dialect}/api/where/vehicle-for-trip`. */
export interface VehicleForTripParams extends CommonParams, ConditionalParams {
  tripId: readonly string[];
  date?: readonly string[];
}

/** Parameters of `GET /{dialect}/api/where/vehicles-for-location`. */
export type VehiclesForLocationParams = CommonParams & LocationParams & ConditionalParams;

/** Parameters of `GET /{dialect}/api/where/vehicles-for-route`. */
export interface VehiclesForRouteParams extends CommonParams, ConditionalParams {
  routeId: readonly string[];
  related?: boolean;
}

/** Parameters of `GET /{dialect}/api/where/vehicles-for-stop`. */
export interface VehiclesForStopParams extends CommonParams, ConditionalParams {
  stopId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound on a response body in bytes (default 8 MiB). */
  maxResponseBytes?: number;
  /**
   * Single-flight API key refresher used after a 401. Concurrent requests share
   * one in-flight refresh so a token rotation can never race.
   */
  refreshApiKey?: () => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Typed surface of the client, one method per OpenAPI operation. */
export interface ClientMethods {
  searchAlerts(params: SearchAlertsParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getArrivalsAndDeparturesForLocation(
    params: ArrivalsForLocationParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  getArrivalsAndDeparturesForStop(
    params: ArrivalsForStopParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  getBicycleRentalStations(
    params: BicycleRentalParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  bookingRedirect(params: BookingRedirectParams, options?: RequestOptions): Promise<RedirectResult>;
  getMetadata(params: MetadataParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getMultiRouteDetails(
    params: MultiRouteDetailsParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  searchForOnboardDepartVehicles(
    params: OnboardDepartSearchParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  planAccess(params: PlanAccessParams, options?: RequestOptions): Promise<ApiEnvelope>;
  planTrip(params: PlanTripParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getReferences(params: ReferencesParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getRouteDetails(params: RouteDetailsParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getRouteDetailsForStop(
    params: RouteDetailsForStopParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  getScheduleForStop(params: ScheduleForStopParams, options?: RequestOptions): Promise<ApiEnvelope>;
  search(params: SearchParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getStatistics(params: StatisticsParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getStopsForLocation(
    params: StopsForLocationParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  getTicketingData(params: TicketingParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getTripDetails(params: TripDetailsParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getVehicleForTrip(params: VehicleForTripParams, options?: RequestOptions): Promise<ApiEnvelope>;
  getVehiclesForLocation(
    params: VehiclesForLocationParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  getVehiclesForRoute(
    params: VehiclesForRouteParams,
    options?: RequestOptions
  ): Promise<ApiEnvelope>;
  getVehiclesForStop(params: VehiclesForStopParams, options?: RequestOptions): Promise<ApiEnvelope>;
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

interface SendOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  ifModifiedSince?: string;
}

const DEFAULT_BASE_URL = "https://futar.bkk.hu/api/query/v1/ws";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SAFE_PATH_SEGMENT = /^[A-Za-z0-9._~:-]+$/;
const MAX_PATH_DECODE_PASSES = 3;
/** Query keys sent on every operation, in wire order. */
const COMMON_KEYS = ["appVersion", "version", "includeReferences", "key"] as const;
/** Keys read from the params of the conditional endpoints. */
const CONDITIONAL_KEYS = ["ifModifiedSince", "ifModifiedSinceHeader"] as const;
const PLAN_KEYS: readonly string[] = [
  "date",
  "time",
  "fromPlace",
  "toPlace",
  "mode",
  "shouldBuyTickets",
  "showIntermediateStops",
  "arriveBy",
  "wheelchair",
  "triangleSafetyFactor",
  "triangleSlopeFactor",
  "triangleTimeFactor",
  "optimize",
  "walkProfile",
  "numItineraries",
];
const LOCATION_KEYS: readonly string[] = [
  "lat",
  "lon",
  "latSpan",
  "lonSpan",
  "radius",
  "query",
  "minResult",
];
const ARRIVALS_KEYS: readonly string[] = [
  ...LOCATION_KEYS,
  "minutesBefore",
  "minutesAfter",
  "stopId",
  "includeRouteId",
  "time",
  "onlyDepartures",
  "limit",
];

/** Query keys of each operation, appended after the common ones. */
const EXTRA_KEYS: Readonly<Record<string, readonly string[]>> = {
  searchAlerts: ["query", "start", "end", "minResult"],
  getArrivalsAndDeparturesForLocation: [
    ...LOCATION_KEYS,
    "groupLimit",
    "clientLon",
    "clientLat",
    "minutesBefore",
    "minutesAfter",
    "stopId",
    "includeRouteId",
    "time",
    "onlyDepartures",
    "limit",
  ],
  getArrivalsAndDeparturesForStop: ARRIVALS_KEYS,
  bookingRedirect: [
    "routeId",
    "directionId",
    "tripId",
    "serviceDate",
    "boardStopId",
    "alightStopId",
    "version",
    "appVersion",
    "key",
  ],
  getMetadata: ["time"],
  getMultiRouteDetails: ["routeId", "date", "related"],
  planAccess: PLAN_KEYS,
  planTrip: PLAN_KEYS,
  getReferences: ["agencyId", "alertId", "routeId", "stopId"],
  getRouteDetails: ["routeId", "date", "related"],
  getRouteDetailsForStop: ["stopId"],
  getScheduleForStop: ["stopId", "date", "onlyDepartures"],
  search: ["query", "lat", "lon", "minResult"],
  getStopsForLocation: LOCATION_KEYS,
  getTicketingData: ["ifModifiedSince", "full"],
  getTripDetails: ["vehicleId", "tripId", "date", "ifModifiedSince"],
  getVehicleForTrip: ["tripId", "date", "ifModifiedSince"],
  getVehiclesForLocation: [...LOCATION_KEYS, "ifModifiedSince"],
  getVehiclesForRoute: ["routeId", "related", "ifModifiedSince"],
  getVehiclesForStop: ["stopId", "ifModifiedSince"],
};

function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key.toLowerCase());
}

/** Fully percent-decode a value so encoded traversal cannot slip through. */
function fullyDecode(value: string): string {
  let current = value;
  for (let pass = 0; pass < MAX_PATH_DECODE_PASSES; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw new Error("Malformed percent-encoding in path parameter");
    }
    if (next === current) {
      return next;
    }
    current = next;
  }
  return current;
}

function sanitizePathParam(key: string, value: string): string {
  const decoded = fullyDecode(value);
  if (
    decoded.length === 0 ||
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("%") ||
    /[\u0000-\u001f\u007f]/.test(decoded) ||
    !SAFE_PATH_SEGMENT.test(decoded)
  ) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(decoded);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name) || isForbiddenKey(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Deep-copy a JSON payload dropping prototype-polluting keys. */
function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      out[key] = sanitizePayload(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Escape every known secret so it can never leak through a message. */
function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret && secret.length > 0) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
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

function setQuery(url: URL, query?: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (isForbiddenKey(key)) {
      throw new Error(`Refusing prototype-polluting query key: ${key}`);
    }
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
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Assemble the query of one operation from its table of keys. */
function buildQuery(
  apiKey: string | undefined,
  params: Record<string, unknown>,
  extra: readonly string[]
): Record<string, QueryValue> {
  const source: Record<string, unknown> = { ...params };
  if (!("key" in params)) {
    source.key = apiKey;
  }
  const query: Record<string, QueryValue> = {};
  for (const key of [...COMMON_KEYS, ...extra]) {
    const value = source[key];
    if (value !== undefined) {
      query[key] = value as QueryValue;
    }
  }
  return query;
}

/**
 * Typed client for the BKK FUTAR realCity Query Server API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.BKK_KEY });
 * const stats = await client.getStatistics({ dialect: "otp" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly refreshApiKey: (() => Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.refreshApiKey = options.refreshApiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, unknown>;
    for (const [method, suffix, operationId] of ROWS) {
      self[operationId] = (params: Record<string, unknown>, options?: RequestOptions) =>
        this.call(operationId, method, BASE + suffix, params, options);
    }
  }

  /** Run one operation of the table against the API. */
  private call(
    operationId: string,
    method: string,
    template: string,
    params: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const extra = EXTRA_KEYS[operationId] ?? [];
    const dialect = params.dialect;
    const send: SendOptions = {
      pathParams: dialect === undefined ? undefined : { dialect: String(dialect) },
      query: buildQuery(this.apiKey, params, extra),
      signal: options.signal,
    };
    if (params.positions !== undefined) {
      send.body = params.positions;
    } else if (method === "POST") {
      send.body = [];
    }
    for (const key of CONDITIONAL_KEYS) {
      const value = params[key];
      if (value === undefined) {
        continue;
      }
      if (key === "ifModifiedSinceHeader") {
        send.ifModifiedSince = String(value);
      } else if (!extra.includes(key)) {
        send.query = { ...send.query, ifModifiedSince: value as QueryValue };
      }
    }
    return this.send(method, template, send);
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    template: string,
    pathParams?: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials embedded in base URL are rejected");
    }
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.hostname !== base.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    setQuery(url, query);
    return url;
  }

  /** Rotate the API key once, sharing the in-flight promise with every caller. */
  private refreshKey(): Promise<string> {
    if (!this.refreshApiKey) {
      return Promise.reject(new Error("No API key refresher configured"));
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = this.refreshApiKey()
        .then((key) => {
          this.apiKey = key;
          return key;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  private async readBody(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError("Response body exceeds size limit", response.status, undefined);
    }
    const text = await response.text();
    if (text.length > this.maxResponseBytes) {
      throw new ApiError("Response body exceeds size limit", response.status, undefined);
    }
    return text;
  }

  private async send<T>(method: string, template: string, opts: SendOptions): Promise<T> {
    const url = this.buildUrl(template, opts.pathParams, opts.query);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (opts.ifModifiedSince) {
          headers.set("If-Modified-Since", sanitizeHeaderValue(opts.ifModifiedSince));
        }
        headers.set("Accept", "application/json");
        let bodyText: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(sanitizePayload(opts.body));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
          redirect: "manual",
        });
        const text = await this.readBody(response);

        if (response.ok) {
          return parseBody(text, true) as T;
        }
        if (response.status === 304) {
          return { status: 304, location: null } as T;
        }
        if (response.status >= 300 && response.status < 400) {
          return {
            status: response.status,
            location: response.headers.get("Location"),
          } as T;
        }
        const parsed = parseBody(text, false);
        if (response.status === 401 && this.refreshApiKey && !refreshed) {
          refreshed = true;
          const key = await this.refreshKey();
          url.searchParams.set("key", key);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${template}`, [this.apiKey]),
          response.status,
          parsed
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
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redact(message, [this.apiKey]));
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redact(lastError.message, [this.apiKey]));
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

/** The client exposes every operation of the table as a typed method. */
export interface OrchidClient extends ClientMethods {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
