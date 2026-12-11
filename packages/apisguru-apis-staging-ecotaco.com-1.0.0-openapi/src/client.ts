/**
 * Zero-dependency TypeScript SDK for the EcoTa.co API v2
 * (`apisguru-apis-staging-ecotaco.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { redactPayload } from "./redact";

export { isCredentialKey, redactPayload, redactSecrets } from "./redact";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P_ROOT = "/";
const P_VERSION = "/{version}";
const P_ACCOUNTS = "/accounts";
const P_ACCOUNTS_PASSWORD = "/accounts/password";
const P_PAYMENT_METHODS = "/accounts/payment_methods";
const P_SETTINGS = "/accounts/settings";
const P_SIGN_IN = "/accounts/sign_in";
const P_UPDATE_PASSWORD = "/accounts/update_password";
const P_PLACES_AUTOCOMPLETE = "/addresses/places_autocomplete";
const P_PLACES_DETAILS = "/addresses/places_details";
const P_CATCHEMENT_AREAS = "/catchement_areas";
const P_CATCHEMENT_AREA = "/catchement_areas/{id}";
const P_CREDIT_CARDS = "/credit_cards";
const P_CREDIT_CARD = "/credit_cards/{id}";
const P_PRODUCTS = "/products";
const P_PRODUCT = "/products/{id}";
const P_PROMOTIONAL_CODES = "/promotional_codes";
const P_RIDES_PAGED = "/rides?page={page}&per_page={per_page}";
const P_RIDE = "/rides/{id}";
const P_RIDE_CANCEL = "/rides/{id}/cancel";
const P_RIDE_CANCEL_FEES = "/rides/{id}/cancel_fees";
const P_RIDE_ESTIMATE = "/rides/{id}/estimate";
const P_RIDE_RESERVE = "/rides/{id}/reserve";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P_ROOT, operationId: "getApiRoot" },
  { method: "GET", path: P_VERSION, operationId: "getVersionEntryPoint" },
  { method: "GET", path: P_ACCOUNTS, operationId: "getCurrentUser" },
  { method: "POST", path: P_ACCOUNTS, operationId: "createAccount" },
  { method: "PUT", path: P_ACCOUNTS, operationId: "updateUser" },
  { method: "POST", path: P_ACCOUNTS_PASSWORD, operationId: "forgetPassword" },
  { method: "GET", path: P_PAYMENT_METHODS, operationId: "listPaymentMethods" },
  { method: "POST", path: P_SETTINGS, operationId: "updateSettings" },
  { method: "POST", path: P_SIGN_IN, operationId: "signIn" },
  { method: "PUT", path: P_UPDATE_PASSWORD, operationId: "updatePassword" },
  { method: "POST", path: P_PLACES_AUTOCOMPLETE, operationId: "autocompletePlaces" },
  { method: "POST", path: P_PLACES_DETAILS, operationId: "getPlaceDetails" },
  { method: "GET", path: P_CATCHEMENT_AREAS, operationId: "listCatchementAreas" },
  { method: "GET", path: P_CATCHEMENT_AREA, operationId: "getCatchementArea" },
  { method: "GET", path: P_CREDIT_CARDS, operationId: "listCreditCards" },
  { method: "GET", path: P_CREDIT_CARD, operationId: "getCreditCard" },
  { method: "GET", path: P_PRODUCTS, operationId: "listProducts" },
  { method: "GET", path: P_PRODUCT, operationId: "getProduct" },
  { method: "GET", path: P_PROMOTIONAL_CODES, operationId: "listPromotionalCodes" },
  { method: "POST", path: P_PROMOTIONAL_CODES, operationId: "addPromotionalCode" },
  { method: "GET", path: P_RIDES_PAGED, operationId: "listRides" },
  { method: "POST", path: P_RIDES_PAGED, operationId: "createRide" },
  { method: "GET", path: P_RIDE, operationId: "getRide" },
  { method: "GET", path: P_RIDE_CANCEL, operationId: "cancelRide" },
  { method: "GET", path: P_RIDE_CANCEL_FEES, operationId: "getRideCancelFee" },
  { method: "GET", path: P_RIDE_ESTIMATE, operationId: "estimateRide" },
  { method: "POST", path: P_RIDE_RESERVE, operationId: "reserveRide" },
];

/** A decoded JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template values, keyed by placeholder name. */
export type PathValues = Record<string, string | number>;

/** Address attached to a user. */
export interface Address {
  readonly id?: number;
  readonly city?: string | null;
  readonly country?: string | null;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly postal_code?: number | null;
  readonly street?: string | null;
  readonly address_complement?: string | null;
  readonly label?: string | null;
  readonly type_address?: string;
  readonly company_id?: number | null;
}

/** Company relation of a user. */
export interface Company {
  readonly id?: number;
  readonly user_id?: number;
  readonly name?: string;
  readonly type_relation?: string;
}

/** The authenticated user resource. */
export interface User {
  readonly id?: number;
  readonly name?: string;
  readonly first_name?: string;
  readonly email?: string;
  readonly phone?: string;
  readonly birth_date?: string | null;
  readonly language?: string;
  readonly referral_code?: string | null;
  readonly avatar_url?: string | null;
  readonly newsletter?: string | boolean;
  readonly auth_token?: string;
  readonly addresses?: readonly Address[];
  readonly companies?: readonly Company[];
  readonly created_at?: string;
  readonly updated_at?: string;
  readonly [extra: string]: unknown;
}

/** Envelope wrapping the user resource. */
export interface UserEnvelope {
  readonly user?: User;
}

/** A payment method attached to the current user. */
export interface PaymentMethod {
  readonly method?: string;
  readonly at?: string;
  readonly to?: string;
  readonly by_id?: number;
  readonly by_type?: string;
  readonly credit_card_id?: number;
  readonly credit_card_label?: string;
}

/** Envelope of payment methods. */
export interface PaymentMethodsEnvelope {
  readonly payment_methods?: readonly PaymentMethod[];
}

/** A start or end point of a ride. */
export interface Point {
  readonly id?: number;
  readonly ride_id?: number;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly type_point?: string;
  readonly address?: string | null;
  readonly address_complement?: string | null;
  readonly postal_code?: number | null;
  readonly city?: string | null;
  readonly country?: string | null;
  readonly user_input?: string | null;
  readonly catchement_areas_id?: readonly number[];
  readonly comment?: string | null;
  readonly contacts?: readonly Contact[];
}

/** Emergency contact for a point. */
export interface Contact {
  readonly email?: string;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly phone?: string;
}

/** A passenger of a ride. */
export interface Passenger {
  readonly id?: number;
  readonly main?: boolean;
  readonly first_name?: string;
  readonly name?: string;
  readonly phone?: string;
  readonly email?: string;
  readonly user_id?: number;
  readonly company_relation?: number | string | null;
  readonly register?: number | boolean;
}

/** Driver summary attached to an in-progress ride. */
export interface RideDriver {
  readonly first_name?: string;
  readonly phone?: string;
  readonly latitude?: string;
  readonly longitude?: string;
}

/** Vehicle summary attached to an in-progress ride. */
export interface RideVehicle {
  readonly manufacturer?: string;
  readonly color?: string;
  readonly model?: string;
}

/** The ride resource. */
export interface Ride {
  readonly id?: number;
  readonly booking_user_id?: number;
  readonly company_id?: number | null;
  readonly requested_start?: string;
  readonly flight_number?: string | null;
  readonly train_number?: string | null;
  readonly nb_passengers?: number;
  readonly pick_up_or_tacking_out?: boolean;
  readonly comment?: string | null;
  readonly points?: readonly Point[];
  readonly passengers?: readonly Passenger[];
  readonly distance?: number | null;
  readonly driver_arrival?: string | null;
  readonly duration?: number | null;
  readonly price?: number | null;
  readonly total_price?: number | null;
  readonly real_end?: string | null;
  readonly real_start?: string | null;
  readonly refused_label?: string | null;
  readonly status?: string | null;
  readonly eta?: number;
  readonly driver?: RideDriver;
  readonly vehicle?: RideVehicle;
  readonly estimated_start?: string | null;
  readonly estimated_end?: string | null;
  readonly promotional_code_used?: string | null;
  readonly product_id?: number;
  readonly reserved_by_phone?: boolean;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** Envelope wrapping a ride. */
export interface RideEnvelope {
  readonly ride?: Ride;
}

/** A product offered by the platform. */
export interface Product {
  readonly id?: number;
  readonly name?: string;
  readonly description?: string;
  readonly product_type?: string;
}

/** Envelope wrapping a product. */
export interface ProductEnvelope {
  readonly product?: Product;
}

/** A promotional code owned by the user. */
export interface PromotionalCode {
  readonly id?: number;
  readonly status?: string;
  readonly code?: string;
  readonly label?: string;
  readonly promotional_type?: string;
  readonly value?: number;
  readonly start_date?: string;
  readonly end_date?: string;
  readonly created_at?: string;
}

/** Envelope wrapping a promotional code. */
export interface PromotionalCodeEnvelope {
  readonly promotional_code?: PromotionalCode;
}

/** A coordinate of a catchment area polygon. */
export interface Coordinate {
  readonly id?: number;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly rank?: number;
}

/** A catchment area resource. */
export interface CatchementArea {
  readonly id?: number;
  readonly label?: string;
  readonly launch_at?: string;
  readonly coordinates?: readonly Coordinate[];
}

/** A GeoJSON feature. */
export interface GeoFeature {
  readonly type?: string;
  readonly geometry?: JsonObject;
  readonly properties?: JsonObject;
}

/** A GeoJSON feature collection. */
export interface GeoFeatureCollection {
  readonly type?: string;
  readonly features?: readonly GeoFeature[];
}

/** A saved credit card of the user. */
export interface CreditCard {
  readonly id?: number;
  readonly card_id?: string;
  readonly card_type?: string;
  readonly client?: string;
  readonly expire_month?: number;
  readonly expire_year?: number;
  readonly label?: string;
  readonly last4?: string;
  readonly type_transaction?: string;
  readonly user_id?: number;
}

/** Cancellation fee description. */
export interface CancelFee {
  readonly fee_percent?: number;
  readonly fee_total?: number;
  readonly message?: string;
}

/** A place returned by the autocomplete endpoint. */
export interface Place {
  readonly name?: string;
  readonly formatted_address?: string;
  readonly reference?: string;
  readonly city?: string;
  readonly country?: string;
  readonly postal_code?: string;
  readonly lat?: number;
  readonly lng?: number;
  readonly region?: string | null;
  readonly street?: string | null;
  readonly street_number?: string | null;
  readonly vicinity?: string;
}

/** Hypermedia links document returned by the root endpoints. */
export interface SirenDocument {
  readonly links?: Record<string, string>;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly accept?: string;
  readonly acceptLanguage?: string;
}

/** Generic call options used by {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  readonly pathValues?: PathValues;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: FetchLike;
}

/** Page selector for paginated collections. */
export interface PaginationParams {
  readonly page: number;
  readonly perPage: number;
}

/** Credentials accepted by the register and sign-in endpoints. */
export interface AccountInput {
  readonly email?: string;
  readonly password?: string;
  readonly password_confirmation?: string;
  readonly first_name?: string;
  readonly name?: string;
  readonly phone?: string;
  readonly language?: string;
  readonly newsletter?: boolean;
  readonly application_key?: string;
  readonly auth_token?: string;
  readonly birth_date?: string;
  readonly avatar_url?: string;
}

/** Credentials accepted by the sign-in endpoint. */
export interface SignInInput {
  readonly email: string;
  readonly password: string;
  readonly application_key?: string;
}

/** Password change payload. */
export interface PasswordInput {
  readonly password: string;
  readonly password_confirmation?: string;
  readonly current_password?: string;
}

/** Email payload used to reset a forgotten password. */
export interface ForgetPasswordInput {
  readonly email: string;
}

/** User settings payload. */
export interface SettingsInput {
  readonly language?: string;
  readonly newsletter?: boolean;
  readonly phone?: string;
  readonly first_name?: string;
  readonly name?: string;
}

/** Autocomplete search payload. */
export interface PlaceQuery {
  readonly search: string;
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Place details payload. */
export interface PlaceDetailsQuery {
  readonly reference: string;
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Point payload used when creating a ride. */
export interface PointInput {
  readonly latitude: number;
  readonly longitude: number;
  readonly type_point: string;
  readonly address?: string;
  readonly address_complement?: string;
  readonly postal_code?: number;
  readonly city?: string;
  readonly country?: string;
  readonly user_input?: string;
  readonly catchement_areas_id?: readonly number[];
  readonly comment?: string;
  readonly contacts?: readonly Contact[];
}

/** Passenger payload used when creating a ride. */
export interface PassengerInput {
  readonly main: boolean;
  readonly first_name?: string;
  readonly name?: string;
  readonly phone?: string;
  readonly email?: string;
  readonly user_id?: number;
  readonly company_relation?: number | string;
  readonly register?: number | boolean;
}

/** Ride creation payload. */
export interface RideInput {
  readonly requested_start?: string;
  readonly flight_number?: string;
  readonly train_number?: string;
  readonly nb_passengers?: number;
  readonly pick_up_or_tacking_out?: boolean;
  readonly comment?: string;
  readonly points?: readonly PointInput[];
  readonly passengers?: readonly PassengerInput[];
  readonly product_id?: number;
  readonly promotional_code?: string;
}

/** Ride reservation payload. */
export interface ReserveRideInput {
  readonly booking_user_id?: number;
  readonly payment?: JsonObject;
}

/** Promotional code payload. */
export interface PromotionalCodeInput {
  readonly code: string;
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

const DEFAULT_BASE_URL = "https://api.ecota.co/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const MAX_RESPONSE_BYTES = 1_000_000;
const MAX_PAYLOAD_DEPTH = 32;
const MAX_PAYLOAD_NODES = 20_000;
const MAX_STRING_LENGTH = 65_536;
const MAX_PAYLOAD_CHARS = 1_000_000;
const MAX_RETRY_DELAY_MS = 2_000;
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** True when a key could be used for prototype pollution. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

function headerValue(value: string, label = "header"): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label} value`);
  }
  return value;
}

function pathValue(value: string | number): string {
  const text = String(value);
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    decoded = text;
  }
  const probe = decoded.replace(/\\/g, "/").toLowerCase();
  if (
    decoded.includes("\0") ||
    /[\r\n]/.test(decoded) ||
    probe.includes("..") ||
    probe.includes("%2e%2e") ||
    probe.includes("%2f") ||
    probe.includes("%5c")
  ) {
    throw new Error("Path traversal blocked in path parameter");
  }
  return text;
}

/**
 * Recursively strip prototype-polluting keys and enforce size limits on a
 * request payload before it is serialised.
 */
export function sanitizePayload(
  value: unknown,
  depth = 0,
  budget: { nodes: number } = { nodes: MAX_PAYLOAD_NODES }
): unknown {
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error("Payload node budget exceeded");
  }
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Payload string exceeds the size limit");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1, budget));
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      target[key] = sanitizePayload(source[key], depth + 1, budget);
    }
    return target;
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: unknown }).name === "AbortError"
  );
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new ApiError("Response body exceeds the size limit", ok ? 200 : 413, undefined);
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 200));
    }
    return text.slice(0, 200);
  }
}

/**
 * Typed client for the EcoTa.co API v2.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Token token=..." } });
 * const products = await client.listProducts();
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
    this.headers = { ...(options.headers ?? {}) };
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a path template such as `/rides/{id}`. */
  buildUrl(
    pathTemplate: string,
    pathValues: PathValues = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const [rawPath = "", rawQuery = ""] = pathTemplate.split("?");
    const rendered = rawPath
      .split("/")
      .map((segment) => {
        const placeholder = segment.match(/^\{(.+)\}$/);
        if (!placeholder) {
          return segment;
        }
        const key = placeholder[1] ?? "";
        const value = pathValues[key];
        if (value === undefined) {
          throw new Error(`Missing path parameter: ${key}`);
        }
        return encodeURIComponent(pathValue(value));
      })
      .join("/");

    if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(rendered) || rendered.startsWith("//")) {
      throw new Error("Absolute URL injection blocked in path template");
    }

    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${rendered}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username || url.password) {
      throw new Error("Credentials are not allowed in the base URL");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }

    for (const pair of rawQuery.split("&")) {
      if (!pair) {
        continue;
      }
      const separator = pair.indexOf("=");
      const key = separator < 0 ? pair : pair.slice(0, separator);
      const rawValue = separator < 0 ? "" : pair.slice(separator + 1);
      const placeholder = rawValue.match(/^\{(.+)\}$/);
      if (placeholder) {
        const name = placeholder[1] ?? "";
        const value = pathValues[name];
        if (value === undefined) {
          throw new Error(`Missing query parameter: ${name}`);
        }
        url.searchParams.set(key, String(value));
      } else if (rawValue) {
        url.searchParams.set(key, rawValue);
      }
    }

    for (const [key, value] of Object.entries(query)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error("Prototype pollution blocked in query parameter");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation by method and path template. */
  async call<T = JsonObject>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathValues, options.query);
    if (options.signal?.aborted) {
      throw new Error(`Request aborted before it started: ${method} ${pathTemplate}`);
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(headerValue(key, "header name"), headerValue(value));
    }
    headers.set("Accept", headerValue(options.accept ?? "application/json", "Accept"));
    if (options.acceptLanguage) {
      headers.set("Accept-Language", headerValue(options.acceptLanguage, "Accept-Language"));
    }
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(sanitizePayload(options.body));
      if (payload.length > MAX_PAYLOAD_CHARS) {
        throw new Error("Payload exceeds the size limit");
      }
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`Request timed out after ${this.timeoutMs}ms`));
        }, this.timeoutMs);
      });
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await Promise.race([
          this.fetchFn(url, {
            method,
            headers,
            body: payload,
            signal: controller.signal,
          }),
          timeout,
        ]);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable = RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries;
        if (retryable) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          redactPayload(parsed)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        const aborted = options.signal?.aborted === true || isAbortError(error);
        const timedOut = /timed out/.test(error instanceof Error ? error.message : "");
        if (attempt < this.maxRetries && !aborted && !timedOut) {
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? Number.NaN : Number(header);
    let delayMs = 0;
    if (Number.isFinite(seconds) && seconds >= 0) {
      delayMs = seconds * 1000;
    } else if (header !== null) {
      const at = Date.parse(header);
      if (!Number.isNaN(at)) {
        delayMs = Math.max(0, at - Date.now());
      }
    }
    if (delayMs <= 0) {
      return this.baseDelayMs * (attempt + 1);
    }
    return Math.min(delayMs, MAX_RETRY_DELAY_MS);
  }

  /** `GET /` — API root hypermedia document. */
  getApiRoot(options: RequestOptions = {}): Promise<SirenDocument> {
    return this.call<SirenDocument>("GET", P_ROOT, { ...options });
  }

  /** `GET /{version}` — entry point of a given API version. */
  getVersionEntryPoint(version: string, options: RequestOptions = {}): Promise<SirenDocument> {
    return this.call<SirenDocument>("GET", P_VERSION, { pathValues: { version }, ...options });
  }

  /** `GET /accounts` — the current user. */
  getCurrentUser(options: RequestOptions = {}): Promise<UserEnvelope> {
    return this.call<UserEnvelope>("GET", P_ACCOUNTS, { ...options });
  }

  /** `POST /accounts` — create an account with an application key. */
  createAccount(body: AccountInput = {}, options: RequestOptions = {}): Promise<UserEnvelope> {
    return this.call<UserEnvelope>("POST", P_ACCOUNTS, { body, ...options });
  }

  /** `PUT /accounts` — update the current user. */
  updateUser(body: AccountInput = {}, options: RequestOptions = {}): Promise<UserEnvelope> {
    return this.call<UserEnvelope>("PUT", P_ACCOUNTS, { body, ...options });
  }

  /** `POST /accounts/password` — request a password reset email. */
  forgetPassword(body: ForgetPasswordInput, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", P_ACCOUNTS_PASSWORD, { body, ...options });
  }

  /** `GET /accounts/payment_methods` — payment methods of the current user. */
  listPaymentMethods(options: RequestOptions = {}): Promise<PaymentMethodsEnvelope> {
    return this.call<PaymentMethodsEnvelope>("GET", P_PAYMENT_METHODS, { ...options });
  }

  /** `POST /accounts/settings` — update user settings. */
  updateSettings(body: SettingsInput = {}, options: RequestOptions = {}): Promise<UserEnvelope> {
    return this.call<UserEnvelope>("POST", P_SETTINGS, { body, ...options });
  }

  /** `POST /accounts/sign_in` — login with email, password and application key. */
  signIn(body: SignInInput, options: RequestOptions = {}): Promise<UserEnvelope> {
    return this.call<UserEnvelope>("POST", P_SIGN_IN, { body, ...options });
  }

  /** `PUT /accounts/update_password` — change the current user password. */
  updatePassword(body: PasswordInput, options: RequestOptions = {}): Promise<UserEnvelope> {
    return this.call<UserEnvelope>("PUT", P_UPDATE_PASSWORD, { body, ...options });
  }

  /** `POST /addresses/places_autocomplete` — autocomplete place search. */
  autocompletePlaces(body: PlaceQuery, options: RequestOptions = {}): Promise<readonly Place[]> {
    return this.call<readonly Place[]>("POST", P_PLACES_AUTOCOMPLETE, { body, ...options });
  }

  /** `POST /addresses/places_details` — details of a selected place. */
  getPlaceDetails(body: PlaceDetailsQuery, options: RequestOptions = {}): Promise<Place> {
    return this.call<Place>("POST", P_PLACES_DETAILS, { body, ...options });
  }

  /** `GET /catchement_areas` — list every catchment area as GeoJSON. */
  listCatchementAreas(options: RequestOptions = {}): Promise<GeoFeatureCollection> {
    return this.call<GeoFeatureCollection>("GET", P_CATCHEMENT_AREAS, { ...options });
  }

  /** `GET /catchement_areas/{id}` — one catchment area as a GeoJSON feature. */
  getCatchementArea(id: number, options: RequestOptions = {}): Promise<GeoFeature> {
    return this.call<GeoFeature>("GET", P_CATCHEMENT_AREA, { pathValues: { id }, ...options });
  }

  /** `GET /credit_cards` — credit cards of the current user. */
  listCreditCards(options: RequestOptions = {}): Promise<readonly CreditCard[]> {
    return this.call<readonly CreditCard[]>("GET", P_CREDIT_CARDS, { ...options });
  }

  /** `GET /credit_cards/{id}` — one credit card. */
  getCreditCard(id: number, options: RequestOptions = {}): Promise<CreditCard> {
    return this.call<CreditCard>("GET", P_CREDIT_CARD, { pathValues: { id }, ...options });
  }

  /** `GET /products` — list every product. */
  listProducts(options: RequestOptions = {}): Promise<readonly ProductEnvelope[]> {
    return this.call<readonly ProductEnvelope[]>("GET", P_PRODUCTS, { ...options });
  }

  /** `GET /products/{id}` — one product. */
  getProduct(id: number, options: RequestOptions = {}): Promise<ProductEnvelope> {
    return this.call<ProductEnvelope>("GET", P_PRODUCT, { pathValues: { id }, ...options });
  }

  /** `GET /promotional_codes` — promotional codes of the current user. */
  listPromotionalCodes(options: RequestOptions = {}): Promise<readonly PromotionalCodeEnvelope[]> {
    return this.call<readonly PromotionalCodeEnvelope[]>("GET", P_PROMOTIONAL_CODES, { ...options });
  }

  /** `POST /promotional_codes` — attach a promotional code to the user. */
  addPromotionalCode(body: PromotionalCodeInput, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", P_PROMOTIONAL_CODES, { body, ...options });
  }

  /** `GET /rides?page={page}&per_page={per_page}` — rides of the current user. */
  listRides(params: PaginationParams, options: RequestOptions = {}): Promise<readonly RideEnvelope[]> {
    return this.call<readonly RideEnvelope[]>("GET", P_RIDES_PAGED, {
      pathValues: { page: params.page, per_page: params.perPage },
      ...options,
    });
  }

  /** `POST /rides?page={page}&per_page={per_page}` — create a ride. */
  createRide(
    body: RideInput,
    params: PaginationParams,
    options: RequestOptions = {}
  ): Promise<RideEnvelope> {
    return this.call<RideEnvelope>("POST", P_RIDES_PAGED, {
      pathValues: { page: params.page, per_page: params.perPage },
      body,
      ...options,
    });
  }

  /** `GET /rides/{id}` — one ride. */
  getRide(id: number, options: RequestOptions = {}): Promise<RideEnvelope> {
    return this.call<RideEnvelope>("GET", P_RIDE, { pathValues: { id }, ...options });
  }

  /** `GET /rides/{id}/cancel` — cancel a ride. */
  cancelRide(id: number, options: RequestOptions = {}): Promise<RideEnvelope> {
    return this.call<RideEnvelope>("GET", P_RIDE_CANCEL, { pathValues: { id }, ...options });
  }

  /** `GET /rides/{id}/cancel_fees` — cancellation fee of a ride. */
  getRideCancelFee(id: number, options: RequestOptions = {}): Promise<CancelFee> {
    return this.call<CancelFee>("GET", P_RIDE_CANCEL_FEES, { pathValues: { id }, ...options });
  }

  /** `GET /rides/{id}/estimate` — estimated ride. */
  estimateRide(id: number, options: RequestOptions = {}): Promise<RideEnvelope> {
    return this.call<RideEnvelope>("GET", P_RIDE_ESTIMATE, { pathValues: { id }, ...options });
  }

  /** `POST /rides/{id}/reserve` — reserve a ride. */
  reserveRide(
    id: number,
    body: ReserveRideInput = {},
    options: RequestOptions = {}
  ): Promise<RideEnvelope> {
    return this.call<RideEnvelope>("POST", P_RIDE_RESERVE, { pathValues: { id }, body, ...options });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
