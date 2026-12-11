/**
 * Zero-dependency TypeScript SDK for the IoE² IoT API
 * (`apisguru-apis-ijenko.net-3.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every operation is declared once in `ROWS`. That single table feeds the
 * exported `SDK_ENDPOINTS` manifest, the typed convenience methods and the
 * request dispatch, so verbs, paths and operation ids never repeat.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Metadata bags are free-form JSON objects keyed by tag-like names. */
export type Metadata = Record<string, unknown>;

/** Resource reference embedded in created/error payloads. */
export interface ResourceRef {
  readonly id: string;
  readonly entity: string;
  readonly href: string;
}

/** Error envelope returned by the API (400/403/404/410 and `default`). */
export interface DefaultError {
  readonly code: number;
  readonly message: string;
}

/** Access + refresh token pair returned by `/auth/*`. */
export interface AuthTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly accessTokenExpires: string;
  readonly refreshTokenExpires: string;
}

/** Login payload for `POST /auth/login`. */
export interface AuthLogin {
  readonly login: string;
  readonly password: string;
  readonly appId: string;
  readonly ttl?: number;
}

/** Refresh payload for `POST /auth/refresh`. */
export interface AuthRefresh {
  readonly refreshToken: string;
  readonly appId: string;
}

/** Password reset payload for `POST /auth/reset-password`. */
export interface AuthResetPassword {
  readonly appId: string;
  readonly email?: string;
  readonly login?: string;
}

/** Password change payload for `POST /account/change-password`. */
export interface AuthChangePassword {
  readonly oldPassword: string;
  readonly newPassword: string;
}

/** A Place summary. */
export interface PlaceItem {
  readonly id: string;
  readonly name: string;
}

/** A Place resource. */
export interface Place {
  readonly account?: string;
  readonly country?: string;
  readonly metadata?: Metadata;
  readonly name?: string;
  readonly timeZone?: string;
  readonly zipCode?: string;
}

/** Creation payload for a Place. */
export interface PlaceNew {
  readonly name: string;
  readonly zipCode: string;
  readonly country: string;
  readonly timeZone: string;
  readonly metadata?: Metadata;
}

/** Patch payload for a Place. */
export interface PlacePatch {
  readonly country?: string;
  readonly name?: string;
  readonly timeZone?: string;
  readonly zipCode?: string;
}

/** A User summary. */
export interface UserItem {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly locale: string;
  readonly canLogin?: boolean;
  readonly metadata?: Metadata;
  readonly phoneNumber?: string;
}

/** A User resource. */
export interface User {
  readonly account?: string;
  readonly canLogin?: boolean;
  readonly email?: string;
  readonly locale?: string;
  readonly metadata?: Metadata;
  readonly name?: string;
  readonly phoneNumber?: string;
}

/** The authenticated user. */
export interface UserMe {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly locale: string;
  readonly login?: string;
  readonly metadata?: Metadata;
  readonly phoneNumber?: string;
}

/** Creation payload for a User. */
export interface UserNew {
  readonly email: string;
  readonly name: string;
  readonly locale: string;
  readonly metadata?: Metadata;
  readonly phoneNumber?: string;
}

/** Patch payload for a User. */
export interface UserPatch {
  readonly email?: string;
  readonly locale?: string;
  readonly name?: string;
  readonly phoneNumber?: string;
}

/** Patch payload for the authenticated user. */
export interface UserMePatch {
  readonly locale?: string;
}

/** A token usable against the API. */
export interface UserTokenItem {
  readonly id: string;
  readonly appName: string;
  readonly user: UserItem;
  readonly lastUse?: string;
  readonly places?: readonly PlaceItem[];
  readonly refreshTokenExpires?: string;
  readonly self?: boolean;
}

/** Metadata patch operations. */
export interface MetadataPatch {
  readonly add?: Metadata;
  readonly remove?: readonly string[];
}

/** Tags patch operations. */
export interface TagsPatch {
  readonly add?: readonly string[];
  readonly remove?: readonly string[];
}

/** A Device resource. */
export interface Device {
  readonly place?: string;
  readonly class?: string;
  readonly address?: string;
  readonly isOnline?: boolean;
  readonly functionalities?: readonly FunctionalityItem[];
  readonly tags?: readonly string[];
  readonly metadata?: Metadata;
  readonly manufacturer?: string;
  readonly model?: string;
  readonly name?: string;
  readonly protocol?: string;
  readonly attributes?: Record<string, Record<string, unknown>>;
}

/** A Device summary. */
export interface DeviceItem {
  readonly id: string;
  readonly place: string;
  readonly class: string;
  readonly address: string;
  readonly isOnline: boolean;
  readonly tags: readonly string[];
  readonly metadata?: Metadata;
  readonly name?: string;
}

/** Patch payload for a Device. */
export interface DevicePatch {
  readonly name?: string;
}

/** A Functionality resource. */
export interface Functionality {
  readonly class?: string;
  readonly endpoint?: number;
  readonly device?: string;
  readonly attributes?: readonly string[];
  readonly actions?: readonly string[];
  readonly metadata?: Metadata;
  readonly name?: string;
  readonly tags?: readonly string[];
}

/** A Functionality summary. */
export interface FunctionalityItem {
  readonly id: string;
  readonly device: string;
  readonly class: string;
  readonly endpoint: number;
  readonly metadata?: Metadata;
  readonly name?: string;
  readonly tags?: readonly string[];
}

/** Creation payload for a Functionality. */
export interface FunctionalityNew {
  readonly class: string;
  readonly endpoint: number;
  readonly metadata?: Metadata;
  readonly name?: string;
  readonly tags?: readonly string[];
}

/** Patch payload for a Functionality. */
export interface FunctionalityPatch {
  readonly name?: string;
}

/** A single attribute value with its timestamp. */
export interface AttributeValue {
  readonly value: unknown;
  readonly when: string;
}

/** Attribute histories keyed by attribute id. */
export type AttributesValues = Record<string, readonly AttributeValue[]>;

/** Arguments passed to an action. */
export type ActionArgs = readonly unknown[];

/** Result of an action on one Functionality. */
export interface ActionResult {
  readonly status: number;
  readonly functionality?: string;
  readonly result?: readonly unknown[];
}

/** Result of an action across several Functionalities. */
export type ActionMultiResult = readonly ActionResult[];

/** A Notification resource. */
export interface Notification {
  readonly name: string;
  readonly place?: string;
  readonly data?: Record<string, unknown>;
  readonly metadata?: Metadata;
  readonly routing?: string;
}

/** A Notification summary. */
export interface NotificationItem {
  readonly id: string;
  readonly name: string;
  readonly metadata?: Metadata;
}

/** Creation payload for a Notification. */
export interface NotificationNew {
  readonly name: string;
  readonly data?: Record<string, unknown>;
  readonly metadata?: Metadata;
  readonly routing?: string;
}

/** Patch payload for a Notification. */
export interface NotificationPatch {
  readonly data?: Record<string, unknown>;
  readonly name?: string;
  readonly routing?: string;
}

/** A Program resource. */
export interface Program {
  readonly name: string;
  readonly enabled: boolean;
  readonly code: unknown;
  readonly metadata?: Metadata;
  readonly place?: string;
}

/** A Program summary. */
export interface ProgramItem {
  readonly id: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly metadata?: Metadata;
}

/** Creation payload for a Program. */
export interface ProgramNew {
  readonly name: string;
  readonly code: unknown;
  readonly enabled?: boolean;
  readonly metadata?: Metadata;
}

/** Patch payload for a Program. */
export interface ProgramPatch {
  readonly code?: unknown;
  readonly enabled?: boolean;
  readonly name?: string;
}

/** One Program execution record. */
export interface ProgramLog {
  readonly when: string;
  readonly actions?: readonly ActionResult[];
  readonly errors?: readonly string[];
  readonly notifications?: readonly string[];
}

/** A Bus summary. */
export interface BusItem {
  readonly id: string;
  readonly functionality: string;
  readonly protocol: string;
}

/** Pairing window state of a Bus. */
export interface BusPairing {
  readonly enabled: boolean;
  readonly duration?: number;
}

/** A Functionality attached to an electricity flow. */
export interface ElectricityFunctionality {
  readonly id: string;
  readonly class: string;
}

/** One term of a virtual electricity flow formula. */
export interface ElectricityFlowFunctionality {
  readonly id: string;
  readonly class: string;
  readonly flow: string;
  readonly factor: number;
}

/** Mapping of virtual flows to their formula terms. */
export interface ElectricityVirtualFlows {
  readonly battery_charge?: readonly ElectricityFlowFunctionality[];
  readonly battery_discharge?: readonly ElectricityFlowFunctionality[];
  readonly battery_grid?: readonly ElectricityFlowFunctionality[];
  readonly elec_drawn?: readonly ElectricityFlowFunctionality[];
  readonly elec_feed_in?: readonly ElectricityFlowFunctionality[];
  readonly elec_from_household?: readonly ElectricityFlowFunctionality[];
  readonly elec_local?: readonly ElectricityFlowFunctionality[];
  readonly elec_to_pv?: readonly ElectricityFlowFunctionality[];
  readonly elec_total_gen?: readonly ElectricityFlowFunctionality[];
  readonly elec_total_usage?: readonly ElectricityFlowFunctionality[];
  readonly elec_usage?: readonly ElectricityFlowFunctionality[];
}

/** Resolved virtual electricity flows. */
export interface ElectricityFlows {
  readonly code: number;
  readonly flows?: ElectricityVirtualFlows;
  readonly message?: string;
  readonly missing?: Record<string, boolean>;
}

/** Concrete functionality attachments per flow. */
export interface ElectricityFlowsSetup {
  readonly battery_charge?: readonly ElectricityFunctionality[];
  readonly battery_discharge?: readonly ElectricityFunctionality[];
  readonly battery_grid?: readonly ElectricityFunctionality[];
  readonly elec_drawn?: readonly ElectricityFunctionality[];
  readonly elec_feed_in?: readonly ElectricityFunctionality[];
  readonly elec_from_household?: readonly ElectricityFunctionality[];
  readonly elec_local?: readonly ElectricityFunctionality[];
  readonly elec_to_pv?: readonly ElectricityFunctionality[];
  readonly elec_total_gen?: readonly ElectricityFunctionality[];
  readonly elec_total_usage?: readonly ElectricityFunctionality[];
  readonly elec_usage?: readonly ElectricityFunctionality[];
}

/** Autonomy computation over a time span. */
export interface ElectricityAutonomy {
  readonly code: number;
  readonly autonomy?: number;
  readonly from?: string;
  readonly to?: string;
  readonly message?: string;
}

/** Self-consumption computation over a time span. */
export interface ElectricitySelfConsumption {
  readonly code: number;
  readonly selfConsumption?: number;
  readonly from?: string;
  readonly to?: string;
  readonly message?: string;
}

/** Names of the electricity flows understood by the API. */
export const ELECTRICITY_FLOWS = [
  "battery_charge",
  "battery_discharge",
  "battery_grid",
  "elec_total_gen",
  "elec_total_usage",
  "elec_feed_in",
  "elec_drawn",
  "elec_local",
  "elec_from_household",
  "elec_to_pv",
  "elec_usage",
] as const;

/** A known electricity flow name. */
export type ElectricityFlowName = (typeof ELECTRICITY_FLOWS)[number];

/** Time span granularity accepted by the electricity endpoints. */
export type Span = "H" | "D" | "Wmo" | "Wsu" | "M" | "Y";

/** Parameters accepted by {@link OrchidClient.request}. */
export interface RequestParams {
  readonly path?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token sent in the `Access-Token` header (or `token` query). */
  accessToken?: string;
  /** Send the token as a `token` query parameter instead of a header. */
  tokenInQuery?: boolean;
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
  readonly signal?: AbortSignal;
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

/**
 * `[operationId, method, path, methodName]` for every operation of the
 * OpenAPI document: the manifest, the dispatch and the typed methods all
 * come from this single table.
 */
const ROWS: readonly (readonly [string, string, string, string])[] = [
  ["Account.changePassword", "POST", "/account/change-password", "changePassword"],
  ["Account.places", "GET", "/account/places", "accountPlaces"],
  ["Account.newPlace", "POST", "/account/places", "accountNewPlace"],
  ["Account.tokens", "GET", "/account/tokens", "accountTokens"],
  ["Account.revokeToken", "DELETE", "/account/tokens/{tokenId}", "revokeToken"],
  ["Account.users", "GET", "/account/users", "accountUsers"],
  ["Account.newUser", "POST", "/account/users", "accountNewUser"],
  ["Account.deleteUser", "DELETE", "/account/users/{userId}", "deleteUser"],
  ["Account.getUser", "GET", "/account/users/{userId}", "getUser"],
  ["Account.patchUser", "PATCH", "/account/users/{userId}", "patchUser"],
  ["User.getMetadata", "GET", "/account/users/{userId}/metadata", "userMetadata"],
  ["User.patchMetadata", "PATCH", "/account/users/{userId}/metadata", "patchUserMetadata"],
  ["AuthAccountLogin", "POST", "/auth/login", "login"],
  ["AuthRefreshToken", "POST", "/auth/refresh", "refresh"],
  ["AuthResetPassword", "POST", "/auth/reset-password", "resetPassword"],
  ["AuthRevokeToken", "POST", "/auth/revoke", "revoke"],
  ["Devices.get", "GET", "/devices/{deviceId}", "device"],
  ["Devices.patch", "PATCH", "/devices/{deviceId}", "patchDevice"],
  ["Device.addFunctionality", "POST", "/devices/{deviceId}/functionalities", "addFunctionality"],
  ["Device.getMetadata", "GET", "/devices/{deviceId}/metadata", "deviceMetadata"],
  ["Device.patchMetadata", "PATCH", "/devices/{deviceId}/metadata", "patchDeviceMetadata"],
  ["Device.run", "POST", "/devices/{deviceId}/run/{action}", "runDeviceAction"],
  ["Device.getTags", "GET", "/devices/{deviceId}/tags", "deviceTags"],
  ["Device.patchTags", "PATCH", "/devices/{deviceId}/tags", "patchDeviceTags"],
  ["Functionalities.get", "GET", "/functionalities/{functionalityId}", "functionality"],
  ["Functionality.patch", "PATCH", "/functionalities/{functionalityId}", "patchFunctionality"],
  ["Functionality.values", "GET", "/functionalities/{functionalityId}/attributes", "attributeValues"],
  ["Functionality.value", "GET", "/functionalities/{functionalityId}/attributes/{attributeName}", "attributeValue"],
  ["Functionality.set", "PUT", "/functionalities/{functionalityId}/attributes/{attributeName}", "setAttribute"],
  ["Functionality.getMetadata", "GET", "/functionalities/{functionalityId}/metadata", "functionalityMetadata"],
  ["Functionality.patchMetadata", "PATCH", "/functionalities/{functionalityId}/metadata", "patchFunctionalityMetadata"],
  ["Functionality.run", "POST", "/functionalities/{functionalityId}/run/{action}", "runFunctionalityAction"],
  ["Functionality.getTags", "GET", "/functionalities/{functionalityId}/tags", "functionalityTags"],
  ["Functionality.patchTags", "PATCH", "/functionalities/{functionalityId}/tags", "patchFunctionalityTags"],
  ["Me.get", "GET", "/me", "me"],
  ["Me.patch", "PATCH", "/me", "patchMe"],
  ["Notification.delete", "DELETE", "/notifications/{notificationId}", "deleteNotification"],
  ["Notifications.get", "GET", "/notifications/{notificationId}", "notification"],
  ["Notification.patch", "PATCH", "/notifications/{notificationId}", "patchNotification"],
  ["Notification.getMetadata", "GET", "/notifications/{notificationId}/metadata", "notificationMetadata"],
  ["Notification.patchMetadata", "PATCH", "/notifications/{notificationId}/metadata", "patchNotificationMetadata"],
  ["Me.places", "GET", "/places", "places"],
  ["Places.get", "GET", "/places/{placeId}", "place"],
  ["Place.patch", "PATCH", "/places/{placeId}", "patchPlace"],
  ["Place.buses", "GET", "/places/{placeId}/buses", "buses"],
  ["Place.pairing", "GET", "/places/{placeId}/buses/{busId}/pairing", "pairing"],
  ["Place.openPairing", "PUT", "/places/{placeId}/buses/{busId}/pairing", "openPairing"],
  ["Place.devices", "GET", "/places/{placeId}/devices", "placeDevices"],
  ["Place.Electricity.autonomy", "GET", "/places/{placeId}/electricity/autonomy", "electricityAutonomy"],
  ["Place.Electricity.getFlows", "GET", "/places/{placeId}/electricity/flows", "electricityFlows"],
  ["Place.Electricity.getFlowsSetup", "GET", "/places/{placeId}/electricity/flows/setup", "electricityFlowsSetup"],
  [
    "Place.Electricity.selfConsumption",
    "GET",
    "/places/{placeId}/electricity/self-consumption",
    "electricitySelfConsumption",
  ],
  ["Place.functionalities", "GET", "/places/{placeId}/functionalities", "placeFunctionalities"],
  ["Place.getMetadata", "GET", "/places/{placeId}/metadata", "placeMetadata"],
  ["Place.patchMetadata", "PATCH", "/places/{placeId}/metadata", "patchPlaceMetadata"],
  ["Place.notifications", "GET", "/places/{placeId}/notifications", "placeNotifications"],
  ["Place.newNotification", "POST", "/places/{placeId}/notifications", "placeNewNotification"],
  ["Place.programs", "GET", "/places/{placeId}/programs", "placePrograms"],
  ["Place.newProgram", "POST", "/places/{placeId}/programs", "placeNewProgram"],
  ["Place.run", "POST", "/places/{placeId}/run/{action}", "runPlaceAction"],
  ["Program.delete", "DELETE", "/programs/{programId}", "deleteProgram"],
  ["Programs.get", "GET", "/programs/{programId}", "program"],
  ["Program.patch", "PATCH", "/programs/{programId}", "patchProgram"],
  ["Program.log", "GET", "/programs/{programId}/log", "programLog"],
  ["Program.getMetadata", "GET", "/programs/{programId}/metadata", "programMetadata"],
  ["Program.patchMetadata", "PATCH", "/programs/{programId}/metadata", "patchProgramMetadata"],
  ["Program.run", "POST", "/programs/{programId}/run", "runProgram"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://ioe2api.ijenko.net";
const RETRYABLE = [429, 502, 503, 504];
const PATH_PARAM = /\{([^}]+)\}/g;
const MAX_RETRY_DELAY_MS = 2_000;

/** Path parameter names of an endpoint path, in order of appearance. */
const pathKeysOf = (path: string): readonly string[] =>
  [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");

function headerValue(value: string): string {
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

function queryValue(value: string | number | boolean | readonly string[]): string {
  return Array.isArray(value) ? value.map(String).join(",") : String(value);
}

/**
 * Parse a `Retry-After` header value (delta-seconds or HTTP-date) into
 * milliseconds. Returns `null` when the header is absent or unparsable.
 */
export function parseRetryAfter(raw: string | null, now: number = Date.now()): number | null {
  const trimmed = raw?.trim() ?? "";
  if (trimmed.length === 0) {
    return null;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds >= 0 ? Math.round(seconds * 1000) : null;
  }
  const at = Date.parse(trimmed);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

/**
 * Typed client for the IoE² IoT API.
 *
 * Every operation is reachable through `request(method, path, params)` and
 * through the typed convenience methods declared on {@link OrchidClient}.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const places = await client.places();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenInQuery: boolean;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.tokenInQuery = options.tokenInQuery ?? false;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const origin = new URL(base).origin;
    const filled = path.replace(PATH_PARAM, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    if (filled.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(base + (filled.startsWith("/") ? filled : `/${filled}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, queryValue(value));
      }
    }
    if (this.tokenInQuery && this.accessToken !== undefined) {
      url.searchParams.set("token", this.accessToken);
    }
    return url;
  }

  /** Perform any operation of the API, resolving path/query/body parameters. */
  async request<T>(method: string, path: string, params: RequestParams = {}): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const { body, signal } = params;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && !this.tokenInQuery) {
          headers.set("Access-Token", headerValue(this.accessToken));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const requested = parseRetryAfter(response.headers.get("Retry-After"));
    const delay = requested !== null && requested > 0 ? requested : this.baseDelayMs * (attempt + 1);
    return Math.min(delay, MAX_RETRY_DELAY_MS);
  }
}

/**
 * Typed convenience methods, one per OpenAPI operation. This declaration is
 * types only (zero runtime cost): the implementations are installed on the
 * prototype from `ROWS` and `ARGS` at module load.
 */
export interface OrchidClient {
  /** `POST /account/change-password` */
  changePassword(body: AuthChangePassword, options?: RequestOptions): Promise<void>;
  /** `GET /account/places` */
  accountPlaces(options?: RequestOptions): Promise<readonly PlaceItem[]>;
  /** `POST /account/places` */
  accountNewPlace(body: PlaceNew, options?: RequestOptions): Promise<Place>;
  /** `GET /account/tokens` */
  accountTokens(options?: RequestOptions): Promise<readonly UserTokenItem[]>;
  /** `DELETE /account/tokens/{tokenId}` */
  revokeToken(tokenId: string, options?: RequestOptions): Promise<void>;
  /** `GET /account/users` */
  accountUsers(
    query?: { embedMetadata?: readonly string[] },
    options?: RequestOptions
  ): Promise<readonly UserItem[]>;
  /** `POST /account/users` */
  accountNewUser(body: UserNew, options?: RequestOptions): Promise<User>;
  /** `DELETE /account/users/{userId}` */
  deleteUser(userId: string, options?: RequestOptions): Promise<void>;
  /** `GET /account/users/{userId}` */
  getUser(userId: string, options?: RequestOptions): Promise<User>;
  /** `PATCH /account/users/{userId}` */
  patchUser(userId: string, body: UserPatch, options?: RequestOptions): Promise<void>;
  /** `GET /account/users/{userId}/metadata` */
  userMetadata(userId: string, options?: RequestOptions): Promise<Metadata>;
  /** `PATCH /account/users/{userId}/metadata` */
  patchUserMetadata(userId: string, body: MetadataPatch, options?: RequestOptions): Promise<Metadata>;
  /** `POST /auth/login` */
  login(body: AuthLogin, options?: RequestOptions): Promise<AuthTokens>;
  /** `POST /auth/refresh` */
  refresh(body: AuthRefresh, options?: RequestOptions): Promise<AuthTokens>;
  /** `POST /auth/reset-password` */
  resetPassword(body: AuthResetPassword, options?: RequestOptions): Promise<void>;
  /** `POST /auth/revoke` */
  revoke(options?: RequestOptions): Promise<void>;
  /** `GET /devices/{deviceId}` */
  device(deviceId: string, options?: RequestOptions): Promise<Device>;
  /** `PATCH /devices/{deviceId}` */
  patchDevice(deviceId: string, body: DevicePatch, options?: RequestOptions): Promise<void>;
  /** `POST /devices/{deviceId}/functionalities` */
  addFunctionality(
    deviceId: string,
    body: FunctionalityNew,
    options?: RequestOptions
  ): Promise<Functionality>;
  /** `GET /devices/{deviceId}/metadata` */
  deviceMetadata(deviceId: string, options?: RequestOptions): Promise<Metadata>;
  /** `PATCH /devices/{deviceId}/metadata` */
  patchDeviceMetadata(deviceId: string, body: MetadataPatch, options?: RequestOptions): Promise<Metadata>;
  /** `POST /devices/{deviceId}/run/{action}` */
  runDeviceAction(
    deviceId: string,
    action: string,
    body: ActionArgs,
    query: { functionalities: string },
    options?: RequestOptions
  ): Promise<ActionMultiResult>;
  /** `GET /devices/{deviceId}/tags` */
  deviceTags(deviceId: string, options?: RequestOptions): Promise<readonly string[]>;
  /** `PATCH /devices/{deviceId}/tags` */
  patchDeviceTags(deviceId: string, body: TagsPatch, options?: RequestOptions): Promise<readonly string[]>;
  /** `GET /functionalities/{functionalityId}` */
  functionality(functionalityId: string, options?: RequestOptions): Promise<Functionality>;
  /** `PATCH /functionalities/{functionalityId}` */
  patchFunctionality(
    functionalityId: string,
    body: FunctionalityPatch,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /functionalities/{functionalityId}/attributes` */
  attributeValues(
    functionalityId: string,
    query?: { names?: readonly string[]; from?: string; to?: string; surround?: boolean },
    options?: RequestOptions
  ): Promise<AttributesValues>;
  /** `GET /functionalities/{functionalityId}/attributes/{attributeName}` */
  attributeValue(
    functionalityId: string,
    attributeName: string,
    options?: RequestOptions
  ): Promise<AttributeValue>;
  /** `PUT /functionalities/{functionalityId}/attributes/{attributeName}` */
  setAttribute(
    functionalityId: string,
    attributeName: string,
    body: unknown,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /functionalities/{functionalityId}/metadata` */
  functionalityMetadata(functionalityId: string, options?: RequestOptions): Promise<Metadata>;
  /** `PATCH /functionalities/{functionalityId}/metadata` */
  patchFunctionalityMetadata(
    functionalityId: string,
    body: MetadataPatch,
    options?: RequestOptions
  ): Promise<Metadata>;
  /** `POST /functionalities/{functionalityId}/run/{action}` */
  runFunctionalityAction(
    functionalityId: string,
    action: string,
    body: ActionArgs,
    options?: RequestOptions
  ): Promise<ActionResult>;
  /** `GET /functionalities/{functionalityId}/tags` */
  functionalityTags(functionalityId: string, options?: RequestOptions): Promise<readonly string[]>;
  /** `PATCH /functionalities/{functionalityId}/tags` */
  patchFunctionalityTags(
    functionalityId: string,
    body: TagsPatch,
    options?: RequestOptions
  ): Promise<readonly string[]>;
  /** `GET /me` */
  me(options?: RequestOptions): Promise<UserMe>;
  /** `PATCH /me` */
  patchMe(body: UserMePatch, options?: RequestOptions): Promise<void>;
  /** `DELETE /notifications/{notificationId}` */
  deleteNotification(notificationId: string, options?: RequestOptions): Promise<void>;
  /** `GET /notifications/{notificationId}` */
  notification(notificationId: string, options?: RequestOptions): Promise<Notification>;
  /** `PATCH /notifications/{notificationId}` */
  patchNotification(
    notificationId: string,
    body: NotificationPatch,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /notifications/{notificationId}/metadata` */
  notificationMetadata(notificationId: string, options?: RequestOptions): Promise<Metadata>;
  /** `PATCH /notifications/{notificationId}/metadata` */
  patchNotificationMetadata(
    notificationId: string,
    body: MetadataPatch,
    options?: RequestOptions
  ): Promise<Metadata>;
  /** `GET /places` */
  places(
    query?: { embedMetadata?: readonly string[] },
    options?: RequestOptions
  ): Promise<readonly PlaceItem[]>;
  /** `GET /places/{placeId}` */
  place(placeId: string, options?: RequestOptions): Promise<Place>;
  /** `PATCH /places/{placeId}` */
  patchPlace(placeId: string, body: PlacePatch, options?: RequestOptions): Promise<void>;
  /** `GET /places/{placeId}/buses` */
  buses(
    placeId: string,
    query?: { withPairing?: boolean },
    options?: RequestOptions
  ): Promise<readonly BusItem[]>;
  /** `GET /places/{placeId}/buses/{busId}/pairing` */
  pairing(placeId: string, busId: string, options?: RequestOptions): Promise<BusPairing>;
  /** `PUT /places/{placeId}/buses/{busId}/pairing` */
  openPairing(
    placeId: string,
    busId: string,
    body: BusPairing,
    options?: RequestOptions
  ): Promise<BusPairing>;
  /** `GET /places/{placeId}/devices` */
  placeDevices(
    placeId: string,
    query?: { devices?: string; embedMetadata?: readonly string[] },
    options?: RequestOptions
  ): Promise<readonly DeviceItem[]>;
  /** `GET /places/{placeId}/electricity/autonomy` */
  electricityAutonomy(
    placeId: string,
    query: { when: string; span: Span },
    options?: RequestOptions
  ): Promise<ElectricityAutonomy>;
  /** `GET /places/{placeId}/electricity/flows` */
  electricityFlows(
    placeId: string,
    query: { flows: readonly ElectricityFlowName[] },
    options?: RequestOptions
  ): Promise<ElectricityFlows>;
  /** `GET /places/{placeId}/electricity/flows/setup` */
  electricityFlowsSetup(placeId: string, options?: RequestOptions): Promise<ElectricityFlowsSetup>;
  /** `GET /places/{placeId}/electricity/self-consumption` */
  electricitySelfConsumption(
    placeId: string,
    query: { when: string; span: Span },
    options?: RequestOptions
  ): Promise<ElectricitySelfConsumption>;
  /** `GET /places/{placeId}/functionalities` */
  placeFunctionalities(
    placeId: string,
    query?: { devices?: string; functionalities?: string; embedMetadata?: readonly string[] },
    options?: RequestOptions
  ): Promise<readonly FunctionalityItem[]>;
  /** `GET /places/{placeId}/metadata` */
  placeMetadata(placeId: string, options?: RequestOptions): Promise<Metadata>;
  /** `PATCH /places/{placeId}/metadata` */
  patchPlaceMetadata(placeId: string, body: MetadataPatch, options?: RequestOptions): Promise<Metadata>;
  /** `GET /places/{placeId}/notifications` */
  placeNotifications(
    placeId: string,
    query?: { embedMetadata?: readonly string[] },
    options?: RequestOptions
  ): Promise<readonly NotificationItem[]>;
  /** `POST /places/{placeId}/notifications` */
  placeNewNotification(
    placeId: string,
    body: NotificationNew,
    options?: RequestOptions
  ): Promise<Notification>;
  /** `GET /places/{placeId}/programs` */
  placePrograms(
    placeId: string,
    query?: { embedMetadata?: readonly string[] },
    options?: RequestOptions
  ): Promise<readonly ProgramItem[]>;
  /** `POST /places/{placeId}/programs` */
  placeNewProgram(placeId: string, body: ProgramNew, options?: RequestOptions): Promise<Program>;
  /** `POST /places/{placeId}/run/{action}` */
  runPlaceAction(
    placeId: string,
    action: string,
    body: ActionArgs,
    query: { devices: string; functionalities: string },
    options?: RequestOptions
  ): Promise<ActionMultiResult>;
  /** `DELETE /programs/{programId}` */
  deleteProgram(programId: string, options?: RequestOptions): Promise<void>;
  /** `GET /programs/{programId}` */
  program(programId: string, options?: RequestOptions): Promise<Program>;
  /** `PATCH /programs/{programId}` */
  patchProgram(programId: string, body: ProgramPatch, options?: RequestOptions): Promise<void>;
  /** `GET /programs/{programId}/log` */
  programLog(
    programId: string,
    query: { from: string; to?: string },
    options?: RequestOptions
  ): Promise<readonly ProgramLog[]>;
  /** `GET /programs/{programId}/metadata` */
  programMetadata(programId: string, options?: RequestOptions): Promise<Metadata>;
  /** `PATCH /programs/{programId}/metadata` */
  patchProgramMetadata(
    programId: string,
    body: MetadataPatch,
    options?: RequestOptions
  ): Promise<Metadata>;
  /** `POST /programs/{programId}/run` */
  runProgram(programId: string, options?: RequestOptions): Promise<void>;
}

/**
 * Extra arguments after the path parameters, in call order: `body` for the
 * request body and any other name for a query parameter (whose wire name is
 * the same, except `embedMetadata` which is sent as `embed-metadata`).
 */
const ARGS: Record<string, readonly string[]> = {
  "GET /account/users": ["embedMetadata"],
  "POST /account/change-password": ["body"],
  "POST /account/places": ["body"],
  "POST /account/users": ["body"],
  "PATCH /account/users/{userId}": ["body"],
  "PATCH /account/users/{userId}/metadata": ["body"],
  "POST /auth/login": ["body"],
  "POST /auth/refresh": ["body"],
  "POST /auth/reset-password": ["body"],
  "PATCH /devices/{deviceId}": ["body"],
  "POST /devices/{deviceId}/functionalities": ["body"],
  "PATCH /devices/{deviceId}/metadata": ["body"],
  "POST /devices/{deviceId}/run/{action}": ["body", "functionalities"],
  "PATCH /devices/{deviceId}/tags": ["body"],
  "PATCH /functionalities/{functionalityId}": ["body"],
  "GET /functionalities/{functionalityId}/attributes": ["names", "from", "to", "surround"],
  "PUT /functionalities/{functionalityId}/attributes/{attributeName}": ["body"],
  "PATCH /functionalities/{functionalityId}/metadata": ["body"],
  "POST /functionalities/{functionalityId}/run/{action}": ["body"],
  "PATCH /functionalities/{functionalityId}/tags": ["body"],
  "PATCH /me": ["body"],
  "PATCH /notifications/{notificationId}": ["body"],
  "PATCH /notifications/{notificationId}/metadata": ["body"],
  "GET /places": ["embedMetadata"],
  "GET /places/{placeId}/buses": ["withPairing"],
  "PUT /places/{placeId}/buses/{busId}/pairing": ["body"],
  "GET /places/{placeId}/devices": ["devices", "embedMetadata"],
  "GET /places/{placeId}/electricity/autonomy": ["when", "span"],
  "GET /places/{placeId}/electricity/flows": ["flows"],
  "GET /places/{placeId}/electricity/self-consumption": ["when", "span"],
  "GET /places/{placeId}/functionalities": ["devices", "functionalities", "embedMetadata"],
  "PATCH /places/{placeId}/metadata": ["body"],
  "GET /places/{placeId}/notifications": ["embedMetadata"],
  "POST /places/{placeId}/notifications": ["body"],
  "GET /places/{placeId}/programs": ["embedMetadata"],
  "POST /places/{placeId}/programs": ["body"],
  "POST /places/{placeId}/run/{action}": ["body", "devices", "functionalities"],
  "PATCH /programs/{programId}": ["body"],
  "GET /programs/{programId}/log": ["from", "to"],
  "PATCH /programs/{programId}/metadata": ["body"],
};

const proto = OrchidClient.prototype as unknown as Record<string, unknown>;

for (const [, method, path, name] of ROWS) {
  const keys = pathKeysOf(path);
  const tail = ARGS[`${method} ${path}`] ?? [];
  proto[name] = function dispatch(this: OrchidClient, ...args: readonly unknown[]): Promise<unknown> {
    const pathParams: Record<string, string> = {};
    keys.forEach((key, index) => {
      pathParams[key] = String(args[index]);
    });
    const bodyAt = tail.indexOf("body");
    const queryAt = tail.findIndex((entry) => entry !== "body");
    const query: Record<string, QueryValue> = {};
    if (queryAt >= 0) {
      const source = (args[keys.length + queryAt] ?? {}) as Record<string, QueryValue>;
      for (const argName of tail) {
        if (argName !== "body") {
          query[argName === "embedMetadata" ? "embed-metadata" : argName] = source[argName];
        }
      }
    }
    const options = (args[keys.length + tail.length] ?? {}) as RequestOptions;
    const params: { path: Record<string, string>; query: Record<string, QueryValue>; body?: unknown } = {
      path: pathParams,
      query,
    };
    if (bodyAt >= 0) {
      params.body = args[keys.length + bodyAt];
    }
    return this.request(method, path, { ...params, signal: options.signal });
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Options accepted by {@link TokenRefresher}. */
export interface TokenRefresherOptions {
  /** Performs the actual `POST /auth/refresh` exchange. */
  readonly refresh: () => Promise<AuthTokens>;
  /** Called with every newly issued token pair. */
  readonly onTokens?: (tokens: AuthTokens) => void;
  /** Clock used for expiry checks (default `Date.now`). */
  readonly now?: () => number;
  /** Refresh this many milliseconds before the access token expires (default 30000). */
  readonly skewMs?: number;
}

/**
 * Single-flight OAuth token refresher.
 *
 * Concurrent callers share one in-flight refresh so a burst of expired
 * requests can never race several refresh exchanges (and invalidate each
 * other's rotated refresh token).
 */
export class TokenRefresher {
  private readonly refreshTokens: () => Promise<AuthTokens>;
  private readonly onTokens: ((tokens: AuthTokens) => void) | undefined;
  private readonly now: () => number;
  private readonly skewMs: number;
  private current: AuthTokens | null = null;
  private pending: Promise<AuthTokens> | null = null;
  private refreshes = 0;

  constructor(options: TokenRefresherOptions) {
    this.refreshTokens = options.refresh;
    this.onTokens = options.onTokens;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? 30_000;
  }

  /** Last token pair received, if any. */
  get tokens(): AuthTokens | null {
    return this.current;
  }

  /** Access token of the last token pair, if any. */
  get accessToken(): string | undefined {
    return this.current?.accessToken;
  }

  /** Number of refresh exchanges actually started. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** True when no token is cached or the access token is inside the expiry skew. */
  isExpired(): boolean {
    const current = this.current;
    if (current === null) {
      return true;
    }
    const expires = Date.parse(current.accessTokenExpires);
    return Number.isNaN(expires) ? false : expires - this.skewMs <= this.now();
  }

  /** Drop the cached pair so the next {@link get} refreshes. */
  invalidate(): void {
    this.current = null;
  }

  /**
   * Resolve a usable token pair, refreshing when expired (or when `force`).
   * Concurrent calls share a single refresh exchange.
   */
  async get(force: boolean = false): Promise<AuthTokens> {
    const current = this.current;
    if (!force && current !== null && !this.isExpired()) {
      return current;
    }
    const pending = this.pending;
    if (pending !== null) {
      return pending;
    }
    const task = this.runRefresh();
    this.pending = task;
    try {
      return await task;
    } finally {
      if (this.pending === task) {
        this.pending = null;
      }
    }
  }

  private async runRefresh(): Promise<AuthTokens> {
    this.refreshes += 1;
    const tokens = await this.refreshTokens();
    this.current = tokens;
    this.onTokens?.(tokens);
    return tokens;
  }
}
