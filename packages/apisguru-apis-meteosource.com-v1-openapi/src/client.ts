/**
 * Zero-dependency TypeScript SDK for the Meteosource Premium Weather API v1
 * (`apisguru-apis-meteosource.com-v1-openapi`).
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
  { method: "GET", path: "/air_quality", operationId: "air_quality_air_quality_get" },
  { method: "GET", path: "/find_places", operationId: "find_places_find_places_get" },
  { method: "GET", path: "/find_places_prefix", operationId: "find_places_prefix_find_places_prefix_get" },
  { method: "GET", path: "/map", operationId: "map_map_get" },
  { method: "GET", path: "/nearest_place", operationId: "nearest_place_nearest_place_get" },
  { method: "GET", path: "/point", operationId: "point_point_get" },
  { method: "GET", path: "/time_machine", operationId: "time_machine_time_machine_get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supported language codes for summaries and place names. */
export type Language = "cs" | "en" | "de" | "es" | "fr" | "pl" | "pt";

/** Supported unit systems. */
export type Units = "auto" | "metric" | "us" | "uk" | "ca";

/** One place returned by the location endpoints. */
export interface FindPlace {
  readonly adm_area1?: string;
  readonly adm_area2?: string;
  readonly country?: string;
  readonly lat?: string;
  readonly lon?: string;
  readonly name?: string;
  readonly place_id?: string;
  readonly timezone?: string;
  readonly type?: string;
}

/** A point location given either by `place_id` or by `lat`/`lon` coordinates. */
export interface LocationParams {
  place_id?: string;
  lat?: string;
  lon?: string;
}

/** Parameters accepted by {@link MeteosourceClient.findPlaces} and `findPlacesPrefix`. */
export interface FindPlacesParams {
  /** Place name or ZIP code (required by the API). */
  text: string;
  language?: Language;
}

/** Parameters accepted by {@link MeteosourceClient.nearestPlace}. */
export interface NearestPlaceParams {
  lat: string;
  lon: string;
  language?: Language;
}

/** Parameters accepted by {@link MeteosourceClient.airQuality}. */
export interface AirQualityParams extends LocationParams {
  timezone?: string;
}

/** Sections that can be requested from the `/point` endpoint. */
export type PointSection = "current" | "daily" | "daily-parts" | "hourly" | "minutely" | "alerts" | "all";

/** Parameters accepted by {@link MeteosourceClient.point}. */
export interface PointParams extends LocationParams {
  sections?: string;
  timezone?: string;
  language?: Language;
  units?: Units;
}

/** Parameters accepted by {@link MeteosourceClient.timeMachine}. */
export interface TimeMachineParams extends LocationParams {
  /** Day in the past in `YYYY-MM-DD` format (required by the API). */
  date: string;
  timezone?: string;
  units?: Units;
}

/** Variables available for PNG weather maps. */
export type MapVariable =
  | "temperature"
  | "feels_like_temperature"
  | "clouds"
  | "precipitation"
  | "wind_speed"
  | "wind_gust"
  | "pressure"
  | "humidity"
  | "wave_height"
  | "wave_period"
  | "sea_temperature"
  | "air_quality"
  | "ozone_surface"
  | "ozone_total"
  | "no2"
  | "pm2.5";

/** Parameters accepted by {@link MeteosourceClient.map}. */
export interface MapParams {
  variable: MapVariable;
  datetime: string;
  tile_x?: number;
  tile_y?: number;
  tile_zoom?: number;
  min_lat?: string;
  min_lon?: string;
  max_lat?: string;
  max_lon?: string;
}

/** Generic JSON object returned by the point endpoints. */
export type JsonObject = Record<string, unknown>;

/** The result of the air quality endpoint. */
export interface AirQualityResult extends JsonObject {
  readonly lat?: string;
  readonly lon?: string;
  readonly elevation?: number;
  readonly timezone?: string;
  readonly data?: readonly JsonObject[];
}

/** The result of the `/point` endpoint. */
export interface PointResult extends JsonObject {
  readonly lat?: string;
  readonly lon?: string;
  readonly elevation?: number;
  readonly units?: string;
  readonly timezone?: string;
}

/** The result of the `/time_machine` endpoint. */
export interface TimeMachineResult extends JsonObject {
  readonly lat?: string;
  readonly lon?: string;
  readonly elevation?: number;
  readonly units?: string;
  readonly data?: readonly JsonObject[];
}

/** Validation error envelope returned by the API on 422 responses. */
export interface ValidationErrorBody {
  readonly detail?: readonly { loc?: readonly (string | number)[]; msg?: string; type?: string }[];
}

/** Constructor options for {@link MeteosourceClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://www.meteosource.com/api/v1/premium`. */
  baseUrl?: string;
  /** Extra headers merged into every request (e.g. `X-API-Key`). */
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

const DEFAULT_BASE_URL = "https://www.meteosource.com/api/v1/premium";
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

function parseJsonText(text: string, ok: boolean): unknown {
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

/** Keep only scalar, non-empty query values (drops undefined, null and ""). */
function compact(query: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      if (value !== "") {
        out[key] = value;
      }
    }
  }
  return out;
}

/**
 * Typed client for the Meteosource Premium Weather API.
 *
 * @example
 * const client = new MeteosourceClient({ headers: { "X-API-Key": apiKey } });
 * const forecast = await client.point({ place_id: "london", sections: "current,hourly" });
 */
export class MeteosourceClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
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
    for (const [key, value] of Object.entries(compact(query ?? {}))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /air_quality` — air quality forecast for a single location. */
  async airQuality(params: AirQualityParams = {}, options: RequestOptions = {}): Promise<AirQualityResult> {
    return this.request<AirQualityResult>("GET", "/air_quality", params, options);
  }

  /** `GET /find_places` — search for places. Complete words required. */
  async findPlaces(params: FindPlacesParams, options: RequestOptions = {}): Promise<FindPlace[]> {
    return this.request<FindPlace[]>("GET", "/find_places", params, options);
  }

  /** `GET /find_places_prefix` — prefix search for places (autocomplete). */
  async findPlacesPrefix(params: FindPlacesParams, options: RequestOptions = {}): Promise<FindPlace[]> {
    return this.request<FindPlace[]>("GET", "/find_places_prefix", params, options);
  }

  /** `GET /map` — PNG weather map for the given area and variable. */
  async map(params: MapParams, options: RequestOptions = {}): Promise<Uint8Array> {
    return this.requestBinary("GET", "/map", params, options);
  }

  /** `GET /nearest_place` — nearest named location for GPS coordinates. */
  async nearestPlace(params: NearestPlaceParams, options: RequestOptions = {}): Promise<FindPlace> {
    return this.request<FindPlace>("GET", "/nearest_place", params, options);
  }

  /** `GET /point` — current weather and forecast for a single location. */
  async point(params: PointParams = {}, options: RequestOptions = {}): Promise<PointResult> {
    return this.request<PointResult>("GET", "/point", params, options);
  }

  /** `GET /time_machine` — historical weather for a location and day. */
  async timeMachine(params: TimeMachineParams, options: RequestOptions = {}): Promise<TimeMachineResult> {
    return this.request<TimeMachineResult>("GET", "/time_machine", params, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: object,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, options);
    const text = await response.text();
    return parseJsonText(text, response.ok) as T;
  }

  private async requestBinary(
    method: string,
    path: string,
    query: object,
    options: RequestOptions
  ): Promise<Uint8Array> {
    const response = await this.send(method, path, query, options);
    return new Uint8Array(await response.arrayBuffer());
  }

  private async send(method: string, path: string, query: object, options: RequestOptions): Promise<Response> {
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseJsonText(text, false);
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

/** Convenience factory mirroring `new MeteosourceClient(options)`. */
export function createClient(options: ClientOptions = {}): MeteosourceClient {
  return new MeteosourceClient(options);
}
