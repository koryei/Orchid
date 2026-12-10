/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Availabilities Search API
 * (`apisguru-apis-amadeus.com-amadeus-flight-availabilities-search-1.0.2-swagger`).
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
  {
    method: "POST",
    path: "/shopping/availability/flight-availabilities",
    operationId: "searchFlightAvailabilities",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object shape used by the Amadeus payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Local date / time pair used by availability queries. */
export interface DateTimeType {
  readonly date: string;
  readonly time?: string;
}

/** Traveller types supported by the search. */
export type TravelerType =
  | "ADULT"
  | "CHILD"
  | "SENIOR"
  | "YOUNG"
  | "HELD_INFANT"
  | "SEATED_INFANT"
  | "STUDENT";

/** Cabin classes supported by the search. */
export type TravelClass = "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";

/** Source of a flight offer. */
export type FlightOfferSource = "GDS";

/** One traveller of the journey. */
export interface TravelerInfo {
  readonly id: string;
  readonly travelerType: TravelerType;
  readonly associatedAdultId?: string;
}

/** Cabin restriction applied to the search. */
export interface CabinRestriction {
  readonly cabin?: TravelClass;
  readonly originDestinationIds?: readonly string[];
}

/** Carrier restriction applied to the search. */
export interface CarrierRestrictions {
  readonly blacklistedInEUAllowed?: boolean;
  readonly excludedCarrierCodes?: readonly string[];
  readonly includedCarrierCodes?: readonly string[];
}

/** Connection restriction applied to the search. */
export interface ConnectionRestriction {
  readonly airportChangeAllowed?: boolean;
  readonly maxNumberOfConnections?: number;
  readonly technicalStopsAllowed?: boolean;
}

/** Flight filters applied to the search. */
export interface FlightFiltersLight {
  readonly cabinRestrictions?: readonly CabinRestriction[];
  readonly carrierRestrictions?: CarrierRestrictions;
  readonly connectionRestriction?: ConnectionRestriction;
}

/** Search criteria of the availability query. */
export interface ExtendedSearchCriteria {
  readonly excludeAllotments?: boolean;
  readonly flightFilters?: FlightFiltersLight;
  readonly class?: string;
  readonly includeClosedContent?: boolean;
}

/** Origin / destination of the availability query. */
export interface ExtendedOriginDestinationLight {
  readonly id?: string;
  readonly originLocationCode?: string;
  readonly destinationLocationCode?: string;
  readonly includedConnectionPoints?: readonly string[];
  readonly excludedConnectionPoints?: readonly string[];
  readonly departureDateTime?: DateTimeType;
  readonly arrivalDateTime?: DateTimeType;
}

/** Request body of the flight availabilities search. */
export interface GetFlightAvailabilitiesQuery {
  readonly originDestinations: readonly ExtendedOriginDestinationLight[];
  readonly travelers: readonly TravelerInfo[];
  readonly sources: readonly FlightOfferSource[];
  readonly searchCriteria?: ExtendedSearchCriteria;
}

/** A non-fatal warning / error issue. */
export interface Issue {
  readonly code?: number;
  readonly detail?: string;
  readonly status?: number;
  readonly title?: string;
  readonly source?: { readonly example?: string; readonly parameter?: string; readonly pointer?: string };
}

/** Location dictionary entry (`BOS` -> city/country). */
export interface LocationValue {
  readonly cityCode?: string;
  readonly countryCode?: string;
}

/** Aircraft dictionary entry. */
export interface AircraftEquipment {
  readonly code?: string;
}

/** Tour allotment details of a booking class. */
export interface AllotmentDetails {
  readonly tourName?: string;
  readonly tourReference?: string;
}

/** Tour allotment of a booking class. */
export interface TourAllotment extends AllotmentDetails {
  readonly mode?: "FREE" | "FORCED";
  readonly remainingSeats?: number;
}

/** Booking class availability of a segment. */
export interface AvailabilityClass {
  readonly class?: string;
  readonly closedStatus?: "WAITLIST_OPEN" | "WAITLIST_CLOSED" | "ON_REQUEST";
  readonly numberOfBookableSeats?: number;
  readonly tourAllotment?: TourAllotment;
}

/** Co2 emission information of a segment. */
export interface Co2Emission {
  readonly cabin?: TravelClass;
  readonly weight?: number;
  readonly weightUnit?: string;
}

/** Departure or arrival information of a segment. */
export interface FlightEndPoint {
  readonly iataCode?: string;
  readonly terminal?: string;
  readonly at?: string;
}

/** Stop information of a flight segment. */
export interface FlightStop {
  readonly duration?: string;
  readonly iataCode?: string;
  readonly arrivalAt?: string;
  readonly departureAt?: string;
}

/** Operating flight information. */
export interface OperatingFlight {
  readonly carrierCode?: string;
}

/** A flight segment of an availability. */
export interface ExtendedSegment {
  readonly id?: string;
  readonly numberOfStops?: number;
  readonly blacklistedInEU?: boolean;
  readonly co2Emissions?: readonly Co2Emission[];
  readonly availabilityClasses?: readonly AvailabilityClass[];
  readonly closedStatus?: "CANCELLED" | "DEPARTED" | "NOT_AVAILABLE";
  readonly aircraft?: AircraftEquipment;
  readonly arrival?: FlightEndPoint;
  readonly departure?: FlightEndPoint;
  readonly carrierCode?: string;
  readonly duration?: string;
  readonly number?: string;
  readonly operating?: OperatingFlight;
  readonly stops?: readonly FlightStop[];
}

/** A flight availability result. */
export interface FlightAvailability {
  readonly type: string;
  readonly id: string;
  readonly source: FlightOfferSource;
  readonly segments: readonly ExtendedSegment[];
  readonly duration?: string;
  readonly instantTicketingRequired?: boolean;
  readonly originDestinationId?: string;
  readonly paymentCardRequired?: boolean;
}

/** Dictionaries returned alongside the availabilities. */
export interface Dictionaries {
  readonly aircraft?: Record<string, string>;
  readonly carriers?: Record<string, string>;
  readonly currencies?: Record<string, string>;
  readonly locations?: Record<string, LocationValue>;
}

/** Meta information about the availability collection. */
export interface CollectionMeta {
  readonly count?: number;
}

/** Successful response of the availability search. */
export interface AvailabilityResponse {
  readonly data: readonly FlightAvailability[];
  readonly dictionaries?: Dictionaries;
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Parameters accepted by {@link OrchidClient.searchFlightAvailabilities}. */
export interface SearchFlightAvailabilitiesParams {
  /** The HTTP method to apply through `X-HTTP-Method-Override` (default `GET`). */
  httpMethodOverride?: string;
  /** Optional bearer token sent as `Authorization`. */
  accessToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/vnd.amadeus+json";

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
 * Typed client for the Amadeus Flight Availabilities Search API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: `Bearer ${token}` } });
 * const result = await client.searchFlightAvailabilities({ originDestinations, travelers, sources });
 */
export class OrchidClient {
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

  /**
   * `POST /shopping/availability/flight-availabilities` — return the list of
   * flight availabilities matching the posted searching criteria.
   */
  async searchFlightAvailabilities(
    body: GetFlightAvailabilitiesQuery,
    params: SearchFlightAvailabilitiesParams = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityResponse> {
    const headers: Record<string, string> = {
      "X-HTTP-Method-Override": params.httpMethodOverride ?? "GET",
      "Content-Type": JSON_CONTENT_TYPE,
      Accept: JSON_CONTENT_TYPE,
    };
    if (params.accessToken !== undefined) {
      headers.Authorization = `Bearer ${params.accessToken}`;
    }
    return this.request<AvailabilityResponse>(
      "POST",
      "/shopping/availability/flight-availabilities",
      headers,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    extraHeaders: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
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
