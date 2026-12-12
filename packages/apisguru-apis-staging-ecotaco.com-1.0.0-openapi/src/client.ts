/**
 * Zero-dependency TypeScript SDK for the EcoTa.co API v2
 * (`apisguru-apis-staging-ecotaco.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The public data types live in `./types` and are re-exported here.
 */
import { redactPayload } from "./redact";
import type * as T from "./types";

export { isCredentialKey, redactPayload, redactSecrets } from "./redact";

export * from "./types";

import type { FetchLike, JsonObject, PathValues, QueryValue } from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * The whole operation table, one compact `METHOD /path` entry per operation.
 * `SDK_ENDPOINTS` and the typed methods below are derived from it, so the
 * OpenAPI document is described exactly once.
 */
const ROUTES =
  "GET /|GET /{version}|GET /accounts|POST /accounts|PUT /accounts|POST /accounts/password|GET /accounts/payment_methods|POST /accounts/settings|POST /accounts/sign_in|PUT /accounts/update_password|POST /addresses/places_autocomplete|POST /addresses/places_details|GET /catchement_areas|GET /catchement_areas/{id}|GET /credit_cards|GET /credit_cards/{id}|GET /products|GET /products/{id}|GET /promotional_codes|POST /promotional_codes|GET /rides?page={page}&per_page={per_page}|POST /rides?page={page}&per_page={per_page}|GET /rides/{id}|GET /rides/{id}/cancel|GET /rides/{id}/cancel_fees|GET /rides/{id}/estimate|POST /rides/{id}/reserve";

function splitRoute(route: string): [string, string] {
  const at = route.indexOf(" ");
  return [route.slice(0, at), route.slice(at + 1)];
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.split("|").map((route) => {
  const [method, path] = splitRoute(route);
  return { method, path, operationId: (method + path).toLowerCase().replace(/[^a-z0-9]+/g, "_") };
});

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
  readonly contacts?: readonly T.Contact[];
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
const RETRYABLE = [429, 502, 503, 504];
const MAX_BYTES = 1_000_000;
const MAX_PAYLOAD_DEPTH = 32;
const MAX_PAYLOAD_NODES = 20_000;
const MAX_STRING_LENGTH = 65_536;
const MAX_RETRY_DELAY_MS = 2_000;
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const PLACEHOLDER = /^\{(.+)\}$/;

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
  let probe = text;
  try {
    probe = decodeURIComponent(text);
  } catch {
    probe = text;
  }
  if (/[\r\n\0]|\.\.|%2e|%2f|%5c/.test(probe.replace(/\\/g, "/").toLowerCase())) {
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
  if (--budget.nodes < 0) {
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
      if (!DANGEROUS_KEYS.has(key)) {
        target[key] = sanitizePayload(source[key], depth + 1, budget);
      }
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_BYTES) {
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
    const rendered = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathValues[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(pathValue(value));
    });

    if (/^[a-z][a-z\d+.-]*:/i.test(rendered) || rendered.startsWith("//")) {
      throw new Error("Absolute URL injection blocked in path template");
    }

    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${rendered}`);
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username || url.password) {
      throw new Error("Credentials are not allowed in the base URL");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }

    for (const [key, rawValue] of new URLSearchParams(rawQuery)) {
      const name = rawValue.match(PLACEHOLDER)?.[1];
      if (name !== undefined) {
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
      if (payload.length > MAX_BYTES) {
        throw new Error("Payload exceeds the size limit");
      }
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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
        if (controller.signal.aborted && options.signal?.aborted !== true) {
          throw new Error(`Request timed out after ${this.timeoutMs}ms`);
        }
        const aborted =
          options.signal?.aborted === true ||
          (error instanceof Error && error.name === "AbortError");
        if (attempt < this.maxRetries && !aborted) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Retry delay for one failed attempt, honouring `Retry-After` but capped. */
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

  /** Dispatch one `METHOD /path` route entry. */
  private route<Out>(route: string, options: CallOptions = {}): Promise<Out> {
    const [method, path] = splitRoute(route);
    return this.call<Out>(method, path, options);
  }

  /** `GET /` — API root hypermedia document. */
  getApiRoot(options: RequestOptions = {}): Promise<T.SirenDocument> {
    return this.route("GET /", options);
  }

  /** `GET /{version}` — entry point of a given API version. */
  getVersionEntryPoint(version: string, options: RequestOptions = {}): Promise<T.SirenDocument> {
    return this.route("GET /{version}", { pathValues: { version }, ...options });
  }

  /** `GET /accounts` — the current user. */
  getCurrentUser(options: RequestOptions = {}): Promise<T.UserEnvelope> {
    return this.route("GET /accounts", options);
  }

  /** `POST /accounts` — create an account with an application key. */
  createAccount(body: AccountInput = {}, options: RequestOptions = {}): Promise<T.UserEnvelope> {
    return this.route("POST /accounts", { body, ...options });
  }

  /** `PUT /accounts` — update the current user. */
  updateUser(body: AccountInput = {}, options: RequestOptions = {}): Promise<T.UserEnvelope> {
    return this.route("PUT /accounts", { body, ...options });
  }

  /** `POST /accounts/password` — request a password reset email. */
  forgetPassword(body: ForgetPasswordInput, options: RequestOptions = {}): Promise<void> {
    return this.route("POST /accounts/password", { body, ...options });
  }

  /** `GET /accounts/payment_methods` — payment methods of the current user. */
  listPaymentMethods(options: RequestOptions = {}): Promise<T.PaymentMethodsEnvelope> {
    return this.route("GET /accounts/payment_methods", options);
  }

  /** `POST /accounts/settings` — update user settings. */
  updateSettings(body: SettingsInput = {}, options: RequestOptions = {}): Promise<T.UserEnvelope> {
    return this.route("POST /accounts/settings", { body, ...options });
  }

  /** `POST /accounts/sign_in` — login with email, password and application key. */
  signIn(body: SignInInput, options: RequestOptions = {}): Promise<T.UserEnvelope> {
    return this.route("POST /accounts/sign_in", { body, ...options });
  }

  /** `PUT /accounts/update_password` — change the current user password. */
  updatePassword(body: PasswordInput, options: RequestOptions = {}): Promise<T.UserEnvelope> {
    return this.route("PUT /accounts/update_password", { body, ...options });
  }

  /** `POST /addresses/places_autocomplete` — autocomplete place search. */
  autocompletePlaces(body: PlaceQuery, options: RequestOptions = {}): Promise<readonly T.Place[]> {
    return this.route("POST /addresses/places_autocomplete", { body, ...options });
  }

  /** `POST /addresses/places_details` — details of a selected place. */
  getPlaceDetails(body: PlaceDetailsQuery, options: RequestOptions = {}): Promise<T.Place> {
    return this.route("POST /addresses/places_details", { body, ...options });
  }

  /** `GET /catchement_areas` — list every catchment area as GeoJSON. */
  listCatchementAreas(options: RequestOptions = {}): Promise<T.GeoFeatureCollection> {
    return this.route("GET /catchement_areas", options);
  }

  /** `GET /catchement_areas/{id}` — one catchment area as a GeoJSON feature. */
  getCatchementArea(id: number, options: RequestOptions = {}): Promise<T.GeoFeature> {
    return this.route("GET /catchement_areas/{id}", { pathValues: { id }, ...options });
  }

  /** `GET /credit_cards` — credit cards of the current user. */
  listCreditCards(options: RequestOptions = {}): Promise<readonly T.CreditCard[]> {
    return this.route("GET /credit_cards", options);
  }

  /** `GET /credit_cards/{id}` — one credit card. */
  getCreditCard(id: number, options: RequestOptions = {}): Promise<T.CreditCard> {
    return this.route("GET /credit_cards/{id}", { pathValues: { id }, ...options });
  }

  /** `GET /products` — list every product. */
  listProducts(options: RequestOptions = {}): Promise<readonly T.ProductEnvelope[]> {
    return this.route("GET /products", options);
  }

  /** `GET /products/{id}` — one product. */
  getProduct(id: number, options: RequestOptions = {}): Promise<T.ProductEnvelope> {
    return this.route("GET /products/{id}", { pathValues: { id }, ...options });
  }

  /** `GET /promotional_codes` — promotional codes of the current user. */
  listPromotionalCodes(options: RequestOptions = {}): Promise<readonly T.PromotionalCodeEnvelope[]> {
    return this.route("GET /promotional_codes", options);
  }

  /** `POST /promotional_codes` — attach a promotional code to the user. */
  addPromotionalCode(body: PromotionalCodeInput, options: RequestOptions = {}): Promise<void> {
    return this.route("POST /promotional_codes", { body, ...options });
  }

  /** `GET /rides?page={page}&per_page={per_page}` — rides of the current user. */
  listRides(
    params: PaginationParams,
    options: RequestOptions = {}
  ): Promise<readonly T.RideEnvelope[]> {
    return this.route("GET /rides?page={page}&per_page={per_page}", {
      pathValues: { page: params.page, per_page: params.perPage },
      ...options,
    });
  }

  /** `POST /rides?page={page}&per_page={per_page}` — create a ride. */
  createRide(
    body: RideInput,
    params: PaginationParams,
    options: RequestOptions = {}
  ): Promise<T.RideEnvelope> {
    return this.route("POST /rides?page={page}&per_page={per_page}", {
      pathValues: { page: params.page, per_page: params.perPage },
      body,
      ...options,
    });
  }

  /** `GET /rides/{id}` — one ride. */
  getRide(id: number, options: RequestOptions = {}): Promise<T.RideEnvelope> {
    return this.route("GET /rides/{id}", { pathValues: { id }, ...options });
  }

  /** `GET /rides/{id}/cancel` — cancel a ride. */
  cancelRide(id: number, options: RequestOptions = {}): Promise<T.RideEnvelope> {
    return this.route("GET /rides/{id}/cancel", { pathValues: { id }, ...options });
  }

  /** `GET /rides/{id}/cancel_fees` — cancellation fee of a ride. */
  getRideCancelFee(id: number, options: RequestOptions = {}): Promise<T.CancelFee> {
    return this.route("GET /rides/{id}/cancel_fees", { pathValues: { id }, ...options });
  }

  /** `GET /rides/{id}/estimate` — estimated ride. */
  estimateRide(id: number, options: RequestOptions = {}): Promise<T.RideEnvelope> {
    return this.route("GET /rides/{id}/estimate", { pathValues: { id }, ...options });
  }

  /** `POST /rides/{id}/reserve` — reserve a ride. */
  reserveRide(
    id: number,
    body: ReserveRideInput = {},
    options: RequestOptions = {}
  ): Promise<T.RideEnvelope> {
    return this.route("POST /rides/{id}/reserve", { pathValues: { id }, body, ...options });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
