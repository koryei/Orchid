/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Offers Price API
 * (`apisguru-apis-amadeus.com-amadeus-flight-offers-price-1.2.2-swagger`).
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
  { method: "POST", path: "/shopping/flight-offers/pricing", operationId: "quoteAirOffers" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Cabin class of a fare. */
export type TravelClass = "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";

/** Type of a traveler. */
export type TravelerType = "ADULT" | "CHILD" | "SENIOR" | "YOUNG" | "HELD_INFANT" | "SEATED_INFANT" | "STUDENT";

/** Credit card brand accepted for payments. */
export type PaymentBrand =
  | "VISA"
  | "AMERICAN_EXPRESS"
  | "MASTERCARD"
  | "VISA_ELECTRON"
  | "VISA_DEBIT"
  | "MASTERCARD_DEBIT"
  | "MAESTRO"
  | "DINERS"
  | "MASTERCARD_IXARIS"
  | "VISA_IXARIS"
  | "MASTERCARD_AIRPLUS"
  | "UATP_AIRPLUS";

/** Kind of fee included in a price. */
export type FeeType = "TICKETING" | "FORM_OF_PAYMENT" | "SUPPLIER";

/** Optional sub-resources that can be included in the pricing response. */
export type IncludedResource = "credit-card-fees" | "bags" | "other-services" | "detailed-fare-rules";

/** Type of additional service. */
export type AdditionalServiceType = "CHECKED_BAGS" | "MEALS" | "SEATS" | "OTHER_SERVICES";

/** Fare option grouping a set of fares. */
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

/** Source of the flight offer. */
export type FlightOfferSource = "GDS";

/** Aircraft description. */
export interface AircraftEquipment {
  readonly code?: string;
}

/** Departure or arrival information. */
export interface FlightEndPoint {
  readonly at?: string;
  readonly iataCode?: string;
  readonly terminal?: string;
}

/** Operating flight information. */
export interface OperatingFlight {
  readonly carrierCode?: string;
}

/** One flight segment of an itinerary. */
export interface Segment {
  readonly aircraft?: AircraftEquipment;
  readonly arrival?: FlightEndPoint;
  readonly blacklistedInEU?: boolean;
  readonly carrierCode?: string;
  readonly departure?: FlightEndPoint;
  readonly duration?: string;
  readonly id?: string;
  readonly number?: string;
  readonly numberOfStops?: number;
  readonly operating?: OperatingFlight;
}

/** One itinerary of a flight offer. */
export interface Itinerary {
  readonly duration?: string;
  readonly segments: readonly Segment[];
}

/** A fee applied to a price. */
export interface Fee {
  readonly amount?: string;
  readonly type?: FeeType;
}

/** A tax applied to a price. */
export interface Tax {
  readonly amount?: string;
  readonly code?: string;
}

/** Additional service charged on a price. */
export interface AdditionalService {
  readonly amount?: string;
  readonly type?: AdditionalServiceType;
}

/** Price information of a flight offer. */
export interface Price {
  readonly additionalServices?: readonly AdditionalService[];
  readonly base?: string;
  readonly billingCurrency?: string;
  readonly currency?: string;
  readonly fees?: readonly Fee[];
  readonly grandTotal?: string;
  readonly margin?: string;
  readonly refundableTaxes?: string;
  readonly taxes?: readonly Tax[];
  readonly total?: string;
}

/** Baggage allowance (checked bags). */
export interface BaggageAllowance {
  readonly quantity?: number;
  readonly weight?: number;
  readonly weightUnit?: string;
}

/** Service bookable on a fare. */
export interface ServiceName {
  readonly name?: string;
}

/** Fare details of one segment for one traveler. */
export interface FareDetailsBySegment {
  readonly brandedFare?: string;
  readonly cabin?: TravelClass;
  readonly class?: string;
  readonly fareBasis?: string;
  readonly includedCheckedBags?: BaggageAllowance;
  readonly segmentId: string;
}

/** Fare information for one traveler. */
export interface TravelerPricing {
  readonly associatedAdultId?: string;
  readonly fareDetailsBySegment: readonly FareDetailsBySegment[];
  readonly fareOption: TravelerPricingFareOption;
  readonly price?: Price;
  readonly travelerId: string;
  readonly travelerType: TravelerType;
}

/** Pricing options applied to a flight offer. */
export interface PricingOptions {
  readonly fareType?: readonly string[];
  readonly includedCheckedBagsOnly?: boolean;
  readonly noPenaltyFare?: boolean;
  readonly noRestrictionFare?: boolean;
  readonly refundableFare?: boolean;
}

/** A flight offer, as returned by the shopping APIs and consumed here. */
export interface FlightOffer {
  readonly disablePricing?: boolean;
  readonly id: string;
  readonly instantTicketingRequired?: boolean;
  readonly itineraries?: readonly Itinerary[];
  readonly lastTicketingDate?: string;
  readonly nonHomogeneous?: boolean;
  readonly numberOfBookableSeats?: number;
  readonly oneWay?: boolean;
  readonly paymentCardRequired?: boolean;
  readonly price?: Price;
  readonly pricingOptions?: PricingOptions;
  readonly source?: FlightOfferSource;
  readonly travelerPricings?: readonly TravelerPricing[];
  readonly type: string;
  readonly validatingAirlineCodes?: readonly string[];
}

/** A traveler of the trip. */
export interface Traveler {
  readonly contact?: Contact;
  readonly dateOfBirth?: string;
  readonly documents?: readonly IdentityDocument[];
  readonly gender?: string;
  readonly id?: string;
  readonly name?: Name;
}

/** Contact information of a traveler. */
export interface Contact {
  readonly companyName?: string;
  readonly emailAddress?: string;
  readonly phones?: readonly Phone[];
}

/** Phone information. */
export interface Phone {
  readonly countryCallingCode?: string;
  readonly deviceType?: "MOBILE" | "LANDLINE" | "FAX";
  readonly number?: string;
}

/** Address information. */
export interface Address {
  readonly cityName?: string;
  readonly countryCode?: string;
  readonly lines?: readonly string[];
  readonly postalBox?: string;
  readonly postalCode?: string;
  readonly stateName?: string;
}

/** Name of a traveler. */
export interface Name {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly middleName?: string;
  readonly secondLastName?: string;
}

/** Identity document of a traveler. */
export interface IdentityDocument {
  readonly birthPlace?: string;
  readonly documentType?: "VISA" | "PASSPORT" | "IDENTITY_CARD" | "KNOWN_TRAVELER" | "REDRESS";
  readonly expiryDate?: string;
  readonly holder?: boolean;
  readonly issuanceCountry?: string;
  readonly issuanceDate?: string;
  readonly issuanceLocation?: string;
  readonly nationality?: string;
  readonly number?: string;
}

/** Payment information used to retrieve credit card fees. */
export interface Payment {
  readonly binNumber?: number;
  readonly brand?: PaymentBrand;
  readonly flightOfferIds?: readonly string[];
}

/** Input payload of `POST /shopping/flight-offers/pricing`. */
export interface FlightOfferPricingIn {
  readonly flightOffers: readonly FlightOffer[];
  readonly payments?: readonly Payment[];
  readonly travelers?: readonly Traveler[];
  readonly type: string;
}

/** Booking requirements returned by the pricing engine. */
export interface BookingRequirements {
  readonly emailAddressRequired?: boolean;
  readonly invoiceAddressRequired?: boolean;
  readonly mailingAddressRequired?: boolean;
  readonly mobilePhoneNumberRequired?: boolean;
  readonly phoneCountryCodeRequired?: boolean;
  readonly phoneNumberRequired?: boolean;
  readonly postalCodeRequired?: boolean;
  readonly travelerRequirements?: readonly { readonly travelerId?: string }[];
}

/** Priced flight offers. */
export interface FlightOfferPricingOut {
  readonly bookingRequirements?: BookingRequirements;
  readonly flightOffers: readonly FlightOffer[];
  readonly type: string;
}

/** Location dictionary entry. */
export interface LocationValue {
  readonly cityCode?: string;
  readonly countryCode?: string;
}

/** Dictionaries returned alongside the priced offers. */
export interface Dictionaries {
  readonly aircraft?: Readonly<Record<string, string>>;
  readonly carriers?: Readonly<Record<string, string>>;
  readonly currencies?: Readonly<Record<string, string>>;
  readonly locations?: Readonly<Record<string, LocationValue>>;
}

/** Credit card fee. */
export interface CreditCardFee {
  readonly amount?: string;
  readonly brand?: PaymentBrand;
  readonly currency?: string;
  readonly flightOfferId?: string;
}

/** Elementary price of a service. */
export interface ElementaryPrice {
  readonly amount?: string;
  readonly currencyCode?: string;
}

/** Extra service option. */
export interface OtherServices {
  readonly bookableByItinerary?: boolean;
  readonly bookableByTraveler?: boolean;
  readonly name?: string;
  readonly price?: ElementaryPrice;
  readonly segmentIds?: readonly string[];
  readonly travelerIds?: readonly string[];
}

/** Extra bag option. */
export interface Bags extends BaggageAllowance {
  readonly bookableByItinerary?: boolean;
  readonly name?: string;
  readonly price?: ElementaryPrice;
  readonly segmentIds?: readonly string[];
  readonly travelerIds?: readonly string[];
}

/** Term and condition of a fare rule. */
export interface TermAndCondition {
  readonly category?: string;
  readonly circumstances?: string;
  readonly descriptions?: readonly { readonly descriptionType?: string; readonly text?: string }[];
  readonly maxPenaltyAmount?: string;
  readonly notApplicable?: boolean;
}

/** Detailed fare rules of one segment. */
export interface DetailedFareRules {
  readonly fareBasis?: string;
  readonly fareNotes?: TermAndCondition;
  readonly name?: string;
  readonly segmentId?: string;
}

/** Optional sub-resources included in the response. */
export interface IncludedResources {
  readonly bags?: Readonly<Record<string, Bags>>;
  readonly "credit-card-fees"?: Readonly<Record<string, CreditCardFee>>;
  readonly "detailed-fare-rules"?: Readonly<Record<string, DetailedFareRules>>;
  readonly "other-services"?: Readonly<Record<string, OtherServices>>;
}

/** Source reference of an API issue. */
export interface IssueSource {
  readonly example?: string;
  readonly parameter?: string;
  readonly pointer?: string;
}

/** An error or warning reported by the API. */
export interface Issue {
  readonly code?: number;
  readonly detail?: string;
  readonly source?: IssueSource;
  readonly status?: number;
  readonly title?: string;
}

/** Successful `POST /shopping/flight-offers/pricing` payload. */
export interface FlightOffersPricingResponse {
  readonly data: FlightOfferPricingOut;
  readonly dictionaries?: Dictionaries;
  readonly included?: IncludedResources;
  readonly warnings?: readonly Issue[];
}

/** Error payload shared by the 400 and 500 responses. */
export interface FlightOffersPricingErrorResponse {
  readonly errors: readonly Issue[];
}

/** Parameters accepted by {@link OrchidClient.quoteAirOffers}. */
export interface QuoteAirOffersParams {
  /** List of flight offers to confirm the price of. */
  body: FlightOfferPricingIn;
  /** Sub-resources to include in the response. */
  include?: readonly IncludedResource[];
  /** Force the usage of the booking class instead of the best available price. */
  forceClass?: boolean;
  /** HTTP method to apply, sent as `X-HTTP-Method-Override` (default `GET`). */
  httpMethodOverride?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
const INCLUDED_RESOURCES: ReadonlySet<string> = new Set([
  "credit-card-fees",
  "bags",
  "other-services",
  "detailed-fare-rules",
]);
const METHOD_TOKEN = /^[A-Z]+$/;
const JSON_CONTENT_TYPE = "application/vnd.amadeus+json";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertMethodOverride(value: string): string {
  if (!METHOD_TOKEN.test(value)) {
    throw new Error(`Invalid httpMethodOverride "${value}": expected an HTTP method such as GET or POST`);
  }
  return value;
}

function assertInclude(include: readonly string[]): string {
  for (const entry of include) {
    if (!INCLUDED_RESOURCES.has(entry)) {
      throw new Error(`Invalid include "${entry}": expected one of ${[...INCLUDED_RESOURCES].join(", ")}`);
    }
  }
  return include.join(",");
}

function assertBody(body: FlightOfferPricingIn): FlightOfferPricingIn {
  if (typeof body.type !== "string" || body.type.length === 0) {
    throw new Error("Invalid body: `type` is required");
  }
  if (!Array.isArray(body.flightOffers) || body.flightOffers.length === 0) {
    throw new Error("Invalid body: `flightOffers` must contain at least one flight offer");
  }
  if (body.flightOffers.length > 6) {
    throw new Error("Invalid body: `flightOffers` accepts at most 6 flight offers");
  }
  return body;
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
 * Typed client for the Amadeus Flight Offers Price API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AMADEUS_TOKEN });
 * const priced = await client.quoteAirOffers({ body: { type: "flight-offers-pricing", flightOffers } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
   * `POST /shopping/flight-offers/pricing` — confirm the price of a dedicated
   * list of flight offers, optionally including sub-resources.
   */
  async quoteAirOffers(
    params: QuoteAirOffersParams,
    options: RequestOptions = {}
  ): Promise<FlightOffersPricingResponse> {
    const body = assertBody(params.body);
    const query: Record<string, QueryValue> = {
      include: params.include === undefined ? undefined : assertInclude(params.include),
      forceClass: params.forceClass,
    };
    const headers: Record<string, string> = {
      "X-HTTP-Method-Override": assertMethodOverride(params.httpMethodOverride ?? "GET"),
    };
    return this.request<FlightOffersPricingResponse>(
      "POST",
      "/shopping/flight-offers/pricing",
      query,
      body,
      headers,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", JSON_CONTENT_TYPE);
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
