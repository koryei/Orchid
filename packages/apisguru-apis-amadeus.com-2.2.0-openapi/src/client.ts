/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Offers Search API (v2.2.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

/** One operation exposed by the SDK manifest. */
export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Quality of service offered in the cabin where the seat is located. */
export type TravelClass = "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";

/** Traveller type, with age restrictions: CHILD < 12y, HELD_INFANT < 2y, SENIOR >= 60y. */
export type TravelerType = "ADULT" | "CHILD" | "SENIOR" | "YOUNG" | "HELD_INFANT" | "SEATED_INFANT" | "STUDENT";

/** Source of the flight offer. */
export type FlightOfferSource = "GDS";

/** Part of the trip covered by the travel class restriction. */
export type Coverage = "MOST_SEGMENTS" | "AT_LEAST_ONE_SEGMENT" | "ALL_SEGMENTS";

/** A date, optional time and optional flexibility window. */
export interface DateTimeRange {
  /** Local date in ISO 8601 `YYYY-MM-DD`. */
  date: string;
  /** Either `IxD`, `PxD` or `MxD` around the local date. */
  dateWindow?: string;
  /** Local time in `hh:mm:ss`. */
  time?: string;
  /** `[1-12]H` window around the local time. */
  timeWindow?: string;
}

/** One origin/destination slice of the journey. */
export interface OriginDestination {
  alternativeDestinationsCodes?: string[];
  alternativeOriginsCodes?: string[];
  arrivalDateTimeRange?: DateTimeRange;
  departureDateTimeRange?: DateTimeRange;
  destinationLocationCode?: string;
  destinationRadius?: number;
  excludedConnectionPoints?: string[];
  id?: string;
  includedConnectionPoints?: string[];
  originLocationCode?: string;
  originRadius?: number;
}

/** A traveller taking part in the search. */
export interface Traveler {
  associatedAdultId?: string;
  id: string;
  travelerType: TravelerType;
}

/** Cabin restriction applied to a set of origin/destination ids. */
export interface CabinRestriction {
  cabin?: TravelClass;
  coverage?: Coverage;
  originDestinationIds?: string[];
}

/** Carrier based restrictions. */
export interface CarrierRestrictions {
  blacklistedInEUAllowed?: boolean;
  excludedCarrierCodes?: string[];
  includedCarrierCodes?: string[];
}

/** Connection based restrictions. */
export interface ConnectionRestriction {
  airportChangeAllowed?: boolean;
  maxNumberOfConnections?: number;
  technicalStopsAllowed?: boolean;
}

/** Filters narrowing the returned offers. */
export interface FlightFilters {
  busSegmentAllowed?: boolean;
  cabinRestrictions?: CabinRestriction[];
  carrierRestrictions?: CarrierRestrictions;
  connectionRestriction?: ConnectionRestriction;
  crossBorderAllowed?: boolean;
  maxFlightTime?: number;
  moreOvernightsAllowed?: boolean;
  railSegmentAllowed?: boolean;
  returnToDepartureAirport?: boolean;
}

/** Fare filter options. */
export interface ExtendedPricingOptions {
  includedCheckedBagsOnly?: boolean;
}

/** Search criteria of the posted query. */
export interface SearchCriteria {
  addOneWayOffers?: boolean;
  additionalInformation?: {
    brandedFares?: boolean;
    chargeableCheckedBags?: boolean;
  };
  allowAlternativeFareOptions?: boolean;
  excludeAllotments?: boolean;
  flightFilters?: FlightFilters;
  maxFlightOffers?: number;
  maxPrice?: number;
  oneFlightOfferPerDay?: boolean;
  pricingOptions?: ExtendedPricingOptions;
}

/** Body of `POST /shopping/flight-offers`. */
export interface FlightOffersQuery {
  currencyCode?: string;
  originDestinations: OriginDestination[];
  searchCriteria?: SearchCriteria;
  sources: FlightOfferSource[];
  travelers: Traveler[];
}

/** Query string of `GET /shopping/flight-offers`. */
export interface FlightOffersSearchParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  returnDate?: string;
  adults: number;
  children?: number;
  infants?: number;
  travelClass?: TravelClass;
  includedAirlineCodes?: string;
  excludedAirlineCodes?: string;
  nonStop?: boolean;
  currencyCode?: string;
  maxPrice?: number;
  max?: number;
}

/** Baggage allowance of a fare. */
export interface BaggageAllowance {
  quantity?: number;
  weight?: number;
  weightUnit?: string;
}

/** A fee applied to a price. */
export interface Fee {
  amount?: string;
  type?: "TICKETING" | "FORM_OF_PAYMENT" | "SUPPLIER";
}

/** A tax applied to a price. */
export interface Tax {
  amount?: string;
  code?: string;
}

/** Price information. */
export interface Price {
  base?: string;
  billingCurrency?: string;
  currency?: string;
  fees?: Fee[];
  grandTotal?: string;
  margin?: string;
  refundableTaxes?: string;
  taxes?: Tax[];
  total?: string;
}

/** Departure or arrival information of a segment. */
export interface FlightEndPoint {
  at?: string;
  iataCode?: string;
  terminal?: string;
}

/** Operating carrier information. */
export interface OperatingFlight {
  carrierCode?: string;
}

/** Aircraft equipment information. */
export interface AircraftEquipment {
  code?: string;
}

/** Details of a technical stop. */
export interface FlightStop {
  arrivalAt?: string;
  departureAt?: string;
  duration?: string;
  iataCode?: string;
}

/** A flight segment, including marketing and operating details. */
export interface FlightSegment {
  aircraft?: AircraftEquipment;
  arrival?: FlightEndPoint;
  blacklistedInEU?: boolean;
  carrierCode?: string;
  co2Emissions?: { cabin?: TravelClass; weight?: number; weightUnit?: string }[];
  departure?: FlightEndPoint;
  duration?: string;
  id?: string;
  number?: string;
  numberOfStops?: number;
  operating?: OperatingFlight;
  stops?: FlightStop[];
}

/** An itinerary composed of one or more segments. */
export interface Itinerary {
  duration?: string;
  segments: FlightSegment[];
}

/** Fare details of a segment for a traveller. */
export interface FareDetailsBySegment {
  additionalServices?: {
    chargeableCheckedBags?: BaggageAllowance;
    chargeableSeatNumber?: string;
    otherServices?: ("PRIORITY_BOARDING" | "AIRPORT_CHECKIN")[];
  };
  allotmentDetails?: { tourName?: string; tourReference?: string };
  brandedFare?: string;
  cabin?: TravelClass;
  class?: string;
  fareBasis?: string;
  includedCheckedBags?: BaggageAllowance;
  isAllotment?: boolean;
  segmentId: string;
  sliceDiceIndicator?: "LOCAL_AVAILABILITY" | "SUB_OD_AVAILABILITY_1" | "SUB_OD_AVAILABILITY_2";
}

/** Fare information of one traveller. */
export interface TravelerPricing {
  associatedAdultId?: string;
  fareDetailsBySegment: FareDetailsBySegment[];
  fareOption?: string;
  price?: Price;
  travelerId: string;
  travelerType?: TravelerType;
}

/** A priced flight offer. */
export interface FlightOffer {
  disablePricing?: boolean;
  id: string;
  instantTicketingRequired?: boolean;
  itineraries?: Itinerary[];
  lastTicketingDate?: string;
  nonHomogeneous?: boolean;
  numberOfBookableSeats?: number;
  oneWay?: boolean;
  paymentCardRequired?: boolean;
  price?: Price;
  pricingOptions?: {
    fareType?: ("PUBLISHED" | "NEGOTIATED" | "CORPORATE")[];
    includedCheckedBagsOnly?: boolean;
    noPenaltyFare?: boolean;
    noRestrictionFare?: boolean;
    refundableFare?: boolean;
  };
  source?: FlightOfferSource;
  travelerPricings?: TravelerPricing[];
  type: string;
  validatingAirlineCodes?: string[];
}

/** Reference data accompanying a search response. */
export interface Dictionaries {
  aircraft?: Record<string, string>;
  carriers?: Record<string, string>;
  currencies?: Record<string, string>;
  locations?: Record<string, { cityCode?: string; countryCode?: string }>;
}

/** Pagination metadata. */
export interface CollectionMeta {
  count?: number;
  links?: Record<string, string>;
  oneWayCombinations?: { flightOfferIds?: string[]; originDestinationId?: string }[];
}

/** An issue reported in the response. */
export interface Issue {
  code?: number;
  detail?: string;
  source?: { example?: string; parameter?: string; pointer?: string };
  status?: number;
  title?: string;
}

/** Successful flight offers response. */
export interface FlightOffersResponse {
  data: FlightOffer[];
  dictionaries?: Dictionaries;
  meta?: CollectionMeta;
  warnings?: Issue[];
}

/** Error payload returned by the API. */
export interface ErrorResponse {
  errors: Issue[];
}

/** Configuration of the SDK client. */
export interface SDKConfig {
  /** Base URL, defaults to the Amadeus test environment. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable status codes (429/502/503/504). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
}

/** Error raised for transport, protocol and API failures. */
export class AmadeusError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AmadeusError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v2";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "GET", path: "/shopping/flight-offers", operationId: "getFlightOffers" },
  { method: "POST", path: "/shopping/flight-offers", operationId: "searchFlightOffers" },
] as const;

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new AmadeusError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new AmadeusError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new AmadeusError("URL origin mismatch", 0, undefined);
  }
  return url;
}

function appendQuery(url: URL, query: Record<string, string | number | boolean | undefined>): URL {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    url.searchParams.set(key, typeof value === "boolean" ? String(value) : String(value));
  }
  return url;
}

function parseBody(text: string, status: number, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new AmadeusError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

export class FlightOffersClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(
    method: string,
    path: string,
    options: { query?: Record<string, string | number | boolean | undefined>; body?: unknown; headers?: Record<string, string> }
  ): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = appendQuery(joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path), options.query ?? {}).toString();

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      if (this.cfg.accessToken) {
        headers.set("Authorization", headerValue(`Bearer ${this.cfg.accessToken}`, "Authorization"));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/vnd.amadeus+json");
        payload = JSON.stringify(options.body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new AmadeusError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof AmadeusError && error.status !== 0 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Return a list of flight offers matching the query string criteria. */
  getFlightOffers(params: FlightOffersSearchParams): Promise<FlightOffersResponse> {
    return this.request<FlightOffersResponse>("GET", "/shopping/flight-offers", {
      query: {
        originLocationCode: params.originLocationCode,
        destinationLocationCode: params.destinationLocationCode,
        departureDate: params.departureDate,
        returnDate: params.returnDate,
        adults: params.adults,
        children: params.children,
        infants: params.infants,
        travelClass: params.travelClass,
        includedAirlineCodes: params.includedAirlineCodes,
        excludedAirlineCodes: params.excludedAirlineCodes,
        nonStop: params.nonStop,
        currencyCode: params.currencyCode,
        maxPrice: params.maxPrice,
        max: params.max,
      },
    });
  }

  /** Return a list of flight offers matching the posted search criteria. */
  searchFlightOffers(body: FlightOffersQuery, httpMethodOverride = "GET"): Promise<FlightOffersResponse> {
    return this.request<FlightOffersResponse>("POST", "/shopping/flight-offers", {
      body,
      headers: { "X-HTTP-Method-Override": httpMethodOverride },
    });
  }
}

export function createClient(config: SDKConfig = {}): FlightOffersClient {
  return new FlightOffersClient(config);
}
