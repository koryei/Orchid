/**
 * Zero-dependency TypeScript SDK for the eDRV API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} declares 100% of the operations in
 * `specs/valid/apisguru-apis-edrv.io-v1-openapi.json`.
 *
 * Every operation is driven by one compact route table: `METHOD path
 * operationId` per entry, with the shared `/v1` prefix stored once. The table
 * generates both the typed client methods and the endpoint manifest, so a path
 * or method name is stored exactly once.
 *
 * Argument roles are inferred instead of stored: a string argument is the path
 * id, an object argument is the query bag on `GET` and the JSON body otherwise.
 *
 * Resilience model:
 * - `429` honours `Retry-After` (delta seconds or HTTP-date) and falls back to
 *   exponential backoff when the header is absent.
 * - `502`/`503`/`504` and transport failures are retried with exponential backoff.
 * - Every attempt is bounded by an `AbortController` timeout.
 * - Token acquisition is single-flight: concurrent requests share one refresh.
 *
 * Hardening model:
 * - Path parameters are decoded before the traversal check, so `%2e%2e`,
 *   `%2f` and double-encoded variants cannot escape the route.
 * - Header names and values reject CR/LF and other control characters.
 * - The base URL must not carry credentials or an opaque path that could
 *   redirect the request to another origin.
 * - Parsed JSON never materialises `__proto__` / `constructor` / `prototype`
 *   keys, and query keys with those names are dropped.
 * - Error messages are redacted: no bearer token, userinfo or query string.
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

/** Query parameters for connector listings. */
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
  retryAfterMs?: number;

  constructor(
    message: string,
    readonly status: number,
    readonly body: JsonValue
  ) {
    super(message);
  }
}

/** Error thrown when a single attempt exceeds the configured timeout. */
export class EdrvTimeoutError extends Error {
  constructor(readonly timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
  }
}

/** Error thrown when the caller aborts a request. */
export class EdrvAbortError extends Error {}

/** Error thrown when the transport itself fails (DNS, socket reset, offline). */
export class EdrvNetworkError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
  }
}

/** Error thrown when a successful response body is not valid JSON. */
export class EdrvParseError extends Error {
  constructor(
    readonly status: number,
    readonly body: string
  ) {
    super(`Malformed JSON response body (HTTP ${status})`);
  }
}

const RETRYABLE = [429, 502, 503, 504];
const BASE_URL = "https://api.edrv.io";

/** Object keys that must never be materialised from untrusted input. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 header field-name token characters. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters, including CR and LF, that enable header splitting. */
const CONTROL = /[\u0000-\u001f\u007f]/;

/**
 * Validates a header pair before it reaches `Headers`. Names must be RFC 7230
 * tokens; values must not contain CR, LF or any other control character.
 * The offending value is never echoed into the error message.
 */
function header(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing to send a header whose name contains invalid characters");
  }
  if (CONTROL.test(value)) {
    throw new Error(`Refusing to send ${name} containing CR or LF or another control character`);
  }
  return value;
}

/** Every decoding of a path parameter, so encoded traversal cannot slip through. */
function decodedForms(raw: string): string[] {
  const forms = [raw];
  let current = raw;
  for (let i = 0; i < 3; i++) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return forms;
    }
    if (next === current) {
      return forms;
    }
    forms.push(next);
    current = next;
  }
  return forms;
}

/**
 * Encodes one path segment, rejecting traversal, separators, query/fragment
 * delimiters and control characters in the raw value or in any decoded form.
 */
function segment(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  for (const form of decodedForms(raw)) {
    if (CONTROL.test(form) || form.includes("..") || /[/\\?#]/.test(form)) {
      throw new Error("Unsafe path parameter");
    }
  }
  return encodeURIComponent(raw);
}

/** Strips userinfo, query string and fragment before a URL reaches a message. */
function redact(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return "<invalid url>";
  }
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal), and any base URL
 * that carries credentials or a query string.
 */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: RequestOptions["pathParams"], query?: Query): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.search.length > 0 || base.hash.length > 0) {
    throw new Error("Base URL must not carry a query string or fragment");
  }
  if (!pathTemplate.startsWith("/")) {
    throw new Error("Path template must be absolute");
  }
  const relative = pathTemplate.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return segment(String(value));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/** JSON parse that drops prototype-mutating keys instead of materialising them. */
function safeParse(text: string): JsonValue {
  return JSON.parse(text, (key: string, value: unknown) => (FORBIDDEN_KEYS.has(key) ? undefined : value)) as JsonValue;
}

/** Parses a JSON body, falling back to raw text for non-JSON content types. */
function parseBody(text: string, status: number, contentType: string, ok: boolean): JsonValue {
  if (text.trim().length === 0) {
    return null;
  }
  try {
    return safeParse(text);
  } catch {
    if (ok && (contentType === "" || contentType.includes("json"))) {
      throw new EdrvParseError(status, text);
    }
    return text;
  }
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
  const seconds = Number(trimmed);
  if (trimmed.length > 0 && Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : undefined;
  }
  const timestamp = Date.parse(trimmed);
  return Number.isNaN(timestamp) || timestamp <= now ? undefined : timestamp - now;
}

/** Abortable sleep used between retry attempts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(done, ms);
    function done(): void {
      signal?.removeEventListener("abort", done);
      resolve();
    }
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
  });
}

/** One row of the route table. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PREFIX = "/v1";

/** Compact route table, `METHOD path operationId` per entry separated by `;`. */
const TABLE = `
GET /chargestations getChargeStations;
POST /chargestations postChargeStations;
DELETE /chargestations/{id} deleteChargeStation;
GET /chargestations/{id} getChargeStation;
PATCH /chargestations/{id} patchChargeStation;
GET /chargestations/{id}/connectors getChargeStationConnectors;
GET /commands getCommands;
POST /commands/cancelreservation cancelreservation;
DELETE /commands/chargingschedule deletechargingschedule;
POST /commands/chargingschedule setchargingschedule;
POST /commands/remotestart remotestart;
POST /commands/remotestop remotestop;
POST /commands/reserve reserve;
POST /commands/reset reset;
POST /commands/unlockconnector unlockconnector;
GET /commands/{id}/variables getVariables;
PATCH /commands/{id}/variables patchChargeStationVariable;
GET /configurations getConfigurations;
POST /configurations postConfigurations;
GET /configurations/{id} getConfiguration;
GET /connectors getConnectors;
POST /connectors postConnectors;
DELETE /connectors/{id} deleteConnector;
GET /connectors/{id} getConnector;
PATCH /connectors/{id} patchConnector;
GET /drivers getDrivers;
POST /drivers postDrivers;
DELETE /drivers/{id} deleteDriver;
GET /drivers/{id} getDriver;
PATCH /drivers/{id} patchDriver;
DELETE /location/{id} deleteLocation;
GET /location/{id} getLocation;
PATCH /location/{id} patchLocation;
GET /locations getLocations;
POST /locations postLocations;
GET /organizations getOrganizations;
GET /organizations/{id} getOrganization;
PATCH /organizations/{id} patchOrganization;
GET /realtime getRealtime;
GET /reservations getReservations;
GET /reservations/{id} getReservation;
PATCH /reservations/{id} updatereservation;
GET /tokens getTokens;
POST /tokens postTokens;
DELETE /tokens/{id} deleteToken;
GET /tokens/{id} getToken;
PATCH /tokens/{id} patchToken;
GET /transactions getTransactions;
GET /transactions/{id} getTransaction;
GET /transactions/{id}/cost getTransactionCost;
GET /vehicles getVehicles;
GET /vehicles/{id} getVehicle;
GET /vehicles/{id}/battery getVehicleBattery;
GET /vehicles/{id}/charge getVehicleCharge;
POST /vehicles/{id}/charge postCharge;
GET /vehicles/{id}/location getVehicleLocation;
GET /vehicles/{id}/odometer getVehicleOdometer;
`;

/** Parsed route table backing both the client methods and {@link SDK_ENDPOINTS}. */
export const ROUTES: readonly Route[] = TABLE.split(";")
  .map((entry) => entry.trim())
  .filter((entry) => entry.length > 0)
  .map((entry) => {
    const [method = "", tail = "", operationId = ""] = entry.split(" ");
    return { method, path: PREFIX + tail, operationId };
  });

/** Typed operation surface generated from the route table. */
export interface EdrvApi {
  getChargeStations(query?: ChargeStationListQuery): Promise<JsonValue>;
  postChargeStations(body: ChargeStationInput): Promise<JsonValue>;
  deleteChargeStation(id: string): Promise<JsonValue>;
  getChargeStation(id: string, query?: ChargeStationQuery): Promise<JsonValue>;
  patchChargeStation(id: string, body: ChargeStationInput): Promise<JsonValue>;
  getChargeStationConnectors(id: string, query?: ConnectorListQuery): Promise<JsonValue>;
  getCommands(query?: CommandListQuery): Promise<JsonValue>;
  cancelreservation(body: CancelReservationInput): Promise<JsonValue>;
  deletechargingschedule(body: ChargingScheduleDeleteInput): Promise<JsonValue>;
  setchargingschedule(body: ChargingScheduleInput): Promise<JsonValue>;
  remotestart(body: RemoteStartInput): Promise<JsonValue>;
  remotestop(body: RemoteStopInput): Promise<JsonValue>;
  reserve(body: ReserveInput): Promise<JsonValue>;
  reset(body: ResetInput): Promise<JsonValue>;
  unlockconnector(body: UnlockConnectorInput): Promise<JsonValue>;
  getVariables(id: string): Promise<JsonValue>;
  patchChargeStationVariable(id: string, body: VariablePatch): Promise<JsonValue>;
  getConfigurations(query?: CommonListQuery): Promise<JsonValue>;
  postConfigurations(body: ConfigurationInput): Promise<JsonValue>;
  getConfiguration(id: string): Promise<JsonValue>;
  getConnectors(query?: ConnectorListQuery): Promise<JsonValue>;
  postConnectors(body: ConnectorInput): Promise<JsonValue>;
  deleteConnector(id: string): Promise<JsonValue>;
  getConnector(id: string, query?: ConnectorListQuery): Promise<JsonValue>;
  patchConnector(id: string, body: ConnectorInput): Promise<JsonValue>;
  getDrivers(query?: DriverListQuery): Promise<JsonValue>;
  postDrivers(body: DriverCreate): Promise<JsonValue>;
  deleteDriver(id: string): Promise<JsonValue>;
  getDriver(id: string, query?: DriverQuery): Promise<JsonValue>;
  patchDriver(id: string, body: DriverPatch): Promise<JsonValue>;
  deleteLocation(id: string): Promise<JsonValue>;
  getLocation(id: string, query?: LocationQuery): Promise<JsonValue>;
  patchLocation(id: string, body: LocationPatch): Promise<JsonValue>;
  getLocations(query?: LocationListQuery): Promise<JsonValue>;
  postLocations(body: LocationCreate): Promise<JsonValue>;
  getOrganizations(query?: OrganizationListQuery): Promise<JsonValue>;
  getOrganization(id: string, query?: OrganizationListQuery): Promise<JsonValue>;
  patchOrganization(id: string, body: OrganizationPatch): Promise<JsonValue>;
  getRealtime(secWebsocketProtocol: string): Promise<JsonValue>;
  getReservations(query?: ReservationListQuery): Promise<JsonValue>;
  getReservation(id: string, query?: ReservationQuery): Promise<JsonValue>;
  updatereservation(id: string, body: ReservationPatch): Promise<JsonValue>;
  getTokens(query?: TokenListQuery): Promise<JsonValue>;
  postTokens(body: TokenInput): Promise<JsonValue>;
  deleteToken(id: string): Promise<JsonValue>;
  getToken(id: string, query?: TokenQuery): Promise<JsonValue>;
  patchToken(id: string, body: TokenInput): Promise<JsonValue>;
  getTransactions(query?: TransactionListQuery): Promise<JsonValue>;
  getTransaction(id: string, query?: TransactionQuery): Promise<JsonValue>;
  getTransactionCost(id: string): Promise<JsonValue>;
  getVehicles(query?: VehicleListQuery): Promise<JsonValue>;
  getVehicle(id: string, query?: VehicleQuery): Promise<JsonValue>;
  getVehicleBattery(id: string): Promise<JsonValue>;
  getVehicleCharge(id: string): Promise<JsonValue>;
  postCharge(id: string, body: VehicleChargeInput): Promise<JsonValue>;
  getVehicleLocation(id: string): Promise<JsonValue>;
  getVehicleOdometer(id: string): Promise<JsonValue>;
}

/** Typed client for the eDRV API v1. */
export class EdrvClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly supplier?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly timeoutMs: number;
  private flight: Promise<string | undefined> | null = null;

  constructor(options: EdrvClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.token = options.token;
    this.supplier = options.getToken;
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
    if (this.token !== undefined || !this.supplier) {
      return this.token;
    }
    if (force) {
      this.flight = null;
    }
    if (this.flight) {
      return this.flight;
    }
    const flight = Promise.resolve(this.supplier()).finally(() => {
      if (this.flight === flight) {
        this.flight = null;
      }
    });
    this.flight = flight;
    return flight;
  }

  /** Low-level JSON transport with retries, timeouts, abort support and 401 re-auth. */
  async request<T = JsonValue>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        const api = err instanceof EdrvApiError;
        const retryable = api ? RETRYABLE.includes(err.status) : err instanceof EdrvTimeoutError || err instanceof EdrvNetworkError;
        const reauth = api && err.status === 401 && this.token === undefined && this.supplier !== undefined;
        if (opts.signal?.aborted || attempt >= this.maxRetries || !(retryable || reauth)) {
          throw err;
        }
        if (reauth) {
          this.resolveToken(true);
          continue;
        }
        const hinted = api && err.retryAfterMs !== undefined ? err.retryAfterMs : Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
        await sleep(hinted, opts.signal);
      }
    }
  }

  /**
   * Maps positional arguments onto {@link RequestOptions} and dispatches.
   * A string argument is the path id (or the realtime subprotocol header), a
   * trailing object is the query bag on `GET` and the JSON body otherwise.
   */
  dispatch(route: Route, args: readonly unknown[]): Promise<JsonValue> {
    const opts: RequestOptions = {};
    const [first, second] = args;
    if (typeof first === "string") {
      if (route.path.includes("{")) {
        opts.pathParams = { id: first };
      } else {
        opts.headers = { "sec-websocket-protocol": first };
      }
    } else if (first !== undefined) {
      if (route.method === "GET") {
        opts.query = first as Query;
      } else {
        opts.body = first;
      }
    }
    if (typeof second === "object" && second !== null) {
      if (route.method === "GET") {
        opts.query = second as Query;
      } else {
        opts.body = second;
      }
    }
    return this.request(route.method, route.path, opts);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of [...Object.entries(this.headers), ...Object.entries(opts.headers ?? {})]) {
      headers.set(key, header(key, value));
    }
    const bearer = await this.resolveToken();
    if (bearer) {
      headers.set("Authorization", header("Authorization", `Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (typeof opts.body === "string") {
      payload = opts.body;
    } else if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const signal = opts.signal;
    if (signal?.aborted) {
      throw new EdrvAbortError("Request aborted before it was sent");
    }
    const controller = new AbortController();
    const forward = (): void => controller.abort();
    signal?.addEventListener("abort", forward, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      if (response.ok) {
        return parseBody(text, response.status, response.headers.get("content-type") ?? "", true) as T;
      }
      const error = new EdrvApiError(
        `HTTP ${response.status} for ${method} ${redact(url)}`,
        response.status,
        parseBody(text, response.status, "", false)
      );
      const hint = parseRetryAfter(response.headers.get("Retry-After"));
      if (RETRYABLE.includes(response.status) && hint !== undefined) {
        error.retryAfterMs = Math.min(hint, this.maxRetryAfterMs);
      }
      throw error;
    } catch (err) {
      if (timedOut) {
        throw new EdrvTimeoutError(this.timeoutMs);
      }
      if (signal?.aborted) {
        throw new EdrvAbortError("Request aborted by caller");
      }
      if (err instanceof EdrvApiError || err instanceof EdrvParseError) {
        throw err;
      }
      if (err instanceof Error && err.name === "AbortError") {
        throw new EdrvAbortError("Request aborted by the transport");
      }
      throw new EdrvNetworkError(`Network request failed: ${method} ${redact(url)}`, err);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forward);
    }
  }
}

/** The route-table operations are attached to the class instance type. */
export interface EdrvClient extends EdrvApi {}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(({ method, path, operationId }) => ({ method, path, operationId }));

const methods = EdrvClient.prototype as unknown as Record<string, (this: EdrvClient, ...args: unknown[]) => Promise<JsonValue>>;
for (const route of ROUTES) {
  methods[route.operationId] = function (this: EdrvClient, ...args: unknown[]): Promise<JsonValue> {
    return this.dispatch(route, args);
  };
}
