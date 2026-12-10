/**
 * Zero-dependency TypeScript SDK for the Mon-voyage-pas-cher.com Public API
 * (`apisguru-apis-mon-voyage-pas-cher.com-0.0.1-swagger`).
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
  { method: "GET", path: "/airports", operationId: "getAirport" },
  { method: "GET", path: "/cities/findcitiesfromlatlong", operationId: "getCities" },
  { method: "GET", path: "/cities/findcitiesfromtext", operationId: "getAutocomplete" },
  { method: "GET", path: "/cities/significant", operationId: "getSignificantCities" },
  { method: "GET", path: "/continents", operationId: "getContinents" },
  { method: "GET", path: "/countries", operationId: "getCountries" },
  { method: "GET", path: "/distance", operationId: "getDistance" },
  { method: "GET", path: "/elevation", operationId: "getElevation" },
  { method: "GET", path: "/pong", operationId: "getPing" },
  { method: "GET", path: "/sun_positions", operationId: "getSun" },
  { method: "GET", path: "/timezone", operationId: "getTimezone" },
  { method: "OPTIONS", path: "/airports", operationId: "optionsAirports" },
  { method: "OPTIONS", path: "/cities/findcitiesfromlatlong", operationId: "optionsCitiesFromLatLong" },
  { method: "OPTIONS", path: "/cities/findcitiesfromtext", operationId: "optionsCitiesFromText" },
  { method: "OPTIONS", path: "/cities/significant", operationId: "optionsSignificantCities" },
  { method: "OPTIONS", path: "/continents", operationId: "optionsContinents" },
  { method: "OPTIONS", path: "/countries", operationId: "optionsCountries" },
  { method: "OPTIONS", path: "/distance", operationId: "optionsDistance" },
  { method: "OPTIONS", path: "/elevation", operationId: "optionsElevation" },
  { method: "OPTIONS", path: "/sun_positions", operationId: "optionsSunPositions" },
  { method: "OPTIONS", path: "/timezone", operationId: "optionsTimezone" },
];

/** Paths of the document that expose an `OPTIONS` CORS preflight operation. */
export type CorsPath =
  | "/airports"
  | "/cities/findcitiesfromlatlong"
  | "/cities/findcitiesfromtext"
  | "/cities/significant"
  | "/continents"
  | "/countries"
  | "/distance"
  | "/elevation"
  | "/sun_positions"
  | "/timezone";

/** CORS headers returned by an `OPTIONS` preflight operation. */
export interface CorsInfo {
  readonly status: number;
  readonly allowOrigin: string | null;
  readonly allowMethods: string | null;
  readonly allowHeaders: string | null;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Language accepted by every localized endpoint. */
export type Language = "en" | "fr" | "de" | "es";

/** Common response envelope shared by every endpoint. */
export interface ApiEnvelope<T> {
  readonly status?: string;
  readonly message?: string;
  readonly count?: number;
  readonly data?: T;
}

/** An airport row returned by `GET /airports`. */
export interface Airport {
  readonly iatacode?: string;
  readonly icao?: string;
  readonly name?: string;
  readonly cityname?: string;
  readonly countrycode?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly altitude?: number;
  readonly timezone?: string;
  readonly istopdestination?: boolean;
  readonly distance?: string;
  readonly airport_website?: string;
  readonly wikipedia_page?: string;
  readonly airlineroutescount?: number;
  readonly destinationscount?: number;
}

/** A city row returned by the city endpoints. */
export interface City {
  readonly name?: string;
  readonly asciiname?: string;
  readonly alternatename?: readonly string[];
  readonly country?: string;
  readonly elevation?: number;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly population?: number;
  readonly timezone?: string;
}

/** A continent row returned by `GET /continents`. */
export interface Continent {
  readonly code?: string;
  readonly name?: string;
  readonly name_locale?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly countries_in?: readonly string[];
}

/** A country row returned by `GET /countries`. */
export interface Country {
  readonly name?: string;
  readonly name_locale?: string;
  readonly iso_alpha2?: string;
  readonly capital?: string;
  readonly currencycode?: string;
  readonly currencyname?: string;
  readonly languages?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly population?: number;
  readonly areainsqkm?: number;
  readonly airportscount?: number;
  readonly neighbors?: readonly string[];
  readonly alternatename?: readonly string[];
  readonly postalcode?: string;
  readonly postalcoderegex?: string;
  readonly tld?: string;
  readonly fr_article?: string;
  readonly fr_preposition?: string;
}

/** One elevation sample returned by `GET /elevation`. */
export interface ElevationSample {
  readonly elevation?: number;
  readonly location?: string;
  readonly unit?: string;
}

/** Sun cycle information returned by `GET /sun_positions`. */
export interface SunPosition {
  readonly dawn?: string;
  readonly dusk?: string;
  readonly goldenHour?: string;
  readonly goldenHourEnd?: string;
  readonly nadir?: string;
  readonly nauticalDawn?: string;
  readonly nauticalDusk?: string;
  readonly night?: string;
  readonly nightEnd?: string;
  readonly solarNoon?: string;
  readonly sunrise?: string;
  readonly sunriseEnd?: string;
  readonly sunset?: string;
  readonly sunsetStart?: string;
}

/** Timezone information returned by `GET /timezone`. */
export interface TimezoneInfo {
  readonly timezone_name?: string;
  readonly time_now?: string;
}

/** Parameters of `GET /airports`. */
export interface AirportParams {
  readonly language: Language;
  readonly location?: string;
  readonly radius?: number;
  readonly countrycode?: string;
  readonly topAirports?: boolean;
}

/** Ordering accepted by the city endpoints. */
export type CitySort =
  | "distance,desc"
  | "distance,asc"
  | "population,desc"
  | "population,asc"
  | "elevation,desc"
  | "elevation,asc"
  | "name,desc"
  | "name,asc"
  | "timezone,asc"
  | "timezone,desc";

/** Ordering accepted by `GET /cities/findcitiesfromtext`. */
export type AutocompleteSort =
  | "population,desc"
  | "population,asc"
  | "elevation,desc"
  | "elevation,asc"
  | "name,desc"
  | "name,asc"
  | "timezone,asc"
  | "timezone,desc"
  | "match_score,desc"
  | "match_score,asc";

/** Parameters of the city search endpoints. */
export interface CitySearchParams {
  readonly language: Language;
  readonly sort?: CitySort;
  readonly countrycode?: string;
  readonly location?: string;
  readonly radius?: number;
  readonly limit?: number;
  readonly offset?: number;
}

/** Parameters of `GET /cities/significant`. */
export interface SignificantCityParams extends CitySearchParams {
  readonly pourcent?: number;
}

/** Parameters of `GET /cities/findcitiesfromtext`. */
export interface AutocompleteParams {
  readonly q: string;
  readonly language: Language;
  readonly sort?: AutocompleteSort;
  readonly countrycode?: string;
}

/** Parameters of `GET /continents`. */
export interface ContinentsParams {
  readonly language: Language;
  readonly continentcode?: string;
}

/** Parameters of `GET /countries`. */
export interface CountriesParams {
  readonly language: Language;
  readonly countrycode?: string;
}

/** Parameters of `GET /distance`. */
export interface DistanceParams {
  readonly locationA: string;
  readonly locationB: string;
  readonly unit?: "kms" | "miles";
}

/** Parameters of `GET /elevation`. */
export interface ElevationParams {
  readonly locations: string;
  readonly unit?: "meters" | "feet";
}

/** Parameters of `GET /sun_positions`. */
export interface SunParams {
  readonly location: string;
  readonly date?: string;
}

/** Parameters of `GET /timezone`. */
export interface TimezoneParams {
  readonly location: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `x-api-key` header. */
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

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
}

const DEFAULT_BASE_URL = "https://api.mon-voyage-pas-cher.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const API_KEY_HEADER = "x-api-key";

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

/**
 * Typed client for the Mon-voyage-pas-cher.com Public API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const pong = await client.getPing();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /airports` — search airports by country, radius or IATA code. */
  getAirport(params: AirportParams, options: RequestOptions = {}): Promise<ApiEnvelope<Airport[]>> {
    return this.request(
      "GET",
      "/airports",
      {
        language: params.language,
        location: params.location,
        radius: params.radius,
        countrycode: params.countrycode,
        top_airports: params.topAirports,
      },
      options
    );
  }

  /** `GET /cities/findcitiesfromlatlong` — search cities from lat/long or country code. */
  getCities(params: CitySearchParams, options: RequestOptions = {}): Promise<ApiEnvelope<City[]>> {
    return this.request(
      "GET",
      "/cities/findcitiesfromlatlong",
      {
        language: params.language,
        sort: params.sort,
        countrycode: params.countrycode,
        location: params.location,
        radius: params.radius,
        limit: params.limit,
        offset: params.offset,
      },
      options
    );
  }

  /** `GET /cities/findcitiesfromtext` — city autocomplete from a text query. */
  getAutocomplete(
    params: AutocompleteParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<City[]>> {
    return this.request(
      "GET",
      "/cities/findcitiesfromtext",
      { q: params.q, language: params.language, sort: params.sort, countrycode: params.countrycode },
      options
    );
  }

  /** `GET /cities/significant` — significant cities from lat/long or country code. */
  getSignificantCities(
    params: SignificantCityParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<City[]>> {
    return this.request(
      "GET",
      "/cities/significant",
      {
        language: params.language,
        sort: params.sort,
        pourcent: params.pourcent,
        countrycode: params.countrycode,
        location: params.location,
        radius: params.radius,
        limit: params.limit,
        offset: params.offset,
      },
      options
    );
  }

  /** `GET /continents` — all continents or one specific continent. */
  getContinents(
    params: ContinentsParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Continent[]>> {
    return this.request(
      "GET",
      "/continents",
      { language: params.language, continentcode: params.continentcode },
      options
    );
  }

  /** `GET /countries` — all countries or one specific country. */
  getCountries(params: CountriesParams, options: RequestOptions = {}): Promise<ApiEnvelope<Country[]>> {
    return this.request(
      "GET",
      "/countries",
      { language: params.language, countrycode: params.countrycode },
      options
    );
  }

  /** `GET /distance` — distance between two lat/long points. */
  getDistance(params: DistanceParams, options: RequestOptions = {}): Promise<ApiEnvelope<number>> {
    return this.request(
      "GET",
      "/distance",
      { locationA: params.locationA, locationB: params.locationB, unit: params.unit },
      options
    );
  }

  /** `GET /elevation` — elevation for one or many lat/long points. */
  getElevation(
    params: ElevationParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<ElevationSample[]>> {
    return this.request(
      "GET",
      "/elevation",
      { locations: params.locations, unit: params.unit },
      options
    );
  }

  /** `GET /pong` — health check returning `pong`. */
  getPing(options: RequestOptions = {}): Promise<ApiEnvelope<string>> {
    return this.request("GET", "/pong", {}, options);
  }

  /** `GET /sun_positions` — sun cycle positions for a location and date. */
  getSun(params: SunParams, options: RequestOptions = {}): Promise<ApiEnvelope<SunPosition>> {
    return this.request(
      "GET",
      "/sun_positions",
      { location: params.location, date: params.date },
      options
    );
  }

  /** `GET /timezone` — timezone and current time for a location. */
  getTimezone(
    params: TimezoneParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<TimezoneInfo>> {
    return this.request("GET", "/timezone", { location: params.location }, options);
  }

  /** `OPTIONS <path>` — CORS preflight for a documented endpoint path. */
  async getCorsPreflight(path: CorsPath, options: RequestOptions = {}): Promise<CorsInfo> {
    const result = await this.send("OPTIONS", path, {}, options);
    return {
      status: result.status,
      allowOrigin: result.headers.get("access-control-allow-origin"),
      allowMethods: result.headers.get("access-control-allow-methods"),
      allowHeaders: result.headers.get("access-control-allow-headers"),
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const result = await this.send(method, path, query, options);
    return result.body as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<RawResult> {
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
        if (this.apiKey !== undefined) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
        }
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
