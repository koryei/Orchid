/**
 * Zero-dependency TypeScript SDK for the Amadeus Seatmap Display API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface IssueSource {
  example?: string;
  parameter?: string;
  pointer?: string;
}

export interface Issue {
  code?: number;
  detail?: string;
  source?: IssueSource;
  status?: number;
  title?: string;
}

export interface ErrorPayload {
  errors: Issue[];
}

export interface CollectionLinks {
  first?: string;
  last?: string;
  next?: string;
  previous?: string;
  self?: string;
  up?: string;
}

export interface CollectionMeta {
  count?: number;
  links?: CollectionLinks;
}

export interface Coordinates {
  x?: number;
  y?: number;
}

export interface FlightEndPoint {
  at?: string;
  iataCode?: string;
  terminal?: string;
}

export interface AircraftEquipment {
  code?: string;
}

export interface OperatingFlight {
  carrierCode?: string;
  number?: string;
  suffix?: string;
}

export interface ElementaryPrice {
  amount?: string;
  currencyCode?: string;
}

export interface Tax {
  amount?: string;
  code?: string;
}

export interface Fee {
  amount?: string;
  type?: string;
}

export interface Price {
  base?: string;
  currency?: string;
  fees?: Fee[];
  taxes?: Tax[];
  total?: string;
}

export interface SeatmapTravelerPricing {
  price?: Price;
  seatAvailabilityStatus?: string;
  travelerId?: string;
}

export interface Seat {
  cabin?: string;
  characteristicsCodes?: string[];
  coordinates?: Coordinates;
  number?: string;
  travelerPricing?: SeatmapTravelerPricing[];
}

export interface Facility {
  code?: string;
  column?: string;
  coordinates?: Coordinates;
  position?: string;
  row?: string;
}

export interface DeckConfiguration {
  endSeatRow?: number;
  endWingsRow?: number;
  endWingsX?: number;
  exitRowsX?: number[];
  length?: number;
  startSeatRow?: number;
  startWingsRow?: number;
  startWingsX?: number;
  width?: number;
}

export interface Deck {
  deckConfiguration?: DeckConfiguration;
  deckType?: string;
  facilities?: Facility[];
  seats?: Seat[];
}

export interface QualifiedFreeText {
  lang?: string;
  text?: string;
}

export interface AmenityMedia {
  description?: QualifiedFreeText;
  href?: string;
  mediaType?: string;
  title?: string;
}

export interface Amenity {
  isChargeable?: boolean;
}

export interface AmenitySeat extends Amenity {
  amenityType?: string;
  legSpace?: number;
  medias?: AmenityMedia[];
  spaceUnit?: string;
  tilt?: string;
}

export interface AmenityBeverage extends Amenity {
  beverageType?: string;
}

export interface AmenityEntertainment extends Amenity {
  entertainmentType?: string;
}

export interface AmenityFood extends Amenity {
  foodType?: string;
}

export interface AmenityPower extends Amenity {
  powerType?: string;
  usbType?: string;
}

export interface AmenityWifi extends Amenity {
  wifiCoverage?: string;
}

export interface AircraftCabinAmenities {
  beverage?: AmenityBeverage;
  entertainment?: AmenityEntertainment[];
  food?: AmenityFood;
  power?: AmenityPower;
  seat?: AmenitySeat;
  wifi?: AmenityWifi;
}

export interface AvailableSeatsCounter {
  travelerId?: string;
  value?: number;
}

export interface Link {
  count?: number;
  href: string;
  methods?: string[];
}

export interface SeatMap {
  aircraft?: AircraftEquipment;
  aircraftCabinAmenities?: AircraftCabinAmenities;
  arrival?: FlightEndPoint;
  availableSeatsCounters?: AvailableSeatsCounter[];
  carrierCode?: string;
  class?: string;
  decks?: Deck[];
  departure?: FlightEndPoint;
  flightOfferId?: string;
  id?: string;
  number?: string;
  operating?: OperatingFlight;
  segmentId?: string;
  self?: Link;
  type?: string;
}

export interface LocationValue {
  cityCode?: string;
  countryCode?: string;
}

export interface SeatMapDictionaries {
  facilities?: Record<string, string>;
  locations?: Record<string, LocationValue>;
  seatCharacteristics?: Record<string, string>;
}

export interface SeatMapResponse {
  data: SeatMap[];
  dictionaries?: SeatMapDictionaries;
  meta?: CollectionMeta;
  warnings?: Issue[];
}

export interface FlightOffer {
  type?: string;
  id?: string;
  source?: string;
  instantTicketingRequired?: boolean;
  nonHomogeneous?: boolean;
  oneWay?: boolean;
  lastTicketingDate?: string;
  numberOfBookableSeats?: number;
  itineraries?: unknown[];
  price?: Record<string, unknown>;
  pricingOptions?: Record<string, unknown>;
  travelerPricings?: unknown[];
  validatingAirlineCodes?: string[];
  disablePricing?: boolean;
  paymentCardRequired?: boolean;
  fareRules?: Record<string, unknown>;
}

export interface Traveler {
  id?: string;
  dateOfBirth?: string;
  gender?: string;
  name?: Record<string, unknown>;
  documents?: unknown[];
  contact?: Record<string, unknown>;
}

export interface FlightOfferRequest {
  data: FlightOffer[];
  included?: { travelers?: Record<string, Traveler> };
}

export interface GetSeatMapsParams {
  flightOrderId?: string;
  flightOrderIdDeprecated?: string;
}

export interface PostSeatMapsParams {
  body: FlightOfferRequest;
  httpMethodOverride?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  accessToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/shopping/seatmaps", operationId: "getSeatmapFromOrder" },
  { method: "POST", path: "/shopping/seatmaps", operationId: "getSeatmapFromFlightOffer" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  method: string;
  path: string;
  query?: Record<string, string | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
}

export class SeatmapDisplayClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { Accept: "application/vnd.amadeus+json", ...(options.headers ?? {}) };
    if (options.accessToken) {
      this.headers.Authorization = `Bearer ${options.accessToken}`;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(opts: RequestOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, opts.path, opts.query ?? {});
    const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries({ ...this.headers, ...(opts.headers ?? {}) })) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/vnd.amadeus+json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: opts.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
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
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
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
    throw lastError;
  }

  /** Returns all the seat maps of a given order (GET /shopping/seatmaps). */
  async getSeatMapsFromOrder(params: GetSeatMapsParams = {}): Promise<SeatMapResponse> {
    return this.request<SeatMapResponse>({
      method: "GET",
      path: "/shopping/seatmaps",
      query: {
        flightOrderId: params.flightOrderId,
        "flight-orderId": params.flightOrderIdDeprecated,
      },
    });
  }

  /** Returns all the seat maps of a given flight offer (POST /shopping/seatmaps). */
  async getSeatMapsFromFlightOffer(params: PostSeatMapsParams): Promise<SeatMapResponse> {
    if (!Array.isArray(params.body.data) || params.body.data.length === 0) {
      throw new Error("body.data must contain at least one flight offer");
    }
    if (params.body.data.length > 6) {
      throw new Error("body.data accepts at most 6 flight offers");
    }
    return this.request<SeatMapResponse>({
      method: "POST",
      path: "/shopping/seatmaps",
      headers: { "X-HTTP-Method-Override": params.httpMethodOverride ?? "GET" },
      body: params.body,
    });
  }
}

export function createClient(options: ClientOptions = {}): SeatmapDisplayClient {
  return new SeatmapDisplayClient(options);
}
