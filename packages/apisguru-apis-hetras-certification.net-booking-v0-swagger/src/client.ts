/**
 * Zero-dependency TypeScript SDK for the hetras Booking API Version 0
 * (`apisguru-apis-hetras-certification.net-booking-v0-swagger`).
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
  { method: "GET", path: "/api/booking/v0/addons", operationId: "Addons_Get" },
  { method: "GET", path: "/api/booking/v0/availability", operationId: "Availability_Get" },
  { method: "GET", path: "/api/booking/v0/blocks", operationId: "Blocks_GetBlocksAsync" },
  { method: "GET", path: "/api/booking/v0/blocks/$count", operationId: "Blocks_GetBlocksCountAsync" },
  { method: "GET", path: "/api/booking/v0/blocks/{blockCode}", operationId: "Blocks_GetSingleBlockAsync" },
  { method: "GET", path: "/api/booking/v0/bookings", operationId: "Bookings_GetBookings" },
  { method: "POST", path: "/api/booking/v0/bookings", operationId: "Bookings_CreateBooking" },
  { method: "GET", path: "/api/booking/v0/bookings/$count", operationId: "Bookings_GetBookingsCount" },
  { method: "GET", path: "/api/booking/v0/bookings/{confirmationId}", operationId: "Bookings_GetBooking" },
  {
    method: "GET",
    path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}",
    operationId: "Bookings_GetReservation",
  },
  {
    method: "PATCH",
    path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}",
    operationId: "Bookings_Patch",
  },
  {
    method: "POST",
    path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/assign_room",
    operationId: "Bookings_PostRoomAssignment",
  },
  {
    method: "POST",
    path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/cancel",
    operationId: "Bookings_CancelReservation",
  },
  {
    method: "POST",
    path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_in",
    operationId: "Bookings_CheckIn",
  },
  {
    method: "POST",
    path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_out",
    operationId: "Bookings_CheckOut",
  },
  {
    method: "PUT",
    path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/payment_token",
    operationId: "Bookings_PaymentToken",
  },
  {
    method: "POST",
    path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/pre_authorize",
    operationId: "Bookings_TerminalAuthorization",
  },
  { method: "GET", path: "/api/booking/v0/daily_rates", operationId: "DailyRates_GetDailyRates" },
  { method: "GET", path: "/api/booking/v0/rates", operationId: "Rates_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** JSON value accepted as a request body or returned by the API. */
export type Json = unknown;

/** Free-form query bag used by the generic request helper. */
export type QueryBag = Record<string, QueryValue>;

/** Path parameter bag used by the generic request helper. */
export type PathBag = Record<string, string | number>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Application identifier sent as the `App-Id` header. */
  appId?: string;
  /** Application key sent as the `App-Key` header. */
  appKey?: string;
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

/** Response envelope containing only the total count. */
export interface TotalCountResponse {
  readonly _count: number;
}

/** Base response carrying optional warnings. */
export interface BaseResponse {
  readonly _warnings?: readonly string[];
}

/** Confirmation returned when a booking is created. */
export interface ReservationConfirmation extends BaseResponse {
  readonly confirmation_id?: string;
  readonly reservation_id?: number;
}

/** Result of a reservation cancellation. */
export interface CancellationResponse extends BaseResponse {
  readonly balance?: number;
  readonly cancellation_fee?: number;
  readonly cancellation_id?: string;
}

/** Result of a room assignment. */
export interface AssignRoomResponse extends BaseResponse {
  readonly room_number?: string;
}

/** Generic envelope keyed by the collections the API returns. */
export interface CollectionResponse {
  readonly _count?: number;
  readonly _links?: Record<string, unknown>;
  readonly [collection: string]: unknown;
}

/** First server of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://api.hetras-certification.net";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function toQueryValue(raw: unknown): QueryValue {
  if (Array.isArray(raw)) {
    return raw.map((entry) => String(entry));
  }
  if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
    return raw;
  }
  return undefined;
}

function appendQuery(url: URL, query: object): void {
  for (const [key, raw] of Object.entries(query)) {
    const value = toQueryValue(raw);
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        continue;
      }
      url.searchParams.set(key, value.map((entry) => String(entry)).join(","));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function fillPath(template: string, params: PathBag): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the hetras Booking API.
 *
 * @example
 * const client = new OrchidClient({ appId, appKey });
 * const count = await client.getBookingsCount({ hotelId: 1 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly appKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.appKey = options.appKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `GET /api/booking/v0/addons` */
  getAddons(params: AddonsQuery, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/api/booking/v0/addons", { query: params }, options);
  }

  /** `GET /api/booking/v0/availability` */
  getAvailability(params: AvailabilityQuery, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/api/booking/v0/availability", { query: params }, options);
  }

  /** `GET /api/booking/v0/blocks` */
  getBlocks(params: BlocksQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/api/booking/v0/blocks", { query: params }, options);
  }

  /** `GET /api/booking/v0/blocks/$count` */
  getBlocksCount(params: BlocksCountQuery = {}, options?: RequestOptions): Promise<TotalCountResponse> {
    return this.request<TotalCountResponse>("GET", "/api/booking/v0/blocks/$count", { query: params }, options);
  }

  /** `GET /api/booking/v0/blocks/{blockCode}` */
  getBlock(params: BlockQuery, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>(
      "GET",
      "/api/booking/v0/blocks/{blockCode}",
      { path: { blockCode: params.blockCode } },
      options
    );
  }

  /** `GET /api/booking/v0/bookings` */
  getBookings(params: BookingsQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/api/booking/v0/bookings", { query: params }, options);
  }

  /** `POST /api/booking/v0/bookings` */
  createBooking(
    params: CreateBookingQuery,
    body: Json,
    options?: RequestOptions
  ): Promise<ReservationConfirmation> {
    return this.request<ReservationConfirmation>(
      "POST",
      "/api/booking/v0/bookings",
      { query: params, body },
      options
    );
  }

  /** `GET /api/booking/v0/bookings/$count` */
  getBookingsCount(params: BookingsCountQuery = {}, options?: RequestOptions): Promise<TotalCountResponse> {
    return this.request<TotalCountResponse>("GET", "/api/booking/v0/bookings/$count", { query: params }, options);
  }

  /** `GET /api/booking/v0/bookings/{confirmationId}` */
  getBooking(params: BookingQuery, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>(
      "GET",
      "/api/booking/v0/bookings/{confirmationId}",
      { path: { confirmationId: params.confirmationId }, query: { expand: params.expand, exclude: params.exclude } },
      options
    );
  }

  /** `GET /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}` */
  getReservation(params: ReservationQuery, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>(
      "GET",
      "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}",
      {
        path: { confirmationId: params.confirmationId, reservationNumber: params.reservationNumber },
        query: { expand: params.expand, exclude: params.exclude },
      },
      options
    );
  }

  /** `PATCH /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}` */
  patchReservation(params: ReservationQuery, body: Json, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>(
      "PATCH",
      "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}",
      { path: { confirmationId: params.confirmationId, reservationNumber: params.reservationNumber }, body },
      options
    );
  }

  /** `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/assign_room` */
  assignRoom(params: ReservationQuery, body?: Json, options?: RequestOptions): Promise<AssignRoomResponse> {
    return this.request<AssignRoomResponse>(
      "POST",
      "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/assign_room",
      { path: { confirmationId: params.confirmationId, reservationNumber: params.reservationNumber }, body },
      options
    );
  }

  /** `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/cancel` */
  cancelReservation(
    params: ReservationQuery & { sendConfirmation?: boolean },
    options?: RequestOptions
  ): Promise<CancellationResponse> {
    return this.request<CancellationResponse>(
      "POST",
      "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/cancel",
      {
        path: { confirmationId: params.confirmationId, reservationNumber: params.reservationNumber },
        query: { sendConfirmation: params.sendConfirmation },
      },
      options
    );
  }

  /** `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_in` */
  checkIn(params: ReservationQuery, body: Json, options?: RequestOptions): Promise<BaseResponse> {
    return this.request<BaseResponse>(
      "POST",
      "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_in",
      { path: { confirmationId: params.confirmationId, reservationNumber: params.reservationNumber }, body },
      options
    );
  }

  /** `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_out` */
  checkOut(params: ReservationQuery, options?: RequestOptions): Promise<BaseResponse> {
    return this.request<BaseResponse>(
      "POST",
      "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_out",
      { path: { confirmationId: params.confirmationId, reservationNumber: params.reservationNumber } },
      options
    );
  }

  /** `PUT /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/payment_token` */
  putPaymentToken(params: ReservationQuery, body: Json, options?: RequestOptions): Promise<BaseResponse> {
    return this.request<BaseResponse>(
      "PUT",
      "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/payment_token",
      { path: { confirmationId: params.confirmationId, reservationNumber: params.reservationNumber }, body },
      options
    );
  }

  /** `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/pre_authorize` */
  preAuthorize(params: ReservationQuery, body: Json, options?: RequestOptions): Promise<BaseResponse> {
    return this.request<BaseResponse>(
      "POST",
      "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/pre_authorize",
      { path: { confirmationId: params.confirmationId, reservationNumber: params.reservationNumber }, body },
      options
    );
  }

  /** `GET /api/booking/v0/daily_rates` */
  getDailyRates(params: DailyRatesQuery, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/api/booking/v0/daily_rates", { query: params }, options);
  }

  /** `GET /api/booking/v0/rates` */
  getRates(params: RatesQuery, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/api/booking/v0/rates", { query: params }, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    init: { path?: PathBag; query?: object; body?: Json },
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, init.path ?? {});
    const url = this.buildUrl(path, init.query);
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
        if (this.appId !== undefined) {
          headers.set("App-Id", sanitizeHeaderValue(this.appId));
        }
        if (this.appKey !== undefined) {
          headers.set("App-Key", sanitizeHeaderValue(this.appKey));
        }
        headers.set("Accept", "application/json");
        const payload =
          init.body === undefined ? undefined : typeof init.body === "string" ? init.body : JSON.stringify(init.body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }
        const response = await this.fetchFn(url, requestInit);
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

/** Query parameters of `Addons_Get`. */
export interface AddonsQuery {
  hotelId: number;
  arrivalDate: string;
  departureDate: string;
  channelCode: string;
  adults: string;
  rooms: string;
  roomType: string;
  ratePlanCode: string;
  expand?: "None" | "Breakdown";
}

/** Query parameters of `Availability_Get`. */
export interface AvailabilityQuery {
  hotelId: number;
  from: string;
  to: string;
  expand?: "RoomTypes";
  skip?: number;
  top?: number;
  inlinecount?: "None" | "AllPages";
}

/** Query parameters of `Blocks_GetBlocksAsync`. */
export interface BlocksQuery {
  hotelId?: number;
  groupCode?: string;
  from?: string;
  to?: string;
  status?: "Cancelled" | "Tentative" | "Definite";
  ratePlanCodes?: readonly string[];
  countDetails?: boolean;
  skip?: number;
  top?: number;
  inlinecount?: "None" | "AllPages";
}

/** Query parameters of `Blocks_GetBlocksCountAsync`. */
export type BlocksCountQuery = Omit<BlocksQuery, "skip" | "top" | "inlinecount">;

/** Path parameters of `Blocks_GetSingleBlockAsync`. */
export interface BlockQuery {
  blockCode: string;
}

/** Query parameters of `Bookings_GetBookings`. */
export interface BookingsQuery {
  hotelId?: number;
  cancellationId?: string;
  reservationNumber?: number;
  customerName?: string;
  customerEmail?: string;
  customerId?: string;
  roomNumber?: string;
  externalId?: string;
  companyName?: string;
  companyId?: string;
  companyEmail?: string;
  blockCode?: string;
  reservationStatuses?: readonly string[];
  marketCodes?: readonly string[];
  channelCodes?: readonly string[];
  subChannelCodes?: readonly string[];
  roomTypes?: readonly string[];
  ratePlanCodes?: readonly string[];
  labels?: readonly string[];
  from?: string;
  to?: string;
  dateFilter?: "ArrivalDate" | "DepartureDate" | "StayDate" | "CreationDate" | "ModificationDate";
  exclude?: "Customers";
  skip?: number;
  top?: number;
  inlinecount?: "None" | "AllPages";
}

/** Query parameters of `Bookings_CreateBooking`. */
export interface CreateBookingQuery {
  sendConfirmation?: boolean;
}

/** Query parameters of `Bookings_GetBookingsCount`. */
export type BookingsCountQuery = Omit<BookingsQuery, "skip" | "top" | "inlinecount">;

/** Query parameters of `Bookings_GetBooking`. */
export interface BookingQuery {
  confirmationId: string;
  expand?: "None" | "RoomRates";
  exclude?: "None" | "Customers";
}

/** Path parameters shared by the reservation operations. */
export interface ReservationQuery {
  confirmationId: string;
  reservationNumber: number;
  expand?: "None" | "RoomRates";
  exclude?: "None" | "Customers";
}

/** Query parameters of `DailyRates_GetDailyRates`. */
export interface DailyRatesQuery {
  hotelId: number;
  from: string;
  to: string;
  channelCode: string;
  expand?: readonly ("None" | "Policies" | "RatePlans")[];
  ratePlanCodes?: readonly string[];
  skip?: number;
  top?: number;
  inlinecount?: "None" | "AllPages";
}

/** Query parameters of `Rates_Get`. */
export interface RatesQuery {
  hotelId: number;
  arrivalDate: string;
  departureDate: string;
  channelCode: string;
  adults: string;
  rooms?: string;
  roomType?: string;
  ratePlanCode?: string;
  groupCode?: string;
  expand?: "None" | "Breakdown";
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
