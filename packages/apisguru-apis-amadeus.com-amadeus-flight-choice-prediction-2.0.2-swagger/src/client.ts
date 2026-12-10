/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Choice Prediction API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type FlightOfferSource = "GDS" | "PYTON";

export type TravelClass = "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";

export type TravelerType =
  | "ADULT"
  | "CHILD"
  | "SENIOR"
  | "YOUNG"
  | "HELD_INFANT"
  | "SEATED_INFANT"
  | "STUDENT";

export type TravelerPricingFareOption =
  | "STANDARD"
  | "INCLUSIVE_TOUR"
  | "SPANISH_MELILLA_RESIDENT"
  | "SPANISH_CEUTA_RESIDENT"
  | "SPANISH_CANARY_RESIDENT"
  | "SPANISH_BALEARIC_RESIDENT"
  | "AIR_FRANCE_METROPOLITAN_DISCOUNT_PASS"
  | "AIR_FRANCE_DOM_DISCOUNT_PASS"
  | "AIR_FRANCE_COMBINED_DISCOUNT_PASS"
  | "AIR_FRANCE_FAMILY"
  | "ADULT_WITH_COMPANION"
  | "COMPANION";

export type FeeType = "TICKETING" | "FORM_OF_PAYMENT" | "SUPPLIER";

export type FareType = "PUBLISHED" | "NEGOTIATED" | "CORPORATE";

export type SliceDiceIndicator = "LOCAL_AVAILABILITY" | "SUB_OD_AVAILABILITY_1" | "SUB_OD_AVAILABILITY_2";

export type ServiceName = "PRIORITY_BOARDING" | "AIRPORT_CHECKIN";

export type TermAndConditionCategory =
  | "REFUND"
  | "EXCHANGE"
  | "REVALIDATION"
  | "REISSUE"
  | "REBOOK"
  | "CANCELLATION";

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

export interface OneWayCombination {
  flightOfferIds?: string[];
  originDestinationId?: string;
}

export interface CollectionMeta {
  count?: number;
  links?: CollectionLinks;
  oneWayCombinations?: OneWayCombination[];
}

export interface AircraftEquipment {
  code?: string;
  configurationVersion?: string;
}

export interface FlightEndPoint {
  iataCode?: string;
  terminal?: string;
  at?: string;
}

export interface OperatingFlight {
  carrierCode?: string;
  number?: string;
  suffix?: string;
}

export interface FlightStop {
  duration?: string;
  iataCode?: string;
  arrivalAt?: string;
  departureAt?: string;
}

export interface Co2Emission {
  cabin?: TravelClass;
  weight?: number;
  weightUnit?: string;
}

export interface Segment {
  id?: string;
  numberOfStops?: number;
  blacklistedInEU?: boolean;
  co2Emissions?: Co2Emission[];
  carrierCode?: string;
  number?: string;
  suffix?: string;
  duration?: string;
  cabin?: string;
  class?: string;
  aircraft?: AircraftEquipment;
  arrival?: FlightEndPoint;
  departure?: FlightEndPoint;
  operating?: OperatingFlight;
  stops?: FlightStop[];
}

export interface Itinerary {
  duration?: string;
  segments: Segment[];
}

export interface Fee {
  amount?: string;
  type?: FeeType;
}

export interface Tax {
  amount?: string;
  code?: string;
}

export interface Price {
  base?: string;
  currency?: string;
  fees?: Fee[];
  taxes?: Tax[];
  total?: string;
}

export interface AdditionalService {
  amount?: string;
  type?: string;
}

export interface ExtendedPrice extends Price {
  additionalServices?: AdditionalService[];
  billingCurrency?: string;
  grandTotal?: string;
  margin?: string;
}

export interface PricingOptions {
  corporateCodes?: string[];
  fareType?: FareType[];
  includedCheckedBagsOnly?: boolean;
  noPenaltyFare?: boolean;
  noRestrictionFare?: boolean;
  refundableFare?: boolean;
}

export interface BaggageAllowance {
  quantity?: number;
  weight?: number;
  weightUnit?: string;
}

export interface AdditionalServicesRequest {
  chargeableCheckedBags?: BaggageAllowance;
  chargeableSeatNumber?: string;
  otherServices?: ServiceName[];
}

export interface AllotmentDetails {
  tourName?: string;
  tourReference?: string;
}

export interface FareDetailsBySegment {
  segmentId: string;
  cabin?: TravelClass;
  class?: string;
  fareBasis?: string;
  brandedFare?: string;
  includedCheckedBags?: BaggageAllowance;
  isAllotment?: boolean;
  sliceDiceIndicator?: SliceDiceIndicator;
  additionalServices?: AdditionalServicesRequest;
  allotmentDetails?: AllotmentDetails;
}

export interface TravelerPricing {
  travelerId: string;
  fareOption: TravelerPricingFareOption;
  travelerType: TravelerType;
  fareDetailsBySegment: FareDetailsBySegment[];
  associatedAdultId?: string;
  price?: Price;
}

export interface TermAndConditionDescription {
  descriptionType?: string;
  text?: string;
}

export interface TermAndCondition {
  category?: TermAndConditionCategory;
  circumstances?: string;
  descriptions?: TermAndConditionDescription[];
  maxPenaltyAmount?: string;
  notApplicable?: boolean;
}

export interface FareRules {
  currency?: string;
  rules?: TermAndCondition[];
}

export interface FlightOffer {
  type: string;
  id: string;
  source: FlightOfferSource;
  choiceProbability?: string;
  itineraries?: Itinerary[];
  price?: ExtendedPrice;
  pricingOptions?: PricingOptions;
  travelerPricings?: TravelerPricing[];
  validatingAirlineCodes?: string[];
  numberOfBookableSeats?: number;
  oneWay?: boolean;
  lastTicketingDate?: string;
  nonHomogeneous?: boolean;
  instantTicketingRequired?: boolean;
  disablePricing?: boolean;
  paymentCardRequired?: boolean;
  fareRules?: FareRules;
}

export interface LocationValue {
  cityCode?: string;
  countryCode?: string;
}

export interface Dictionaries {
  aircraft?: Record<string, string>;
  carriers?: Record<string, string>;
  currencies?: Record<string, string>;
  locations?: Record<string, LocationValue>;
}

export interface FlightOffersSearchReply {
  data: FlightOffer[];
  dictionaries?: Dictionaries;
  meta?: CollectionMeta;
  warnings?: Issue[];
}

export type PredictionReply = FlightOffersSearchReply;

export interface PredictFlightChoiceParams<TBody extends object = FlightOffersSearchReply> {
  /** Flight offers search payload to score, sent as the JSON request body. */
  body: TBody;
  /** Value of the required X-HTTP-Method-Override header (defaults to GET). */
  methodOverride?: string;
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
  { method: "POST", path: "/shopping/flight-offers/prediction", operationId: "getFlightChoicePredict" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v2";

const METHOD_OVERRIDE_PATTERN = /^[A-Za-z]+$/;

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FlightChoicePredictionClient {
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

  private async request<T>(
    method: string,
    path: string,
    init: { headers?: Record<string, string>; body?: unknown }
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries({ ...this.headers, ...(init.headers ?? {}) })) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (payload !== undefined && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

  /**
   * Predicts the choice of flight offers (POST /shopping/flight-offers/prediction).
   * The X-HTTP-Method-Override header is required by the API and defaults to GET.
   */
  async predictFlightChoice<TBody extends object = FlightOffersSearchReply>(
    params: PredictFlightChoiceParams<TBody>
  ): Promise<PredictionReply> {
    if (!params || typeof params.body !== "object" || params.body === null) {
      throw new Error("body is required");
    }
    const methodOverride = params.methodOverride ?? "GET";
    if (!METHOD_OVERRIDE_PATTERN.test(methodOverride)) {
      throw new Error("methodOverride must contain letters only");
    }
    return this.request<PredictionReply>("POST", "/shopping/flight-offers/prediction", {
      headers: { "X-HTTP-Method-Override": methodOverride.toUpperCase() },
      body: params.body,
    });
  }
}

export function createClient(options: ClientOptions = {}): FlightChoicePredictionClient {
  return new FlightChoicePredictionClient(options);
}
