/**
 * Zero-dependency TypeScript SDK for the Lufthansa Public API
 * (`apisguru-apis-lufthansa.com-public-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (15 GET operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/cargo/getRoute/{origin}-{destination}/{fromDate}/{productCode}",
    operationId: "CargoGetRouteFromDateProductCodeByOriginAndDestinationGet",
  },
  {
    method: "GET",
    path: "/cargo/shipmentTracking/{aWBPrefix}-{aWBNumber}",
    operationId: "CargoShipmentTrackingByAWBPrefixAndAWBNumberGet",
  },
  { method: "GET", path: "/offers/lounges/{location}", operationId: "OffersLoungesByLocationGet" },
  {
    method: "GET",
    path: "/offers/seatmaps/{flightNumber}/{origin}/{destination}/{date}/{cabinClass}",
    operationId: "OffersSeatmapsDestinationDateCabinClassByFlightNumberAndOriginGet",
  },
  {
    method: "GET",
    path: "/operations/flightstatus/arrivals/{airportCode}/{fromDateTime}",
    operationId: "OperationsFlightstatusArrivalsByAirportCodeAndFromDateTimeGet",
  },
  {
    method: "GET",
    path: "/operations/flightstatus/departures/{airportCode}/{fromDateTime}",
    operationId: "OperationsFlightstatusDeparturesByAirportCodeAndFromDateTimeGet",
  },
  {
    method: "GET",
    path: "/operations/flightstatus/route/{origin}/{destination}/{date}",
    operationId: "OperationsFlightstatusRouteDateByOriginAndDestinationGet",
  },
  {
    method: "GET",
    path: "/operations/flightstatus/{flightNumber}/{date}",
    operationId: "OperationsFlightstatusByFlightNumberAndDateGet",
  },
  {
    method: "GET",
    path: "/operations/schedules/{origin}/{destination}/{fromDateTime}",
    operationId: "OperationsSchedulesFromDateTimeByOriginAndDestinationGet",
  },
  {
    method: "GET",
    path: "/references/aircraft/{aircraftCode}",
    operationId: "ReferencesAircraftByAircraftCodeGet",
  },
  {
    method: "GET",
    path: "/references/airlines/{airlineCode}",
    operationId: "ReferencesAirlinesByAirlineCodeGet",
  },
  {
    method: "GET",
    path: "/references/airports/nearest/{latitude},{longitude}",
    operationId: "ReferencesAirportsNearestByLatitudeAndLongitudeGet",
  },
  {
    method: "GET",
    path: "/references/airports/{airportCode}",
    operationId: "ReferencesAirportsByAirportCodeGet",
  },
  { method: "GET", path: "/references/cities/{cityCode}", operationId: "ReferencesCitiesByCityCodeGet" },
  {
    method: "GET",
    path: "/references/countries/{countryCode}",
    operationId: "ReferencesCountriesByCountryCodeGet",
  },
];

/** Cargo product codes accepted by the cargo route endpoint (OpenAPI `enum`). */
export const CARGO_PRODUCT_CODES = [
  "FAN",
  "FCO",
  "FCP",
  "FDG",
  "FTF",
  "FUN",
  "FWN",
  "YCO",
  "YCP",
  "YDG",
  "YNB",
  "YNZ",
  "YTF",
  "YUN",
  "ZXB",
  "ZXF",
  "ZXR",
] as const;

/** Union of every valid cargo product code. */
export type CargoProductCode = (typeof CARGO_PRODUCT_CODES)[number];

/** JSON value returned by the API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** One language-tagged name entry (`components.schemas.Name`). */
export interface Name {
  readonly "$"?: string;
  readonly "@LanguageCode"?: string;
}

/** Link to a resource itself or a related resource (`components.schemas.Link`). */
export interface Link {
  readonly "@Href"?: string;
  readonly "@Rel"?: string;
}

/** Coordinates of a location (`components.schemas.Coordinate`). */
export interface Coordinate {
  readonly Latitude?: number;
  readonly Longitude?: number;
}

/** One airport (`components.schemas.Airport`). */
export interface Airport {
  readonly AirportCode?: string;
  readonly CityCode?: string;
  readonly CountryCode?: string;
  readonly LocationType?: string;
  readonly Names?: { readonly Name?: readonly Name[] };
  readonly Position?: { readonly Coordinate?: Coordinate };
  readonly TimeZoneId?: string;
  readonly UtcOffset?: number;
}

/** Root element of an airport response (`components.schemas.AirportResource`). */
export interface AirportResource {
  readonly Airports?: { readonly Airport?: Airport };
  readonly Meta?: {
    readonly "@Version"?: string;
    readonly Link?: readonly Link[];
    readonly TotalCount?: number;
  };
}

/** Envelope returned by `GET /references/airports/{airportCode}`. */
export interface AirportResponse {
  readonly AirportResource?: AirportResource;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Caller abort signal, forwarded to the underlying fetch. */
  signal?: AbortSignal;
  /** Overrides the `Accept` header (`application/json` by default). */
  accept?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.lufthansa.com/v1`. */
  baseUrl?: string;
  /** Pre-issued OAuth2 bearer token (skips the client-credentials flow). */
  accessToken?: string;
  /** OAuth2 client id used for the client-credentials flow. */
  clientId?: string;
  /** OAuth2 client secret used for the client-credentials flow. */
  clientSecret?: string;
  /** Default `Accept` header, `application/json` when omitted. */
  accept?: string;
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

const DEFAULT_BASE_URL = "https://api.lufthansa.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /(?:\.\.|%2f|%5c)/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const PERCENT_ESCAPE = /%([0-9a-f]{2})/gi;
const SUB_DELIMS: ReadonlySet<string> = new Set([":", "@", "!", "$", "'", "(", ")", "*", "+", "="]);

function encodeSegment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Control character in path parameter");
  }
  const encoded = encodeURIComponent(raw).replace(PERCENT_ESCAPE, (escape: string, hex: string) => {
    const char = String.fromCharCode(Number.parseInt(hex, 16));
    return SUB_DELIMS.has(char) ? char : escape;
  });
  if (UNSAFE_PATH.test(encoded)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encoded;
}

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function readString(source: unknown, key: string): string | undefined {
  if (typeof source !== "object" || source === null) {
    return undefined;
  }
  const value = (source as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}

function readNumber(source: unknown, key: string): number | undefined {
  if (typeof source !== "object" || source === null) {
    return undefined;
  }
  const value = (source as Record<string, unknown>)[key];
  return typeof value === "number" ? value : undefined;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
    return text;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Lufthansa Public API.
 *
 * @example
 * const client = new OrchidClient({ clientId, clientSecret });
 * const airports = await client.airports({ airportCode: "FRA", lang: "de" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly clientId: string | undefined;
  private readonly clientSecret: string | undefined;
  private readonly accept: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: { token: string; expiresAt: number } | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
    this.accept = options.accept ?? "application/json";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** OAuth2 bearer token, from the constructor or the client-credentials flow. */
  accessTokenValue(options: CallOptions = {}): Promise<string> {
    if (this.accessToken) {
      return Promise.resolve(this.accessToken);
    }
    const now = Date.now();
    if (this.cachedToken && this.cachedToken.expiresAt > now) {
      return Promise.resolve(this.cachedToken.token);
    }
    if (!this.pendingToken) {
      this.pendingToken = this.fetchToken(options).finally(() => {
        this.pendingToken = null;
      });
    }
    return this.pendingToken;
  }

  /** `GET /cargo/getRoute/{origin}-{destination}/{fromDate}/{productCode}` */
  cargoGetRoute(
    params: {
      origin: string;
      destination: string;
      fromDate: string;
      productCode: CargoProductCode;
    },
    options: CallOptions = {}
  ): Promise<Json> {
    const path = `/cargo/getRoute/${encodeSegment(params.origin)}-${encodeSegment(
      params.destination
    )}/${encodeSegment(params.fromDate)}/${encodeSegment(params.productCode)}`;
    return this.request<Json>("GET", path, {}, options);
  }

  /** `GET /cargo/shipmentTracking/{aWBPrefix}-{aWBNumber}` */
  cargoShipmentTracking(
    params: { aWBPrefix: string; aWBNumber: string },
    options: CallOptions = {}
  ): Promise<Json> {
    const path = `/cargo/shipmentTracking/${encodeSegment(params.aWBPrefix)}-${encodeSegment(
      params.aWBNumber
    )}`;
    return this.request<Json>("GET", path, {}, options);
  }

  /** `GET /offers/lounges/{location}` */
  lounges(
    params: { location: string; cabinClass?: string; tierCode?: string; lang?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "GET",
      `/offers/lounges/${encodeSegment(params.location)}`,
      { cabinClass: params.cabinClass, tierCode: params.tierCode, lang: params.lang },
      options
    );
  }

  /** `GET /offers/seatmaps/{flightNumber}/{origin}/{destination}/{date}/{cabinClass}` */
  seatmaps(
    params: {
      flightNumber: string;
      origin: string;
      destination: string;
      date: string;
      cabinClass: string;
    },
    options: CallOptions = {}
  ): Promise<Json> {
    const path = `/offers/seatmaps/${encodeSegment(params.flightNumber)}/${encodeSegment(
      params.origin
    )}/${encodeSegment(params.destination)}/${encodeSegment(params.date)}/${encodeSegment(
      params.cabinClass
    )}`;
    return this.request<Json>("GET", path, {}, options);
  }

  /** `GET /operations/flightstatus/arrivals/{airportCode}/{fromDateTime}` */
  flightStatusArrivals(
    params: { airportCode: string; fromDateTime: string; limit?: string; offset?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "GET",
      `/operations/flightstatus/arrivals/${encodeSegment(params.airportCode)}/${encodeSegment(
        params.fromDateTime
      )}`,
      { limit: params.limit, offset: params.offset },
      options
    );
  }

  /** `GET /operations/flightstatus/departures/{airportCode}/{fromDateTime}` */
  flightStatusDepartures(
    params: { airportCode: string; fromDateTime: string; limit?: string; offset?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "GET",
      `/operations/flightstatus/departures/${encodeSegment(params.airportCode)}/${encodeSegment(
        params.fromDateTime
      )}`,
      { limit: params.limit, offset: params.offset },
      options
    );
  }

  /** `GET /operations/flightstatus/route/{origin}/{destination}/{date}` */
  flightStatusRoute(
    params: { origin: string; destination: string; date: string; limit?: string; offset?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    const path = `/operations/flightstatus/route/${encodeSegment(params.origin)}/${encodeSegment(
      params.destination
    )}/${encodeSegment(params.date)}`;
    return this.request<Json>("GET", path, { limit: params.limit, offset: params.offset }, options);
  }

  /** `GET /operations/flightstatus/{flightNumber}/{date}` */
  flightStatus(
    params: { flightNumber: string; date: string; limit?: string; offset?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    const path = `/operations/flightstatus/${encodeSegment(params.flightNumber)}/${encodeSegment(
      params.date
    )}`;
    return this.request<Json>("GET", path, { limit: params.limit, offset: params.offset }, options);
  }

  /** `GET /operations/schedules/{origin}/{destination}/{fromDateTime}` */
  schedules(
    params: {
      origin: string;
      destination: string;
      fromDateTime: string;
      directFlights?: boolean;
      limit?: string;
      offset?: string;
    },
    options: CallOptions = {}
  ): Promise<Json> {
    const path = `/operations/schedules/${encodeSegment(params.origin)}/${encodeSegment(
      params.destination
    )}/${encodeSegment(params.fromDateTime)}`;
    return this.request<Json>(
      "GET",
      path,
      { directFlights: params.directFlights, limit: params.limit, offset: params.offset },
      options
    );
  }

  /** `GET /references/aircraft/{aircraftCode}` */
  aircraft(
    params: { aircraftCode: string; limit?: string; offset?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "GET",
      `/references/aircraft/${encodeSegment(params.aircraftCode)}`,
      { limit: params.limit, offset: params.offset },
      options
    );
  }

  /** `GET /references/airlines/{airlineCode}` */
  airlines(
    params: { airlineCode: string; limit?: string; offset?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "GET",
      `/references/airlines/${encodeSegment(params.airlineCode)}`,
      { limit: params.limit, offset: params.offset },
      options
    );
  }

  /** `GET /references/airports/nearest/{latitude},{longitude}` */
  airportsNearest(
    params: { latitude: number; longitude: number; lang?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    const path = `/references/airports/nearest/${encodeSegment(
      params.latitude
    )},${encodeSegment(params.longitude)}`;
    return this.request<Json>("GET", path, { lang: params.lang }, options);
  }

  /** `GET /references/airports/{airportCode}` */
  airports(
    params: {
      airportCode: string;
      lang?: string;
      limit?: string;
      offset?: string;
      LHoperated?: boolean;
    },
    options: CallOptions = {}
  ): Promise<AirportResponse> {
    return this.request<AirportResponse>(
      "GET",
      `/references/airports/${encodeSegment(params.airportCode)}`,
      {
        lang: params.lang,
        limit: params.limit,
        offset: params.offset,
        LHoperated: params.LHoperated,
      },
      options
    );
  }

  /** `GET /references/cities/{cityCode}` */
  cities(
    params: { cityCode: string; lang?: string; limit?: string; offset?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "GET",
      `/references/cities/${encodeSegment(params.cityCode)}`,
      { lang: params.lang, limit: params.limit, offset: params.offset },
      options
    );
  }

  /** `GET /references/countries/{countryCode}` */
  countries(
    params: { countryCode: string; lang?: string; limit?: string; offset?: string },
    options: CallOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "GET",
      `/references/countries/${encodeSegment(params.countryCode)}`,
      { lang: params.lang, limit: params.limit, offset: params.offset },
      options
    );
  }

  private async fetchToken(options: CallOptions): Promise<string> {
    if (!this.clientId || !this.clientSecret) {
      throw new Error("Authentication required: pass accessToken or clientId/clientSecret");
    }
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: this.clientId,
      client_secret: this.clientSecret,
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const response = await this.fetchFn(this.buildUrl("/oauth/token"), {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: body.toString(),
        signal: controller.signal,
      });
      const text = await response.text();
      const payload = parseBody(text, response.ok);
      if (!response.ok) {
        throw new ApiError(
          `OAuth token request failed with HTTP ${response.status}`,
          response.status,
          payload
        );
      }
      const token = readString(payload, "access_token");
      if (!token) {
        throw new ApiError("OAuth token response missing access_token", response.status, payload);
      }
      const expiresIn = readNumber(payload, "expires_in") ?? 3600;
      this.cachedToken = {
        token,
        expiresAt: Date.now() + Math.max(expiresIn - 60, 0) * 1000,
      };
      return token;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.accessTokenValue(options);
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", sanitizeHeaderValue(options.accept ?? this.accept));
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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
