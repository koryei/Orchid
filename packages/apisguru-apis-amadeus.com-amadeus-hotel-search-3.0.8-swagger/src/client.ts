/**
 * Zero-dependency TypeScript SDK for the Amadeus Hotel Search API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface QualifiedFreeText {
  lang?: string;
  text?: string;
}

export interface Hotel {
  brandCode?: string;
  chainCode?: string;
  cityCode?: string;
  dupeId?: string;
  hotelId?: string;
  name?: string;
}

export interface Price {
  base?: string;
  currency?: string;
  markups?: Markup[];
  sellingTotal?: string;
  total?: string;
}

export interface Markup {
  amount?: string;
}

export interface Tax {
  amount?: string;
  code?: string;
  currency?: string;
  description?: string;
  included?: boolean;
  percentage?: string;
  pricingFrequency?: string;
  pricingMode?: string;
}

export interface PriceVariation extends Price {
  startDate: string;
  endDate: string;
}

export interface PriceVariations {
  average?: Price;
  changes?: PriceVariation[];
}

export interface HotelPrice extends Price {
  taxes?: Tax[];
  variations?: PriceVariations;
}

export interface EstimatedRoomType {
  bedType?: string;
  beds?: number;
  category?: string;
}

export interface RoomDetails {
  description?: QualifiedFreeText;
  type?: string;
  typeEstimated?: EstimatedRoomType;
}

export interface Guests {
  adults?: number;
  childAges?: number[];
}

export interface Commission {
  amount?: string;
  description?: QualifiedFreeText;
  percentage?: string;
}

export interface PaymentPolicy {
  creditCards?: string[];
  methods?: string[];
}

export interface CancellationPolicy {
  amount?: string;
  deadline?: string;
  description?: QualifiedFreeText;
  numberOfNights?: number;
  percentage?: string;
  type?: string;
}

export interface CheckInOutPolicy {
  checkIn?: string;
  checkInDescription?: QualifiedFreeText;
  checkOut?: string;
  checkOutDescription?: QualifiedFreeText;
}

export interface DepositPolicy {
  acceptedPayments?: PaymentPolicy;
  amount?: string;
  deadline?: string;
  description?: QualifiedFreeText;
}

export interface GuaranteePolicy {
  acceptedPayments?: PaymentPolicy;
  description?: QualifiedFreeText;
}

export interface HoldPolicy {
  deadline: string;
}

export interface PolicyDetails {
  cancellation?: CancellationPolicy;
  checkInOut?: CheckInOutPolicy;
  deposit?: DepositPolicy;
  guarantee?: GuaranteePolicy;
  holdTime?: HoldPolicy;
  paymentType?: string;
  prepay?: DepositPolicy;
}

export interface RateFamily {
  code?: string;
  type?: string;
}

export interface HotelOffer {
  boardType?: string;
  category?: string;
  checkInDate?: string;
  checkOutDate?: string;
  commission?: Commission;
  description?: QualifiedFreeText;
  guests?: Guests;
  id: string;
  policies?: PolicyDetails;
  price: HotelPrice;
  rateCode: string;
  rateFamilyEstimated?: RateFamily;
  room: RoomDetails;
  roomQuantity?: string;
  self?: string;
  type?: string;
}

export interface HotelOffers {
  available?: boolean;
  hotel?: Hotel;
  offers?: HotelOffer[];
  self?: string;
  type?: string;
}

export interface MultiResponse {
  data?: HotelOffers;
}

export interface PricingResponse {
  data?: HotelOffers;
}

export interface ApiIssueSource {
  example?: string;
  parameter?: string;
  pointer?: string;
}

export interface ApiIssue {
  code?: number;
  detail?: string;
  documentation?: string;
  source?: ApiIssueSource;
  status?: number;
  title?: string;
}

export interface ErrorPayload {
  errors?: ApiIssue[];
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

export type PaymentPolicyFilter = "GUARANTEE" | "DEPOSIT" | "NONE";

export type BoardTypeFilter = "ROOM_ONLY" | "BREAKFAST" | "HALF_BOARD" | "FULL_BOARD" | "ALL_INCLUSIVE";

export interface GetMultiHotelOffersParams {
  /** Amadeus property codes on 8 chars (1-20). */
  hotelIds: string[];
  adults?: number;
  checkInDate?: string;
  checkOutDate?: string;
  countryOfResidence?: string;
  roomQuantity?: number;
  priceRange?: string;
  currency?: string;
  paymentPolicy?: PaymentPolicyFilter;
  boardType?: BoardTypeFilter;
  includeClosed?: boolean;
  bestRateOnly?: boolean;
  lang?: string;
}

export interface GetOfferPricingParams {
  offerId: string;
  lang?: string;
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
  { method: "GET", path: "/shopping/hotel-offers", operationId: "getMultiHotelOffers" },
  { method: "GET", path: "/shopping/hotel-offers/{offerId}", operationId: "getOfferPricing" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v3";

const HOTEL_ID_PATTERN = /^[A-Z0-9]{8}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const COUNTRY_PATTERN = /^[A-Z]{2}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const LANG_PATTERN = /^[a-zA-Z0-9-]{2,5}$/;
const OFFER_ID_PATTERN = /^[A-Z0-9]*$/;
const PRICE_RANGE_PATTERN = /^[0-9]+(-[0-9]+)?$|^-[0-9]+$/;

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

function encodePathSegment(segment: string): string {
  const encoded = encodeURIComponent(segment);
  if (encoded.includes("%2F") || encoded.includes("%2E") || encoded.includes("%5C")) {
    throw new Error("Unsafe path segment (path traversal blocked)");
  }
  return encoded;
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

function boolParam(value: boolean | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}

export class HotelSearchClient {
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

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

  /** Search for hotel offers by property codes and stay criteria (GET /shopping/hotel-offers). */
  async getMultiHotelOffers(params: GetMultiHotelOffersParams): Promise<MultiResponse> {
    const ids = params.hotelIds;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 20) {
      throw new Error("hotelIds must contain between 1 and 20 property codes");
    }
    for (const id of ids) {
      if (!HOTEL_ID_PATTERN.test(id)) {
        throw new Error(`Invalid hotel id: ${id}`);
      }
    }
    for (const date of [params.checkInDate, params.checkOutDate]) {
      if (date !== undefined && !DATE_PATTERN.test(date)) {
        throw new Error(`Invalid date: ${date}`);
      }
    }
    if (params.countryOfResidence !== undefined && !COUNTRY_PATTERN.test(params.countryOfResidence)) {
      throw new Error("countryOfResidence must be an ISO 3166-1 alpha-2 code");
    }
    if (params.currency !== undefined && !CURRENCY_PATTERN.test(params.currency)) {
      throw new Error("currency must be an ISO 4217 alpha-3 code");
    }
    if (params.lang !== undefined && !LANG_PATTERN.test(params.lang)) {
      throw new Error("lang must be an ISO language code");
    }
    if (params.priceRange !== undefined && !PRICE_RANGE_PATTERN.test(params.priceRange)) {
      throw new Error("priceRange must look like 200-300, -300 or 100");
    }
    for (const value of [params.adults, params.roomQuantity]) {
      if (value !== undefined && (!Number.isInteger(value) || value < 1 || value > 9)) {
        throw new Error("adults and roomQuantity must be integers between 1 and 9");
      }
    }
    return this.request<MultiResponse>("GET", "/shopping/hotel-offers", {
      hotelIds: ids.join(","),
      adults: params.adults === undefined ? undefined : String(params.adults),
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      countryOfResidence: params.countryOfResidence,
      roomQuantity: params.roomQuantity === undefined ? undefined : String(params.roomQuantity),
      priceRange: params.priceRange,
      currency: params.currency,
      paymentPolicy: params.paymentPolicy,
      boardType: params.boardType,
      includeClosed: boolParam(params.includeClosed),
      bestRateOnly: boolParam(params.bestRateOnly),
      lang: params.lang,
    });
  }

  /** Refresh the pricing of a single offer (GET /shopping/hotel-offers/{offerId}). */
  async getOfferPricing(params: GetOfferPricingParams): Promise<PricingResponse> {
    const offerId = params.offerId;
    if (!offerId || !OFFER_ID_PATTERN.test(offerId)) {
      throw new Error("offerId must match ^[A-Z0-9]*$");
    }
    if (params.lang !== undefined && !LANG_PATTERN.test(params.lang)) {
      throw new Error("lang must be an ISO language code");
    }
    return this.request<PricingResponse>(
      "GET",
      `/shopping/hotel-offers/${encodePathSegment(offerId)}`,
      { lang: params.lang }
    );
  }
}

export function createClient(options: ClientOptions = {}): HotelSearchClient {
  return new HotelSearchClient(options);
}
