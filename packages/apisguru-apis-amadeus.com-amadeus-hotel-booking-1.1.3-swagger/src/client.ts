/**
 * Zero-dependency TypeScript SDK for the Amadeus Hotel Booking API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type PaymentMethod = "creditCard";

export type GuestTitle = "MR" | "MRS" | "MS";

export type AcceptEncoding = "gzip" | "identity";

export interface Address {
  cityCode?: string;
  cityName?: string;
  countryCode?: string;
  countryName?: string;
  regionCode?: string;
  stateCode?: string;
}

export interface Contact {
  email: string;
  phone: string;
}

export interface Name {
  firstName: string;
  lastName: string;
  title?: GuestTitle;
}

export interface Stakeholder {
  contact: Contact;
  hotelRewardsMember?: string;
  id?: number;
  name: Name;
}

export interface Card {
  vendorCode: string;
  cardNumber: string;
  expiryDate: string;
}

export interface Payment {
  method: PaymentMethod;
  card?: Card;
  id?: number;
}

export interface Room {
  guestIds?: number[];
  paymentId?: number;
  specialRequest?: string;
}

export interface BookingQuery {
  offerId: string;
  guests: Stakeholder[];
  payments?: Payment[];
  rooms?: Room[];
}

export interface BookingPayload {
  data: BookingQuery;
}

export interface AssociatedRecord {
  reference: string;
  originSystemCode: "GDS";
}

export interface HotelBookingLight {
  type: string;
  id: string;
  providerConfirmationId: string;
  associatedRecords?: AssociatedRecord[];
  self?: string;
}

export interface Warning {
  code: number;
  title: string;
  detail?: string;
}

export interface HotelBookedResponse {
  data?: HotelBookingLight[];
  warnings?: Warning[];
}

export interface IssueSource {
  example?: string;
  parameter?: string;
  pointer?: string;
}

export interface Error {
  code: number;
  title: string;
  status: number;
  detail?: string;
  source?: IssueSource;
}

export interface ErrorResponse {
  errors: Error[];
}

export interface CreateBookingParams {
  body: BookingPayload;
  amaClientRef?: string;
  acceptEncoding?: AcceptEncoding;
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
  { method: "POST", path: "/booking/hotel-bookings", operationId: "createBooking" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const AMA_CLIENT_REF_PATTERN = /^[A-Z0-9_]*$/;

const OFFER_ID_PATTERN = /^[A-Z0-9]*$/;

const EMAIL_PATTERN = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;

const PHONE_PATTERN = /^[+][1-9][0-9]{4,18}$/;

const CARD_NUMBER_PATTERN = /^[0-9]*$/;

const EXPIRY_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}$/;

const VENDOR_CODE_PATTERN = /^[A-Z]{2}$/;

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

function assertBookingPayload(body: BookingPayload): void {
  if (!body || typeof body !== "object" || !body.data || typeof body.data !== "object") {
    throw new Error("body.data is required");
  }
  const data = body.data;
  if (!data.offerId) {
    throw new Error("offerId is required");
  }
  if (!OFFER_ID_PATTERN.test(data.offerId)) {
    throw new Error("offerId contains unsupported characters");
  }
  if (!Array.isArray(data.guests) || data.guests.length === 0) {
    throw new Error("guests is required");
  }
  if (data.guests.length > 99) {
    throw new Error("guests must contain at most 99 items");
  }
  for (const guest of data.guests) {
    if (!guest || typeof guest !== "object" || !guest.name) {
      throw new Error("each guest requires a name");
    }
    if (!guest.name.firstName || !guest.name.lastName) {
      throw new Error("guest name requires firstName and lastName");
    }
    if (!guest.contact) {
      throw new Error("each guest requires a contact");
    }
    if (!guest.contact.email || !EMAIL_PATTERN.test(guest.contact.email)) {
      throw new Error("guest contact email is invalid");
    }
    if (!guest.contact.phone || !PHONE_PATTERN.test(guest.contact.phone)) {
      throw new Error("guest contact phone is invalid");
    }
  }
  if (data.payments !== undefined) {
    if (!Array.isArray(data.payments) || data.payments.length === 0) {
      throw new Error("payments must be a non-empty array when provided");
    }
    if (data.payments.length > 9) {
      throw new Error("payments must contain at most 9 items");
    }
    for (const payment of data.payments) {
      if (!payment || typeof payment !== "object" || !payment.method) {
        throw new Error("each payment requires a method");
      }
      if (payment.card) {
        if (!VENDOR_CODE_PATTERN.test(payment.card.vendorCode)) {
          throw new Error("card vendorCode is invalid");
        }
        if (!CARD_NUMBER_PATTERN.test(payment.card.cardNumber)) {
          throw new Error("card cardNumber is invalid");
        }
        if (!EXPIRY_DATE_PATTERN.test(payment.card.expiryDate)) {
          throw new Error("card expiryDate is invalid");
        }
      }
    }
  }
  if (data.rooms !== undefined) {
    if (!Array.isArray(data.rooms) || data.rooms.length === 0) {
      throw new Error("rooms must be a non-empty array when provided");
    }
    if (data.rooms.length > 9) {
      throw new Error("rooms must contain at most 9 items");
    }
  }
}

export class HotelBookingClient {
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
    query: Record<string, string | undefined>,
    body: unknown,
    extraHeaders: Record<string, string>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let bodyStr: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/vnd.amadeus+json");
        bodyStr = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, body: bodyStr, signal: controller.signal });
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

  /** Creates a hotel booking order for a shopped offer (POST /booking/hotel-bookings). */
  async createBooking(params: CreateBookingParams): Promise<HotelBookedResponse> {
    assertBookingPayload(params.body);
    const extraHeaders: Record<string, string> = {};
    if (params.amaClientRef !== undefined) {
      if (!AMA_CLIENT_REF_PATTERN.test(params.amaClientRef)) {
        throw new Error("amaClientRef is invalid");
      }
      extraHeaders["Ama-Client-Ref"] = params.amaClientRef;
    }
    if (params.acceptEncoding !== undefined) {
      extraHeaders["Accept-Encoding"] = params.acceptEncoding;
    }
    return this.request<HotelBookedResponse>(
      "POST",
      "/booking/hotel-bookings",
      {},
      params.body,
      extraHeaders
    );
  }
}

export function createClient(options: ClientOptions = {}): HotelBookingClient {
  return new HotelBookingClient(options);
}
