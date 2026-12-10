/**
 * Zero-dependency TypeScript SDK for the Impala Hotel Booking API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export type DeepObjectFilter = Readonly<Record<string, string | number | boolean>>;
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | DeepObjectFilter
  | undefined
  | null;
export type QueryParams = Readonly<Record<string, QueryValue>>;

export interface Money {
  amount: number;
  currency: { code: string };
}

export interface TaxOrFee {
  category?: string;
  charge?: Money;
  formatted?: string;
}

export interface RetailRate {
  total: Money;
  taxesAndFees?: {
    includedInRate?: TaxOrFee[];
    payAtHotel?: TaxOrFee[];
  };
  deal?: {
    dealId?: string;
    discount?: { count: number; type: string };
    conditions?: string[];
  };
}

export interface CancellationFee {
  count?: number;
  price: Money;
  type: string;
}

export interface CancellationPolicy {
  start?: string;
  end?: string;
  formatted: string;
  fee: CancellationFee;
}

export interface RateComponent {
  formatted: string;
  includedInRate?: boolean;
  type: string;
}

export interface Amenity {
  code: number;
  formatted: string;
}

export interface Image {
  altText?: string | null;
  height: number;
  width: number;
  url: string;
  isHeroImage?: boolean;
}

export interface Address {
  line1?: string;
  line2?: string | null;
  city?: string;
  region?: string | null;
  postalCode?: string;
  country?: string;
  countryName?: string;
}

export interface Location {
  latitude: number;
  longitude: number;
}

export interface TimeRange {
  from?: string;
  to?: string;
}

export interface ExternalUrl {
  name?: string;
  url?: string;
}

export interface Pagination {
  count: number;
  total: number;
  next: string | null;
  prev: string | null;
}

export interface Rate {
  rateId: string;
  ratePlanId?: number;
  start: string;
  end: string;
  maxOccupancy?: number;
  hotelAgreement?: JsonObject | null;
  retailRate: RetailRate;
  sellerCommissionPercentage?: number;
  components?: RateComponent[];
  cancellationPolicies?: CancellationPolicy[];
  roomsSellable?: number;
}

export interface RoomType {
  roomTypeId: string;
  name: string;
  description?: string;
  maxOccupancy?: number;
  amenities?: Amenity[];
  images?: Image[];
  rates?: Rate[];
}

export interface Hotel {
  hotelId: string;
  name: string;
  starRating?: number | null;
  currency?: string;
  websiteUrl?: string | null;
  images?: Image[];
  address?: Address;
  location?: Location;
  amenities?: Amenity[];
  roomTypes?: RoomType[];
  roomCount?: number;
  checkIn?: TimeRange;
  checkOut?: TimeRange;
  contractable?: boolean;
  termsAndConditions?: string;
  timezone?: string;
  externalUrls?: ExternalUrl[];
  phoneNumbers?: string[];
  emails?: string[];
  description?: { short?: string };
  createdAt?: string;
  updatedAt?: string;
}

export interface HotelList {
  data: Hotel[];
  pagination?: Pagination;
}

export interface BookedRate {
  start: string;
  end: string;
  maxOccupancy?: number;
  retailRate: RetailRate;
  sellerCommissionPercentage?: number;
  components?: RateComponent[];
  cancellationPolicies?: CancellationPolicy[];
  hotelAgreement?: JsonObject | null;
}

export interface RoomNotes {
  fromGuest: string | null;
  fromSeller: string | null;
}

export interface BookedRoom {
  adults?: number;
  notes?: RoomNotes;
  rate: BookedRate;
  roomType: { roomTypeId: string; name: string };
  sellerToImpalaPayment?: Money;
}

export interface PersonInfo {
  firstName: string;
  lastName: string;
  email: string;
}

export interface BookingContact extends PersonInfo {
  contactId?: string;
}

export type BookingStatus =
  | "CANCELLED"
  | "PENDING"
  | "ACCEPTED"
  | "PAYMENT_REQUIRED"
  | "PAYMENT_ABANDONED";

export interface Booking {
  bookingId: string;
  status: BookingStatus | string;
  start: string;
  end: string;
  hotel: Hotel;
  bookedRooms: BookedRoom[];
  contact: BookingContact;
  notes: RoomNotes;
  createdAt: string;
  updatedAt: string;
  cancellation?: { fee: CancellationFee } | null;
  hotelConfirmationCode?: string | null;
  paymentBearerToken?: string | null;
  paymentClientSecret?: string | null;
}

export interface BookingList {
  data: Booking[];
  pagination: Pagination;
}

export interface RatePlanRate {
  adults: number;
  roomsSellable: number;
  retailRate: Money;
}

export interface RatesPerDate {
  date: string;
  closed: boolean;
  closedToArrival?: boolean;
  closedToDeparture?: boolean;
  staythrough?: { min: number };
  rates: RatePlanRate[];
}

export interface RatePlanRoomType {
  roomTypeId: string;
  name: string;
  maxOccupancy: number;
  dates: RatesPerDate[];
}

export interface RatePlan {
  ratePlanId: number;
  hotelId: string;
  description: string;
  conditions?: JsonObject;
  restrictions?: JsonObject;
  components?: RateComponent[];
  adjustments?: JsonObject[];
  roomTypes: RatePlanRoomType[];
}

export interface RatePlanList {
  data: RatePlan[];
  pagination: Pagination;
}

export interface RequestedRoom {
  rateId: string;
  adults: number;
  notes?: { fromGuest?: string; fromSeller?: string };
}

export interface BookingRequest {
  start: string;
  end: string;
  bookingContact: PersonInfo;
  rooms: RequestedRoom[];
  notes?: { fromGuest?: string; fromSeller?: string };
  paymentType?: "API";
}

export interface UpdateBookingRequest extends BookingRequest {
  updateBookingVersionAtTimestamp: string;
}

export interface UpdateBookingContactRequest {
  bookingContact: PersonInfo;
  updateBookingVersionAtTimestamp: string;
}

export interface ListBookingsParams {
  start?: DeepObjectFilter;
  end?: DeepObjectFilter;
  created?: DeepObjectFilter;
  updated?: DeepObjectFilter;
  size?: number;
  offset?: number;
  sortBy?: string;
}

export interface ListHotelsParams {
  name?: DeepObjectFilter;
  starRating?: DeepObjectFilter;
  country?: DeepObjectFilter;
  start?: string;
  end?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  hotelIds?: readonly string[];
  created?: DeepObjectFilter;
  updated?: DeepObjectFilter;
  size?: number;
  offset?: number;
  sortBy?: string;
}

export interface HotelAvailabilityParams {
  start?: string;
  end?: string;
}

export interface RatePlanQueryParams {
  updatedAt?: DeepObjectFilter;
  size?: number;
  offset?: number;
  start?: string;
  end?: string;
}

export interface HotelRatePlansParams extends RatePlanQueryParams {
  roomId?: string;
}

export interface RatePlanIdParams extends RatePlanQueryParams {
  roomTypeId?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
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
  { method: "GET", path: "/bookings", operationId: "listBookings" },
  { method: "POST", path: "/bookings", operationId: "createBooking" },
  { method: "GET", path: "/bookings/{bookingId}", operationId: "retrieveBooking" },
  { method: "PUT", path: "/bookings/{bookingId}", operationId: "updateBooking" },
  { method: "DELETE", path: "/bookings/{bookingId}", operationId: "cancelBooking" },
  {
    method: "PUT",
    path: "/bookings/{bookingId}/booking-contact",
    operationId: "updateBookingContact",
  },
  { method: "GET", path: "/hotels", operationId: "listHotels" },
  { method: "GET", path: "/hotels/{hotelId}", operationId: "retrieveHotel" },
  {
    method: "GET",
    path: "/hotels/{hotelId}/rate-plans",
    operationId: "listRatePlansForHotel",
  },
  {
    method: "GET",
    path: "/hotels/{hotelId}/rate-plans/{ratePlanId}",
    operationId: "listRatePlanForHotelForRatePlanId",
  },
];

const DEFAULT_BASE_URL = "https://api.impala.travel/v1";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function resolvePath(template: string, pathParams: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function buildQuery(url: URL, query: object): void {
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length > 0) url.searchParams.set(key, value.join(","));
      continue;
    }
    if (typeof value === "object") {
      for (const [modifier, inner] of Object.entries(value as Record<string, unknown>)) {
        if (inner === undefined || inner === null || inner === "") continue;
        url.searchParams.set(`${key}[${modifier}]`, String(inner));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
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
  query?: object;
  body?: unknown;
  pathParams?: Record<string, string | number>;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

export class ImpalaClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private buildUrl(path: string, query: object): string {
    const base = parseBaseUrl(this.baseUrl);
    const basePath = base.pathname.replace(/\/+$/, "");
    const rel = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${rel}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    buildQuery(url, query);
    return url.toString();
  }

  private prepareHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey) {
      headers.set("x-api-key", sanitizeHeaderValue(this.apiKey));
    }
    headers.set("accept", "application/json");
    if (hasBody) {
      headers.set("content-type", "application/json");
    }
    return headers;
  }

  private async request<T>(
    method: string,
    template: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = resolvePath(template, options.pathParams ?? {});
    const url = this.buildUrl(path, options.query ?? {});
    const hasBody = options.body !== undefined;
    const payload = hasBody ? JSON.stringify(options.body) : undefined;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.prepareHeaders(hasBody);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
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
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        const fatal = error instanceof ApiError && error.status < 500 && error.status !== 429;
        if (fatal) throw error;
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

  /** List all bookings (GET /bookings). */
  listBookings(params: ListBookingsParams = {}): Promise<BookingList> {
    return this.request<BookingList>("GET", "/bookings", { query: params });
  }

  /** Create a booking (POST /bookings). */
  createBooking(body: BookingRequest): Promise<Booking> {
    return this.request<Booking>("POST", "/bookings", { body });
  }

  /** Retrieve a booking (GET /bookings/{bookingId}). */
  retrieveBooking(bookingId: string): Promise<Booking> {
    return this.request<Booking>("GET", "/bookings/{bookingId}", {
      pathParams: { bookingId },
    });
  }

  /** Change a booking (PUT /bookings/{bookingId}). */
  updateBooking(bookingId: string, body: UpdateBookingRequest): Promise<Booking> {
    return this.request<Booking>("PUT", "/bookings/{bookingId}", {
      pathParams: { bookingId },
      body,
    });
  }

  /** Cancel a booking (DELETE /bookings/{bookingId}). */
  cancelBooking(bookingId: string): Promise<Booking> {
    return this.request<Booking>("DELETE", "/bookings/{bookingId}", {
      pathParams: { bookingId },
    });
  }

  /** Change a booking contact (PUT /bookings/{bookingId}/booking-contact). */
  updateBookingContact(bookingId: string, body: UpdateBookingContactRequest): Promise<Booking> {
    return this.request<Booking>("PUT", "/bookings/{bookingId}/booking-contact", {
      pathParams: { bookingId },
      body,
    });
  }

  /** List all hotels (GET /hotels). */
  listHotels(params: ListHotelsParams = {}): Promise<HotelList> {
    return this.request<HotelList>("GET", "/hotels", { query: params });
  }

  /** Retrieve a hotel (GET /hotels/{hotelId}). */
  retrieveHotel(hotelId: string, params: HotelAvailabilityParams = {}): Promise<Hotel> {
    return this.request<Hotel>("GET", "/hotels/{hotelId}", {
      pathParams: { hotelId },
      query: params,
    });
  }

  /** List all rate plans for a hotel (GET /hotels/{hotelId}/rate-plans). */
  listRatePlansForHotel(hotelId: string, params: HotelRatePlansParams = {}): Promise<RatePlanList> {
    return this.request<RatePlanList>("GET", "/hotels/{hotelId}/rate-plans", {
      pathParams: { hotelId },
      query: params,
    });
  }

  /** List one rate plan for a hotel (GET /hotels/{hotelId}/rate-plans/{ratePlanId}). */
  listRatePlanForHotelForRatePlanId(
    hotelId: string,
    ratePlanId: number,
    params: RatePlanIdParams = {}
  ): Promise<RatePlan> {
    return this.request<RatePlan>("GET", "/hotels/{hotelId}/rate-plans/{ratePlanId}", {
      pathParams: { hotelId, ratePlanId },
      query: params,
    });
  }
}

export function createClient(options: ClientOptions = {}): ImpalaClient {
  return new ImpalaClient(options);
}
