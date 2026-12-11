/**
 * Zero-dependency TypeScript SDK for the eDRV API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} declares 100% of the operations in
 * `specs/valid/apisguru-apis-edrv.io-v1-openapi.json`.
 *
 * Resilience model:
 * - `429` honours `Retry-After` (delta seconds or HTTP-date) and falls back to
 *   exponential backoff when the header is absent.
 * - `502`/`503`/`504` and transport failures are retried with exponential backoff.
 * - Every attempt is bounded by an `AbortController` timeout.
 * - Token acquisition is single-flight: concurrent requests share one refresh.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Object-shaped JSON payload. */
export type JsonObject = { [key: string]: JsonValue };

/** A query-string value accepted by the transport. */
export type QueryValue = string | number | boolean | undefined;

/** Query-string bag; keys follow the OpenAPI parameter names verbatim (e.g. `createdAt[$gte]`). */
export type Query = Record<string, QueryValue>;

/** Pagination, sorting and date-range parameters shared by every list endpoint. */
export interface CommonListQuery extends Query {
  paginate_limit?: number;
  paginate_page?: string;
  paginate_enabled?: boolean;
  sort_by?: string;
  sort_order?: "asc" | "desc";
  "createdAt[$gte]"?: string;
  "createdAt[$lte]"?: string;
  "updatedAt[$gte]"?: string;
  "updatedAt[$lte]"?: string;
  include_organization?: boolean;
}

/** Query parameters for `GET /v1/chargestations`. */
export interface ChargeStationListQuery extends CommonListQuery {
  organization?: string;
  location?: string;
  online?: boolean;
  active?: boolean;
  public?: boolean;
  include_location?: boolean;
  include_evses?: boolean;
}

/** Query parameters for `GET /v1/chargestations/{id}`. */
export interface ChargeStationQuery extends Query {
  include_location?: boolean;
  include_evses?: boolean;
  include_organization?: boolean;
}

/** Query parameters for `GET /v1/chargestations/{id}/connectors`. */
export interface ConnectorListQuery extends CommonListQuery {
  include_evse?: boolean;
  include_rate?: boolean;
}

/** Query parameters for `GET /v1/commands`. */
export interface CommandListQuery extends CommonListQuery {
  include_chargestation?: boolean;
  include_driver?: boolean;
  include_transaction?: boolean;
}

/** Query parameters for `GET /v1/drivers`. */
export interface DriverListQuery extends CommonListQuery {
  active?: boolean;
  include_tokens?: boolean;
  include_group?: boolean;
}

/** Query parameters for `GET /v1/drivers/{id}`. */
export interface DriverQuery extends Query {
  include_tokens?: boolean;
  include_group?: boolean;
  include_organization?: boolean;
}

/** Query parameters for `GET /v1/location/{id}`. */
export interface LocationQuery extends Query {
  include_chargestations?: boolean;
  include_organization?: boolean;
}

/** Query parameters for `GET /v1/locations`. */
export interface LocationListQuery extends CommonListQuery {
  include_locations?: boolean;
}

/** Query parameters for `GET /v1/organizations`. */
export interface OrganizationListQuery extends CommonListQuery {
  include_locations?: boolean;
}

/** Query parameters for `GET /v1/reservations`. */
export interface ReservationListQuery extends CommonListQuery {
  include_chargestation?: boolean;
}

/** Query parameters for `GET /v1/reservations/{id}`. */
export interface ReservationQuery extends Query {
  include_chargestation?: boolean;
  include_organization?: boolean;
}

/** Query parameters for `GET /v1/tokens`. */
export interface TokenListQuery extends CommonListQuery {
  include_driver?: boolean;
}

/** Query parameters for `GET /v1/tokens/{id}`. */
export interface TokenQuery extends Query {
  include_driver?: boolean;
  include_organization?: boolean;
}

/** Query parameters for `GET /v1/transactions`. */
export interface TransactionListQuery extends CommonListQuery {
  status?: "Started" | "Ended";
  include_chargestation?: boolean;
  include_evse?: boolean;
  include_connector?: boolean;
  include_driver?: boolean;
  include_token?: boolean;
  include_reservation?: boolean;
  include_rate?: boolean;
}

/** Query parameters for `GET /v1/transactions/{id}`. */
export type TransactionQuery = Omit<TransactionListQuery, "status">;

/** Query parameters for `GET /v1/vehicles`. */
export interface VehicleListQuery extends CommonListQuery {
  active?: boolean;
  include_driver?: boolean;
  include_token?: boolean;
}

/** Query parameters for `GET /v1/vehicles/{id}`. */
export interface VehicleQuery extends Query {
  include_driver?: boolean;
  include_token?: boolean;
  include_organization?: boolean;
}

/** Charge station payload used by create and update. */
export interface ChargeStationInput {
  location?: string;
  manufacturer?: string;
  model?: string;
  protocol?: string;
  public?: boolean;
}

/** Configuration key/value pair. */
export interface ConfigurationInput {
  key?: string;
  value?: string;
}

/** Connector payload used by create and update. */
export interface ConnectorInput {
  chargestation?: string;
  format?: string;
  power?: number;
  power_type?: string;
  rate?: string;
  type?: string;
}

/** Postal address shared by drivers, locations and organizations. */
export interface Address {
  city?: string;
  country?: string;
  postalCode?: string;
  state?: string;
  streetAndNumber?: string;
}

/** Driver creation payload. */
export interface DriverCreate {
  active?: boolean;
  address?: Address;
  email?: string;
  firstname: string;
  lastname: string;
  phone?: { home?: string; mobile?: string; work?: string };
  source: "physical" | "slack" | "telegram" | "sms";
}

/** Driver update payload. */
export interface DriverPatch {
  active?: boolean;
  address?: Address;
  email?: string;
  firstname?: string;
  lastname?: string;
  phone?: { home?: string; mobile?: string; work?: string };
  source?: string;
  tokens?: JsonValue[];
}

/** Location creation payload. */
export interface LocationCreate {
  active?: boolean;
  address?: Address;
  chargestations?: JsonValue[];
  coordinates?: { latitude?: number; longitude?: number };
  operatorName: string;
}

/** Location update payload. */
export interface LocationPatch {
  active?: boolean;
  address?: Address;
  chargestations?: JsonValue[];
  coordinates?: { latitude?: number; longitude?: number };
  openingHours?: Record<string, { startTime?: string; endTime?: string }[]>;
  operatorName?: string;
  timezone?: string;
}

/** Organization update payload. */
export interface OrganizationPatch {
  active?: boolean;
  address?: Address;
  channels?: { slack?: JsonObject; telegram?: JsonObject };
  configurations?: { basicAuthEnabled?: boolean; basicAuthPassword?: boolean };
  links?: { about?: string; contact?: string; privacy?: string; support?: string };
  locations?: JsonValue[];
  logo?: string;
  name?: string;
  otp?: string;
  stripe_connected_account_id?: string;
  stripe_country?: string;
  stripe_currency?: string;
  stripe_reserve_amount?: number;
  support?: {
    business_hours?: string;
    chat?: { type?: string; value?: string };
    contact_number?: string;
    email?: string;
  };
  supportChat?: { id?: string; name?: string };
  theme?: { colors?: { primary?: string; secondary?: string } };
}

/** Reservation update payload. */
export interface ReservationPatch {
  connector?: number;
  driver?: string;
  endDate?: string;
  evse?: number;
}

/** Token payload used by create and update. */
export interface TokenInput {
  active?: boolean;
  channel?: "physical" | "slack" | "telegram" | "sms";
  driver?: string;
  physicalId?: string;
  type?: string;
}

/** Reservation cancellation payload. */
export interface CancelReservationInput {
  reservation: string;
}

/** Smart charging schedule deletion payload. */
export interface ChargingScheduleDeleteInput {
  id: string;
}

/** Smart charging schedule payload. */
export interface ChargingScheduleInput {
  connector?: string;
  schedule?: { startDate?: string; endDate?: string; limit?: number; unit?: string }[];
}

/** Remote start payload. */
export interface RemoteStartInput {
  chargestation?: string;
  connector?: string;
  driver?: string;
  token?: string;
}

/** Remote stop payload. */
export interface RemoteStopInput {
  chargestation?: string;
  driver?: string;
  transaction?: string;
}

/** Reservation creation payload. */
export interface ReserveInput {
  chargestation?: string;
  connector?: string;
  driver?: string;
  endDate?: string;
  token?: string;
}

/** Charge station reset payload. */
export interface ResetInput {
  chargestation?: string;
  type?: string;
}

/** Connector unlock payload. */
export interface UnlockConnectorInput {
  chargestation?: string;
  connector?: string;
}

/** Charge station configuration variable update. */
export interface VariablePatch {
  value?: string;
  variable?:
    | "MeterValueSampleInterval"
    | "HeartbeatInterval"
    | "ConnectionTimeOut"
    | "WebSocketPingInterval"
    | "TransactionMessageRetryInterval"
    | "TransactionMessageAttempts";
}

/** Vehicle charge command. */
export interface VehicleChargeInput {
  action: "START" | "STOP";
}

/** Configuration for {@link EdrvClient}. */
export interface EdrvClientOptions {
  /** API root, defaults to `https://api.edrv.io`. */
  baseUrl?: string;
  /** Static OAuth2 bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Upper bound for a single backoff sleep in milliseconds, defaults to 30000. */
  maxDelayMs?: number;
  /** Upper bound applied to a server supplied `Retry-After` hint, defaults to 5000. */
  maxRetryAfterMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Query;
  body?: unknown;
  headers?: Record<string, string>;
  /** Caller supplied abort signal; aborts the attempt and any pending backoff. */
  signal?: AbortSignal;
}

/** Error thrown for any non-2xx response or transport failure. */
export class EdrvApiError extends Error {
  readonly status: number;
  readonly body: JsonValue;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: JsonValue) {
    super(message);
    this.name = "EdrvApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a single attempt exceeds the configured timeout. */
export class EdrvTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "EdrvTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Error thrown when the caller aborts a request. */
export class EdrvAbortError extends Error {
  constructor(message = "Request aborted") {
    super(message);
    this.name = "EdrvAbortError";
  }
}

/** Error thrown when the transport itself fails (DNS, socket reset, offline). */
export class EdrvNetworkError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "EdrvNetworkError";
  }
}

/** Error thrown when a successful response body is not valid JSON. */
export class EdrvParseError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`Malformed JSON response body (HTTP ${status})`);
    this.name = "EdrvParseError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.edrv.io";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: RequestOptions["pathParams"], query?: Query): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function tryParseJson(text: string): JsonValue | undefined {
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return undefined;
  }
}

function parseSuccessBody(text: string, status: number, contentType: string): JsonValue {
  if (text.trim().length === 0) {
    return null;
  }
  const parsed = tryParseJson(text);
  if (parsed !== undefined) {
    return parsed;
  }
  if (contentType === "" || contentType.includes("json")) {
    throw new EdrvParseError(status, text);
  }
  return text;
}

function parseErrorBody(text: string): JsonValue {
  if (text.trim().length === 0) {
    return null;
  }
  const parsed = tryParseJson(text);
  return parsed === undefined ? text : parsed;
}

/**
 * Parses a `Retry-After` header value, which may be delta-seconds or an
 * HTTP-date. Returns milliseconds, or `undefined` when absent/unparseable.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : undefined;
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    return undefined;
  }
  const delta = timestamp - now;
  return delta > 0 ? delta : undefined;
}

function isRetryable(err: unknown): boolean {
  if (err instanceof EdrvApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof EdrvTimeoutError || err instanceof EdrvNetworkError;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout>;
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve();
    };
    timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** Typed client for the eDRV API v1. */
export class EdrvClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly tokenSupplier?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly timeoutMs: number;
  private tokenFlight: Promise<string | undefined> | null = null;

  constructor(options: EdrvClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.tokenSupplier = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 30_000;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 5_000;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /**
   * Single-flight token acquisition: concurrent callers awaiting a refresh
   * share exactly one supplier invocation, and the flight is cleared once it
   * settles so the next request refreshes again.
   */
  private resolveToken(force = false): Promise<string | undefined> | string | undefined {
    if (this.token !== undefined) {
      return this.token;
    }
    const supplier = this.tokenSupplier;
    if (!supplier) {
      return undefined;
    }
    if (force) {
      this.tokenFlight = null;
    }
    if (this.tokenFlight) {
      return this.tokenFlight;
    }
    const flight = Promise.resolve()
      .then(() => supplier())
      .finally(() => {
        if (this.tokenFlight === flight) {
          this.tokenFlight = null;
        }
      });
    this.tokenFlight = flight;
    return flight;
  }

  /** Low-level JSON transport with retries, timeouts, abort support and 401 re-auth. */
  async request<T = JsonValue>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (opts.signal?.aborted) {
          throw err;
        }
        const canReauth = err instanceof EdrvApiError && err.status === 401 && this.token === undefined && this.tokenSupplier !== undefined;
        if (canReauth && attempt < this.maxRetries) {
          this.resolveToken(true);
          continue;
        }
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted = err instanceof EdrvApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.backoffMs(attempt);
        await sleep(hinted, opts.signal);
      }
    }
  }

  /** Exponential backoff with a hard ceiling; deterministic so tests can assert it. */
  private backoffMs(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = await this.resolveToken();
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    let timedOut = false;
    const onExternalAbort = (): void => controller.abort();
    if (opts.signal) {
      if (opts.signal.aborted) {
        throw new EdrvAbortError("Request aborted before it was sent");
      }
      opts.signal.addEventListener("abort", onExternalAbort, { once: true });
    }
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const contentType = response.headers.get("content-type") ?? "";
      if (response.ok) {
        return parseSuccessBody(text, response.status, contentType) as T;
      }
      const error = new EdrvApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parseErrorBody(text));
      const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
      if (RETRYABLE_STATUS.has(response.status) && retryAfter !== undefined) {
        error.retryAfterMs = Math.min(retryAfter, this.maxRetryAfterMs);
      }
      throw error;
    } catch (err) {
      if (timedOut) {
        throw new EdrvTimeoutError(this.timeoutMs);
      }
      if (opts.signal?.aborted) {
        throw new EdrvAbortError("Request aborted by caller");
      }
      if (err instanceof EdrvApiError || err instanceof EdrvParseError) {
        throw err;
      }
      if (err instanceof Error && err.name === "AbortError") {
        throw new EdrvAbortError("Request aborted by the transport");
      }
      throw new EdrvNetworkError(`Network request failed: ${method} ${url}`, err);
    } finally {
      clearTimeout(timer);
      if (opts.signal) {
        opts.signal.removeEventListener("abort", onExternalAbort);
      }
    }
  }

  // ---- charge stations ----------------------------------------------------

  /** `GET /v1/chargestations` - List all chargestations. */
  getChargeStations(query?: ChargeStationListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/chargestations", { query });
  }

  /** `POST /v1/chargestations` - Create a new charge station. */
  postChargeStations(body: ChargeStationInput): Promise<JsonValue> {
    return this.request("POST", "/v1/chargestations", { body });
  }

  /** `DELETE /v1/chargestations/{id}` - Delete a charge station. */
  deleteChargeStation(id: string): Promise<JsonValue> {
    return this.request("DELETE", "/v1/chargestations/{id}", { pathParams: { id } });
  }

  /** `GET /v1/chargestations/{id}` - Get a single charge station. */
  getChargeStation(id: string, query?: ChargeStationQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/chargestations/{id}", { pathParams: { id }, query });
  }

  /** `PATCH /v1/chargestations/{id}` - Update a charge station. */
  patchChargeStation(id: string, body: ChargeStationInput): Promise<JsonValue> {
    return this.request("PATCH", "/v1/chargestations/{id}", { pathParams: { id }, body });
  }

  /** `GET /v1/chargestations/{id}/connectors` - List connectors for a charge station. */
  getChargeStationConnectors(id: string, query?: ConnectorListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/chargestations/{id}/connectors", { pathParams: { id }, query });
  }

  // ---- commands -----------------------------------------------------------

  /** `GET /v1/commands` - Get commands data. */
  getCommands(query?: CommandListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/commands", { query });
  }

  /** `POST /v1/commands/cancelreservation` - Cancel an existing reservation. */
  cancelreservation(body: CancelReservationInput): Promise<JsonValue> {
    return this.request("POST", "/v1/commands/cancelreservation", { body });
  }

  /** `DELETE /v1/commands/chargingschedule` - Delete a smart charging schedule. */
  deletechargingschedule(body: ChargingScheduleDeleteInput): Promise<JsonValue> {
    return this.request("DELETE", "/v1/commands/chargingschedule", { body });
  }

  /** `POST /v1/commands/chargingschedule` - Set a smart charging schedule. */
  setchargingschedule(body: ChargingScheduleInput): Promise<JsonValue> {
    return this.request("POST", "/v1/commands/chargingschedule", { body });
  }

  /** `POST /v1/commands/remotestart` - Request a remote start. */
  remotestart(body: RemoteStartInput): Promise<JsonValue> {
    return this.request("POST", "/v1/commands/remotestart", { body });
  }

  /** `POST /v1/commands/remotestop` - Request a remote stop. */
  remotestop(body: RemoteStopInput): Promise<JsonValue> {
    return this.request("POST", "/v1/commands/remotestop", { body });
  }

  /** `POST /v1/commands/reserve` - Request a reservation. */
  reserve(body: ReserveInput): Promise<JsonValue> {
    return this.request("POST", "/v1/commands/reserve", { body });
  }

  /** `POST /v1/commands/reset` - Request a charge station reset. */
  reset(body: ResetInput): Promise<JsonValue> {
    return this.request("POST", "/v1/commands/reset", { body });
  }

  /** `POST /v1/commands/unlockconnector` - Request a connector unlock. */
  unlockconnector(body: UnlockConnectorInput): Promise<JsonValue> {
    return this.request("POST", "/v1/commands/unlockconnector", { body });
  }

  /** `GET /v1/commands/{id}/variables` - Get charge station config variables. */
  getVariables(id: string): Promise<JsonValue> {
    return this.request("GET", "/v1/commands/{id}/variables", { pathParams: { id } });
  }

  /** `PATCH /v1/commands/{id}/variables` - Update a config variable. */
  patchChargeStationVariable(id: string, body: VariablePatch): Promise<JsonValue> {
    return this.request("PATCH", "/v1/commands/{id}/variables", { pathParams: { id }, body });
  }

  // ---- configurations -----------------------------------------------------

  /** `GET /v1/configurations` - Get configurations data. */
  getConfigurations(query?: CommonListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/configurations", { query });
  }

  /** `POST /v1/configurations` - Create a configuration. */
  postConfigurations(body: ConfigurationInput): Promise<JsonValue> {
    return this.request("POST", "/v1/configurations", { body });
  }

  /** `GET /v1/configurations/{id}` - Get one configuration. */
  getConfiguration(id: string): Promise<JsonValue> {
    return this.request("GET", "/v1/configurations/{id}", { pathParams: { id } });
  }

  // ---- connectors ---------------------------------------------------------

  /** `GET /v1/connectors` - List connectors. */
  getConnectors(query?: ConnectorListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/connectors", { query });
  }

  /** `POST /v1/connectors` - Create a new connector. */
  postConnectors(body: ConnectorInput): Promise<JsonValue> {
    return this.request("POST", "/v1/connectors", { body });
  }

  /** `DELETE /v1/connectors/{id}` - Delete a connector. */
  deleteConnector(id: string): Promise<JsonValue> {
    return this.request("DELETE", "/v1/connectors/{id}", { pathParams: { id } });
  }

  /** `GET /v1/connectors/{id}` - Get a connector. */
  getConnector(id: string, query?: ConnectorListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/connectors/{id}", { pathParams: { id }, query });
  }

  /** `PATCH /v1/connectors/{id}` - Update a connector. */
  patchConnector(id: string, body: ConnectorInput): Promise<JsonValue> {
    return this.request("PATCH", "/v1/connectors/{id}", { pathParams: { id }, body });
  }

  // ---- drivers ------------------------------------------------------------

  /** `GET /v1/drivers` - List all drivers. */
  getDrivers(query?: DriverListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/drivers", { query });
  }

  /** `POST /v1/drivers` - Create a new driver. */
  postDrivers(body: DriverCreate): Promise<JsonValue> {
    return this.request("POST", "/v1/drivers", { body });
  }

  /** `DELETE /v1/drivers/{id}` - Delete a driver. */
  deleteDriver(id: string): Promise<JsonValue> {
    return this.request("DELETE", "/v1/drivers/{id}", { pathParams: { id } });
  }

  /** `GET /v1/drivers/{id}` - Get a driver. */
  getDriver(id: string, query?: DriverQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/drivers/{id}", { pathParams: { id }, query });
  }

  /** `PATCH /v1/drivers/{id}` - Update a driver. */
  patchDriver(id: string, body: DriverPatch): Promise<JsonValue> {
    return this.request("PATCH", "/v1/drivers/{id}", { pathParams: { id }, body });
  }

  // ---- locations ----------------------------------------------------------

  /** `DELETE /v1/location/{id}` - Delete a location. */
  deleteLocation(id: string): Promise<JsonValue> {
    return this.request("DELETE", "/v1/location/{id}", { pathParams: { id } });
  }

  /** `GET /v1/location/{id}` - Get a location. */
  getLocation(id: string, query?: LocationQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/location/{id}", { pathParams: { id }, query });
  }

  /** `PATCH /v1/location/{id}` - Update a location. */
  patchLocation(id: string, body: LocationPatch): Promise<JsonValue> {
    return this.request("PATCH", "/v1/location/{id}", { pathParams: { id }, body });
  }

  /** `GET /v1/locations` - Get locations data. */
  getLocations(query?: LocationListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/locations", { query });
  }

  /** `POST /v1/locations` - Create a new location. */
  postLocations(body: LocationCreate): Promise<JsonValue> {
    return this.request("POST", "/v1/locations", { body });
  }

  // ---- organizations ------------------------------------------------------

  /** `GET /v1/organizations` - Get all organizations. */
  getOrganizations(query?: OrganizationListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/organizations", { query });
  }

  /** `GET /v1/organizations/{id}` - Get one organization. */
  getOrganization(id: string, query?: OrganizationListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/organizations/{id}", { pathParams: { id }, query });
  }

  /** `PATCH /v1/organizations/{id}` - Update an organization. */
  patchOrganization(id: string, body: OrganizationPatch): Promise<JsonValue> {
    return this.request("PATCH", "/v1/organizations/{id}", { pathParams: { id }, body });
  }

  // ---- realtime -----------------------------------------------------------

  /** `GET /v1/realtime` - Request a WebSockets handshake. */
  getRealtime(secWebsocketProtocol: string): Promise<JsonValue> {
    return this.request("GET", "/v1/realtime", { headers: { "sec-websocket-protocol": secWebsocketProtocol } });
  }

  // ---- reservations -------------------------------------------------------

  /** `GET /v1/reservations` - Get reservations data. */
  getReservations(query?: ReservationListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/reservations", { query });
  }

  /** `GET /v1/reservations/{id}` - Get one reservation. */
  getReservation(id: string, query?: ReservationQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/reservations/{id}", { pathParams: { id }, query });
  }

  /** `PATCH /v1/reservations/{id}` - Update an existing reservation. */
  updatereservation(id: string, body: ReservationPatch): Promise<JsonValue> {
    return this.request("PATCH", "/v1/reservations/{id}", { pathParams: { id }, body });
  }

  // ---- tokens -------------------------------------------------------------

  /** `GET /v1/tokens` - List tokens. */
  getTokens(query?: TokenListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/tokens", { query });
  }

  /** `POST /v1/tokens` - Create a new token. */
  postTokens(body: TokenInput): Promise<JsonValue> {
    return this.request("POST", "/v1/tokens", { body });
  }

  /** `DELETE /v1/tokens/{id}` - Delete a token. */
  deleteToken(id: string): Promise<JsonValue> {
    return this.request("DELETE", "/v1/tokens/{id}", { pathParams: { id } });
  }

  /** `GET /v1/tokens/{id}` - Get a single token. */
  getToken(id: string, query?: TokenQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/tokens/{id}", { pathParams: { id }, query });
  }

  /** `PATCH /v1/tokens/{id}` - Update a token. */
  patchToken(id: string, body: TokenInput): Promise<JsonValue> {
    return this.request("PATCH", "/v1/tokens/{id}", { pathParams: { id }, body });
  }

  // ---- transactions -------------------------------------------------------

  /** `GET /v1/transactions` - Get a list of transactions. */
  getTransactions(query?: TransactionListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/transactions", { query });
  }

  /** `GET /v1/transactions/{id}` - Get a specific transaction. */
  getTransaction(id: string, query?: TransactionQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/transactions/{id}", { pathParams: { id }, query });
  }

  /** `GET /v1/transactions/{id}/cost` - Get a transaction's cost. */
  getTransactionCost(id: string): Promise<JsonValue> {
    return this.request("GET", "/v1/transactions/{id}/cost", { pathParams: { id } });
  }

  // ---- vehicles -----------------------------------------------------------

  /** `GET /v1/vehicles` - List all vehicles. */
  getVehicles(query?: VehicleListQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/vehicles", { query });
  }

  /** `GET /v1/vehicles/{id}` - Get a vehicle. */
  getVehicle(id: string, query?: VehicleQuery): Promise<JsonValue> {
    return this.request("GET", "/v1/vehicles/{id}", { pathParams: { id }, query });
  }

  /** `GET /v1/vehicles/{id}/battery` - Get a vehicle's battery. */
  getVehicleBattery(id: string): Promise<JsonValue> {
    return this.request("GET", "/v1/vehicles/{id}/battery", { pathParams: { id } });
  }

  /** `GET /v1/vehicles/{id}/charge` - Get a vehicle's charge. */
  getVehicleCharge(id: string): Promise<JsonValue> {
    return this.request("GET", "/v1/vehicles/{id}/charge", { pathParams: { id } });
  }

  /** `POST /v1/vehicles/{id}/charge` - Change charge. */
  postCharge(id: string, body: VehicleChargeInput): Promise<JsonValue> {
    return this.request("POST", "/v1/vehicles/{id}/charge", { pathParams: { id }, body });
  }

  /** `GET /v1/vehicles/{id}/location` - Get a vehicle's location. */
  getVehicleLocation(id: string): Promise<JsonValue> {
    return this.request("GET", "/v1/vehicles/{id}/location", { pathParams: { id } });
  }

  /** `GET /v1/vehicles/{id}/odometer` - Get a vehicle's odometer. */
  getVehicleOdometer(id: string): Promise<JsonValue> {
    return this.request("GET", "/v1/vehicles/{id}/odometer", { pathParams: { id } });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/chargestations", operationId: "getChargeStations" },
  { method: "POST", path: "/v1/chargestations", operationId: "postChargeStations" },
  { method: "DELETE", path: "/v1/chargestations/{id}", operationId: "deleteChargeStation" },
  { method: "GET", path: "/v1/chargestations/{id}", operationId: "getChargeStation" },
  { method: "PATCH", path: "/v1/chargestations/{id}", operationId: "patchChargeStation" },
  { method: "GET", path: "/v1/chargestations/{id}/connectors", operationId: "getChargeStationConnectors" },
  { method: "GET", path: "/v1/commands", operationId: "getCommands" },
  { method: "POST", path: "/v1/commands/cancelreservation", operationId: "cancelreservation" },
  { method: "DELETE", path: "/v1/commands/chargingschedule", operationId: "deletechargingschedule" },
  { method: "POST", path: "/v1/commands/chargingschedule", operationId: "setchargingschedule" },
  { method: "POST", path: "/v1/commands/remotestart", operationId: "remotestart" },
  { method: "POST", path: "/v1/commands/remotestop", operationId: "remotestop" },
  { method: "POST", path: "/v1/commands/reserve", operationId: "reserve" },
  { method: "POST", path: "/v1/commands/reset", operationId: "reset" },
  { method: "POST", path: "/v1/commands/unlockconnector", operationId: "unlockconnector" },
  { method: "GET", path: "/v1/commands/{id}/variables", operationId: "getVariables" },
  { method: "PATCH", path: "/v1/commands/{id}/variables", operationId: "patchChargeStationVariable" },
  { method: "GET", path: "/v1/configurations", operationId: "getConfigurations" },
  { method: "POST", path: "/v1/configurations", operationId: "postConfigurations" },
  { method: "GET", path: "/v1/configurations/{id}", operationId: "getConfiguration" },
  { method: "GET", path: "/v1/connectors", operationId: "getConnectors" },
  { method: "POST", path: "/v1/connectors", operationId: "postConnectors" },
  { method: "DELETE", path: "/v1/connectors/{id}", operationId: "deleteConnector" },
  { method: "GET", path: "/v1/connectors/{id}", operationId: "getConnector" },
  { method: "PATCH", path: "/v1/connectors/{id}", operationId: "patchConnector" },
  { method: "GET", path: "/v1/drivers", operationId: "getDrivers" },
  { method: "POST", path: "/v1/drivers", operationId: "postDrivers" },
  { method: "DELETE", path: "/v1/drivers/{id}", operationId: "deleteDriver" },
  { method: "GET", path: "/v1/drivers/{id}", operationId: "getDriver" },
  { method: "PATCH", path: "/v1/drivers/{id}", operationId: "patchDriver" },
  { method: "DELETE", path: "/v1/location/{id}", operationId: "deleteLocation" },
  { method: "GET", path: "/v1/location/{id}", operationId: "getLocation" },
  { method: "PATCH", path: "/v1/location/{id}", operationId: "patchLocation" },
  { method: "GET", path: "/v1/locations", operationId: "getLocations" },
  { method: "POST", path: "/v1/locations", operationId: "postLocations" },
  { method: "GET", path: "/v1/organizations", operationId: "getOrganizations" },
  { method: "GET", path: "/v1/organizations/{id}", operationId: "getOrganization" },
  { method: "PATCH", path: "/v1/organizations/{id}", operationId: "patchOrganization" },
  { method: "GET", path: "/v1/realtime", operationId: "getRealtime" },
  { method: "GET", path: "/v1/reservations", operationId: "getReservations" },
  { method: "GET", path: "/v1/reservations/{id}", operationId: "getReservation" },
  { method: "PATCH", path: "/v1/reservations/{id}", operationId: "updatereservation" },
  { method: "GET", path: "/v1/tokens", operationId: "getTokens" },
  { method: "POST", path: "/v1/tokens", operationId: "postTokens" },
  { method: "DELETE", path: "/v1/tokens/{id}", operationId: "deleteToken" },
  { method: "GET", path: "/v1/tokens/{id}", operationId: "getToken" },
  { method: "PATCH", path: "/v1/tokens/{id}", operationId: "patchToken" },
  { method: "GET", path: "/v1/transactions", operationId: "getTransactions" },
  { method: "GET", path: "/v1/transactions/{id}", operationId: "getTransaction" },
  { method: "GET", path: "/v1/transactions/{id}/cost", operationId: "getTransactionCost" },
  { method: "GET", path: "/v1/vehicles", operationId: "getVehicles" },
  { method: "GET", path: "/v1/vehicles/{id}", operationId: "getVehicle" },
  { method: "GET", path: "/v1/vehicles/{id}/battery", operationId: "getVehicleBattery" },
  { method: "GET", path: "/v1/vehicles/{id}/charge", operationId: "getVehicleCharge" },
  { method: "POST", path: "/v1/vehicles/{id}/charge", operationId: "postCharge" },
  { method: "GET", path: "/v1/vehicles/{id}/location", operationId: "getVehicleLocation" },
  { method: "GET", path: "/v1/vehicles/{id}/odometer", operationId: "getVehicleOdometer" },
];
