/**
 * Zero-dependency TypeScript SDK for the eDRV API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} declares 100% of the operations in
 * `specs/valid/apisguru-apis-edrv.io-v1-openapi.json`.
 *
 * Every operation is driven by one compact route table: the table generates
 * both the typed client methods and the endpoint manifest, so a path or method
 * name is stored exactly once.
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

/**
 * One row of the route table: the HTTP method, the templated path, the
 * positional argument shape and the exported operation id.
 */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly kind: string;
  readonly operationId: string;
}

/**
 * Compact route table, `METHOD path argKind operationId` per entry separated by
 * `;`. `argKind` lists the positional arguments in order: `i` path id,
 * `q` query object, `b` JSON body, `h` header value.
 */
const ROUTE_TABLE = `
GET /v1/chargestations q getChargeStations;
POST /v1/chargestations b postChargeStations;
DELETE /v1/chargestations/{id} i deleteChargeStation;
GET /v1/chargestations/{id} iq getChargeStation;
PATCH /v1/chargestations/{id} ib patchChargeStation;
GET /v1/chargestations/{id}/connectors iq getChargeStationConnectors;
GET /v1/commands q getCommands;
POST /v1/commands/cancelreservation b cancelreservation;
DELETE /v1/commands/chargingschedule b deletechargingschedule;
POST /v1/commands/chargingschedule b setchargingschedule;
POST /v1/commands/remotestart b remotestart;
POST /v1/commands/remotestop b remotestop;
POST /v1/commands/reserve b reserve;
POST /v1/commands/reset b reset;
POST /v1/commands/unlockconnector b unlockconnector;
GET /v1/commands/{id}/variables i getVariables;
PATCH /v1/commands/{id}/variables ib patchChargeStationVariable;
GET /v1/configurations q getConfigurations;
POST /v1/configurations b postConfigurations;
GET /v1/configurations/{id} i getConfiguration;
GET /v1/connectors q getConnectors;
POST /v1/connectors b postConnectors;
DELETE /v1/connectors/{id} i deleteConnector;
GET /v1/connectors/{id} iq getConnector;
PATCH /v1/connectors/{id} ib patchConnector;
GET /v1/drivers q getDrivers;
POST /v1/drivers b postDrivers;
DELETE /v1/drivers/{id} i deleteDriver;
GET /v1/drivers/{id} iq getDriver;
PATCH /v1/drivers/{id} ib patchDriver;
DELETE /v1/location/{id} i deleteLocation;
GET /v1/location/{id} iq getLocation;
PATCH /v1/location/{id} ib patchLocation;
GET /v1/locations q getLocations;
POST /v1/locations b postLocations;
GET /v1/organizations q getOrganizations;
GET /v1/organizations/{id} iq getOrganization;
PATCH /v1/organizations/{id} ib patchOrganization;
GET /v1/realtime h getRealtime;
GET /v1/reservations q getReservations;
GET /v1/reservations/{id} iq getReservation;
PATCH /v1/reservations/{id} ib updatereservation;
GET /v1/tokens q getTokens;
POST /v1/tokens b postTokens;
DELETE /v1/tokens/{id} i deleteToken;
GET /v1/tokens/{id} iq getToken;
PATCH /v1/tokens/{id} ib patchToken;
GET /v1/transactions q getTransactions;
GET /v1/transactions/{id} iq getTransaction;
GET /v1/transactions/{id}/cost i getTransactionCost;
GET /v1/vehicles q getVehicles;
GET /v1/vehicles/{id} iq getVehicle;
GET /v1/vehicles/{id}/battery i getVehicleBattery;
GET /v1/vehicles/{id}/charge i getVehicleCharge;
POST /v1/vehicles/{id}/charge ib postCharge;
GET /v1/vehicles/{id}/location i getVehicleLocation;
GET /v1/vehicles/{id}/odometer i getVehicleOdometer;
`;

/** Parsed route table backing both the client methods and {@link SDK_ENDPOINTS}. */
export const ROUTES: readonly Route[] = ROUTE_TABLE.split(";")
  .map((entry) => entry.trim())
  .filter((entry) => entry.length > 0)
  .map((entry) => {
    const [method, path, kind, operationId] = entry.split(" ") as [string, string, string, string];
    return { method, path, kind, operationId };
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

  /**
   * Maps positional arguments onto {@link RequestOptions} according to the
   * route's argument shape and dispatches the request.
   */
  dispatch(route: Route, args: readonly unknown[]): Promise<JsonValue> {
    const opts: RequestOptions = {};
    for (let index = 0; index < route.kind.length; index++) {
      const role = route.kind[index];
      const value = args[index];
      if (role === "i") {
        opts.pathParams = { id: String(value) };
      } else if (role === "q") {
        opts.query = value as Query | undefined;
      } else if (role === "b") {
        opts.body = value;
      } else {
        opts.headers = { "sec-websocket-protocol": String(value) };
      }
    }
    return this.request(route.method, route.path, opts);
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
}

/** The route-table operations are attached to the class instance type. */
export interface EdrvClient extends EdrvApi {}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map((route) => ({
  method: route.method,
  path: route.path,
  operationId: route.operationId,
}));

const instanceMethods = EdrvClient.prototype as unknown as Record<string, (this: EdrvClient, ...args: unknown[]) => Promise<JsonValue>>;
for (const route of ROUTES) {
  instanceMethods[route.operationId] = function (this: EdrvClient, ...args: unknown[]): Promise<JsonValue> {
    return this.dispatch(route, args);
  };
}
