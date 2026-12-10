/**
 * Zero-dependency TypeScript SDK for the WMATA Bus Route and Stop Methods API
 * (`apisguru-apis-wmata.com-bus-route-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The `/json/*` operations return parsed JSON; the XML operations return the
 * raw `application/xml` document body as text.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/BusPositions", operationId: "5476362a281d830c946a3d6e" },
  { method: "GET", path: "/RouteDetails", operationId: "5476362a281d830c946a3d6f" },
  { method: "GET", path: "/RouteSchedule", operationId: "5476362a281d830c946a3d71" },
  { method: "GET", path: "/Routes", operationId: "5476362a281d830c946a3d70" },
  { method: "GET", path: "/StopSchedule", operationId: "5476362a281d830c946a3d72" },
  { method: "GET", path: "/Stops", operationId: "5476362a281d830c946a3d73" },
  { method: "GET", path: "/json/jBusPositions", operationId: "5476362a281d830c946a3d68" },
  { method: "GET", path: "/json/jRouteDetails", operationId: "5476362a281d830c946a3d69" },
  { method: "GET", path: "/json/jRouteSchedule", operationId: "5476362a281d830c946a3d6a" },
  { method: "GET", path: "/json/jRoutes", operationId: "5476362a281d830c946a3d6b" },
  { method: "GET", path: "/json/jStopSchedule", operationId: "5476362a281d830c946a3d6c" },
  { method: "GET", path: "/json/jStops", operationId: "5476362a281d830c946a3d6d" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Structurally typed JSON payload returned by the `/json/*` operations. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Center point search window shared by `/BusPositions`, `/Stops` and their JSON twins. */
export interface GeoParams {
  /** Center point latitude, required together with Lon and Radius. */
  Lat?: string | number;
  /** Center point longitude, required together with Lat and Radius. */
  Lon?: string | number;
  /** Radius of the search area, required together with Lat and Lon. */
  Radius?: string | number;
}

/** Parameters accepted by `/BusPositions` and `/json/jBusPositions`. */
export interface BusPositionsParams extends GeoParams {
  /** Bus route, e.g.: 70, 10A. Defaults to `70` on the server. */
  RouteID?: string;
}

/** Parameters accepted by `/Stops` and `/json/jStops`. */
export type StopsParams = GeoParams;

/** Parameters accepted by `/RouteDetails` and `/json/jRouteDetails`. */
export interface RouteDetailsParams {
  /** Bus route variant, e.g.: 70, 10A, 10Av1. */
  RouteID: string;
  /** Date in `YYYY-MM-DD` format; defaults to today. */
  Date?: string;
}

/** Parameters accepted by `/RouteSchedule` and `/json/jRouteSchedule`. */
export interface RouteScheduleParams {
  /** Bus route variant, e.g.: 70, 10A, 10Av1. */
  RouteID: string;
  /** Date in `YYYY-MM-DD` format; defaults to today. */
  Date?: string;
  /** Include route variations (B30v1, B30v2, ...) when true. */
  IncludingVariations?: boolean;
}

/** Parameters accepted by `/StopSchedule` and `/json/jStopSchedule`. */
export interface StopScheduleParams {
  /** 7-digit regional stop ID. */
  StopID: string;
  /** Date in `YYYY-MM-DD` format; defaults to today. */
  Date?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.wmata.com/Bus.svc`. */
  baseUrl?: string;
  /** API subscription key sent as the `api_key` header. */
  apiKey?: string;
  /** Send the key as the `api_key` query parameter instead of a header. */
  apiKeyInQuery?: boolean;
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

const DEFAULT_BASE_URL = "https://api.wmata.com/Bus.svc";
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

function parseJson(text: string): JsonValue {
  const parsed: unknown = JSON.parse(text);
  return parsed as JsonValue;
}

function geoQuery(params: GeoParams): Record<string, QueryValue> {
  return { Lat: params.Lat, Lon: params.Lon, Radius: params.Radius };
}

function busPositionsQuery(params: BusPositionsParams): Record<string, QueryValue> {
  return { RouteID: params.RouteID, ...geoQuery(params) };
}

function routeDetailsQuery(params: RouteDetailsParams): Record<string, QueryValue> {
  return { RouteID: params.RouteID, Date: params.Date };
}

function routeScheduleQuery(params: RouteScheduleParams): Record<string, QueryValue> {
  return {
    RouteID: params.RouteID,
    Date: params.Date,
    IncludingVariations: params.IncludingVariations,
  };
}

function stopScheduleQuery(params: StopScheduleParams): Record<string, QueryValue> {
  return { StopID: params.StopID, Date: params.Date };
}

/**
 * Typed client for the WMATA Bus Route and Stop Methods API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.WMATA_KEY });
 * const xml = await client.getBusPositions({ RouteID: "70" });
 * const json = await client.getJsonRoutes();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyInQuery: boolean;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyInQuery = options.apiKeyInQuery ?? false;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /BusPositions` — bus positions for a route, with optional search radius. */
  async getBusPositions(params: BusPositionsParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request("/BusPositions", busPositionsQuery(params), options);
  }

  /** `GET /RouteDetails` — ordered path points and served stops for a route variant. */
  async getRouteDetails(params: RouteDetailsParams, options: RequestOptions = {}): Promise<string> {
    return this.request("/RouteDetails", routeDetailsQuery(params), options);
  }

  /** `GET /RouteSchedule` — schedules for a route variant on a given date. */
  async getRouteSchedule(params: RouteScheduleParams, options: RequestOptions = {}): Promise<string> {
    return this.request("/RouteSchedule", routeScheduleQuery(params), options);
  }

  /** `GET /Routes` — every bus route variant (pattern). */
  async getRoutes(options: RequestOptions = {}): Promise<string> {
    return this.request("/Routes", {}, options);
  }

  /** `GET /StopSchedule` — buses scheduled at a stop for a given date. */
  async getStopSchedule(params: StopScheduleParams, options: RequestOptions = {}): Promise<string> {
    return this.request("/StopSchedule", stopScheduleQuery(params), options);
  }

  /** `GET /Stops` — nearby bus stops for a center point and radius. */
  async getStops(params: StopsParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request("/Stops", geoQuery(params), options);
  }

  /** `GET /json/jBusPositions` — JSON twin of `/BusPositions`. */
  async getJsonBusPositions(
    params: BusPositionsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return parseJson(await this.request("/json/jBusPositions", busPositionsQuery(params), options));
  }

  /** `GET /json/jRouteDetails` — JSON twin of `/RouteDetails`. */
  async getJsonRouteDetails(
    params: RouteDetailsParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return parseJson(await this.request("/json/jRouteDetails", routeDetailsQuery(params), options));
  }

  /** `GET /json/jRouteSchedule` — JSON twin of `/RouteSchedule`. */
  async getJsonRouteSchedule(
    params: RouteScheduleParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return parseJson(await this.request("/json/jRouteSchedule", routeScheduleQuery(params), options));
  }

  /** `GET /json/jRoutes` — JSON twin of `/Routes`. */
  async getJsonRoutes(options: RequestOptions = {}): Promise<JsonValue> {
    return parseJson(await this.request("/json/jRoutes", {}, options));
  }

  /** `GET /json/jStopSchedule` — JSON twin of `/StopSchedule`. */
  async getJsonStopSchedule(
    params: StopScheduleParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return parseJson(await this.request("/json/jStopSchedule", stopScheduleQuery(params), options));
  }

  /** `GET /json/jStops` — JSON twin of `/Stops`. */
  async getJsonStops(params: StopsParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return parseJson(await this.request("/json/jStops", geoQuery(params), options));
  }

  private async request(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<string> {
    const params: Record<string, QueryValue> = { ...query };
    if (this.apiKeyInQuery && this.apiKey !== undefined) {
      params.api_key = this.apiKey;
    }
    const url = this.buildUrl(path, params);
    const accept = path.startsWith("/json/") ? "application/json" : "application/xml";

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
        headers.set("Accept", accept);
        if (!this.apiKeyInQuery && this.apiKey !== undefined) {
          headers.set("api_key", sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, text);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

    throw new Error(`Request failed: GET ${path}`);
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
