/**
 * Zero-dependency TypeScript SDK for the IoE² IoT API
 * (`apisguru-apis-ijenko.net-3.0.0-swagger`).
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
  { method: "POST", path: "/account/change-password", operationId: "Account.changePassword" },
  { method: "GET", path: "/account/places", operationId: "Account.places" },
  { method: "POST", path: "/account/places", operationId: "Account.newPlace" },
  { method: "GET", path: "/account/tokens", operationId: "Account.tokens" },
  { method: "DELETE", path: "/account/tokens/{tokenId}", operationId: "Account.revokeToken" },
  { method: "GET", path: "/account/users", operationId: "Account.users" },
  { method: "POST", path: "/account/users", operationId: "Account.newUser" },
  { method: "DELETE", path: "/account/users/{userId}", operationId: "Account.deleteUser" },
  { method: "GET", path: "/account/users/{userId}", operationId: "Account.getUser" },
  { method: "PATCH", path: "/account/users/{userId}", operationId: "Account.patchUser" },
  { method: "GET", path: "/account/users/{userId}/metadata", operationId: "User.getMetadata" },
  { method: "PATCH", path: "/account/users/{userId}/metadata", operationId: "User.patchMetadata" },
  { method: "POST", path: "/auth/login", operationId: "AuthAccountLogin" },
  { method: "POST", path: "/auth/refresh", operationId: "AuthRefreshToken" },
  { method: "POST", path: "/auth/reset-password", operationId: "AuthResetPassword" },
  { method: "POST", path: "/auth/revoke", operationId: "AuthRevokeToken" },
  { method: "GET", path: "/devices/{deviceId}", operationId: "Devices.get" },
  { method: "PATCH", path: "/devices/{deviceId}", operationId: "Devices.patch" },
  { method: "POST", path: "/devices/{deviceId}/functionalities", operationId: "Device.addFunctionality" },
  { method: "GET", path: "/devices/{deviceId}/metadata", operationId: "Device.getMetadata" },
  { method: "PATCH", path: "/devices/{deviceId}/metadata", operationId: "Device.patchMetadata" },
  { method: "POST", path: "/devices/{deviceId}/run/{action}", operationId: "Device.run" },
  { method: "GET", path: "/devices/{deviceId}/tags", operationId: "Device.getTags" },
  { method: "PATCH", path: "/devices/{deviceId}/tags", operationId: "Device.patchTags" },
  { method: "GET", path: "/functionalities/{functionalityId}", operationId: "Functionalities.get" },
  { method: "PATCH", path: "/functionalities/{functionalityId}", operationId: "Functionality.patch" },
  { method: "GET", path: "/functionalities/{functionalityId}/attributes", operationId: "Functionality.values" },
  {
    method: "GET",
    path: "/functionalities/{functionalityId}/attributes/{attributeName}",
    operationId: "Functionality.value",
  },
  {
    method: "PUT",
    path: "/functionalities/{functionalityId}/attributes/{attributeName}",
    operationId: "Functionality.set",
  },
  { method: "GET", path: "/functionalities/{functionalityId}/metadata", operationId: "Functionality.getMetadata" },
  { method: "PATCH", path: "/functionalities/{functionalityId}/metadata", operationId: "Functionality.patchMetadata" },
  { method: "POST", path: "/functionalities/{functionalityId}/run/{action}", operationId: "Functionality.run" },
  { method: "GET", path: "/functionalities/{functionalityId}/tags", operationId: "Functionality.getTags" },
  { method: "PATCH", path: "/functionalities/{functionalityId}/tags", operationId: "Functionality.patchTags" },
  { method: "GET", path: "/me", operationId: "Me.get" },
  { method: "PATCH", path: "/me", operationId: "Me.patch" },
  { method: "DELETE", path: "/notifications/{notificationId}", operationId: "Notification.delete" },
  { method: "GET", path: "/notifications/{notificationId}", operationId: "Notifications.get" },
  { method: "PATCH", path: "/notifications/{notificationId}", operationId: "Notification.patch" },
  { method: "GET", path: "/notifications/{notificationId}/metadata", operationId: "Notification.getMetadata" },
  { method: "PATCH", path: "/notifications/{notificationId}/metadata", operationId: "Notification.patchMetadata" },
  { method: "GET", path: "/places", operationId: "Me.places" },
  { method: "GET", path: "/places/{placeId}", operationId: "Places.get" },
  { method: "PATCH", path: "/places/{placeId}", operationId: "Place.patch" },
  { method: "GET", path: "/places/{placeId}/buses", operationId: "Place.buses" },
  { method: "GET", path: "/places/{placeId}/buses/{busId}/pairing", operationId: "Place.pairing" },
  { method: "PUT", path: "/places/{placeId}/buses/{busId}/pairing", operationId: "Place.openPairing" },
  { method: "GET", path: "/places/{placeId}/devices", operationId: "Place.devices" },
  { method: "GET", path: "/places/{placeId}/electricity/autonomy", operationId: "Place.Electricity.autonomy" },
  { method: "GET", path: "/places/{placeId}/electricity/flows", operationId: "Place.Electricity.getFlows" },
  {
    method: "GET",
    path: "/places/{placeId}/electricity/flows/setup",
    operationId: "Place.Electricity.getFlowsSetup",
  },
  {
    method: "GET",
    path: "/places/{placeId}/electricity/self-consumption",
    operationId: "Place.Electricity.selfConsumption",
  },
  { method: "GET", path: "/places/{placeId}/functionalities", operationId: "Place.functionalities" },
  { method: "GET", path: "/places/{placeId}/metadata", operationId: "Place.getMetadata" },
  { method: "PATCH", path: "/places/{placeId}/metadata", operationId: "Place.patchMetadata" },
  { method: "GET", path: "/places/{placeId}/notifications", operationId: "Place.notifications" },
  { method: "POST", path: "/places/{placeId}/notifications", operationId: "Place.newNotification" },
  { method: "GET", path: "/places/{placeId}/programs", operationId: "Place.programs" },
  { method: "POST", path: "/places/{placeId}/programs", operationId: "Place.newProgram" },
  { method: "POST", path: "/places/{placeId}/run/{action}", operationId: "Place.run" },
  { method: "DELETE", path: "/programs/{programId}", operationId: "Program.delete" },
  { method: "GET", path: "/programs/{programId}", operationId: "Programs.get" },
  { method: "PATCH", path: "/programs/{programId}", operationId: "Program.patch" },
  { method: "GET", path: "/programs/{programId}/log", operationId: "Program.log" },
  { method: "GET", path: "/programs/{programId}/metadata", operationId: "Program.getMetadata" },
  { method: "PATCH", path: "/programs/{programId}/metadata", operationId: "Program.patchMetadata" },
  { method: "POST", path: "/programs/{programId}/run", operationId: "Program.run" },
];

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

const DEFAULT_BASE_URL = "https://ioe2api.ijenko.net";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;
const MAX_RETRY_DELAY_MS = 2_000;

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

function encodeQueryValue(value: string | number | boolean | readonly string[]): string {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry)).join(",");
  }
  return String(value);
}

/**
 * Parse a `Retry-After` header value (delta-seconds or HTTP-date) into
 * milliseconds. Returns `null` when the header is absent or unparsable.
 */
export function parseRetryAfter(raw: string | null, now: number = Date.now()): number | null {
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds >= 0 ? Math.round(seconds * 1000) : null;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.max(0, at - now);
}

/**
 * Typed client for the IoE² IoT API.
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
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(PATH_PARAM, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, encodeQueryValue(value));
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
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && !this.tokenInQuery) {
          headers.set("Access-Token", sanitizeHeaderValue(this.accessToken));
        }
        let payload: string | undefined;
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(params.body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const requested = parseRetryAfter(response.headers.get("Retry-After"));
    if (requested !== null && requested > 0) {
      return Math.min(requested, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), MAX_RETRY_DELAY_MS);
  }

  // --- Account -----------------------------------------------------------

  /** `POST /account/change-password` */
  changePassword(body: AuthChangePassword, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/account/change-password", { body, signal: options.signal });
  }

  /** `GET /account/places` */
  accountPlaces(options: RequestOptions = {}): Promise<readonly PlaceItem[]> {
    return this.request<readonly PlaceItem[]>("GET", "/account/places", { signal: options.signal });
  }

  /** `POST /account/places` */
  accountNewPlace(body: PlaceNew, options: RequestOptions = {}): Promise<Place> {
    return this.request<Place>("POST", "/account/places", { body, signal: options.signal });
  }

  /** `GET /account/tokens` */
  accountTokens(options: RequestOptions = {}): Promise<readonly UserTokenItem[]> {
    return this.request<readonly UserTokenItem[]>("GET", "/account/tokens", { signal: options.signal });
  }

  /** `DELETE /account/tokens/{tokenId}` */
  revokeToken(tokenId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/account/tokens/{tokenId}", {
      path: { tokenId },
      signal: options.signal,
    });
  }

  /** `GET /account/users` */
  accountUsers(
    query: { embedMetadata?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<readonly UserItem[]> {
    return this.request<readonly UserItem[]>("GET", "/account/users", {
      query: { "embed-metadata": query.embedMetadata },
      signal: options.signal,
    });
  }

  /** `POST /account/users` */
  accountNewUser(body: UserNew, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("POST", "/account/users", { body, signal: options.signal });
  }

  /** `DELETE /account/users/{userId}` */
  deleteUser(userId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/account/users/{userId}", {
      path: { userId },
      signal: options.signal,
    });
  }

  /** `GET /account/users/{userId}` */
  getUser(userId: string, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/account/users/{userId}", {
      path: { userId },
      signal: options.signal,
    });
  }

  /** `PATCH /account/users/{userId}` */
  patchUser(userId: string, body: UserPatch, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", "/account/users/{userId}", {
      path: { userId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /account/users/{userId}/metadata` */
  userMetadata(userId: string, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("GET", "/account/users/{userId}/metadata", {
      path: { userId },
      signal: options.signal,
    });
  }

  /** `PATCH /account/users/{userId}/metadata` */
  patchUserMetadata(userId: string, body: MetadataPatch, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("PATCH", "/account/users/{userId}/metadata", {
      path: { userId },
      body,
      signal: options.signal,
    });
  }

  // --- Authentication ----------------------------------------------------

  /** `POST /auth/login` */
  login(body: AuthLogin, options: RequestOptions = {}): Promise<AuthTokens> {
    return this.request<AuthTokens>("POST", "/auth/login", { body, signal: options.signal });
  }

  /** `POST /auth/refresh` */
  refresh(body: AuthRefresh, options: RequestOptions = {}): Promise<AuthTokens> {
    return this.request<AuthTokens>("POST", "/auth/refresh", { body, signal: options.signal });
  }

  /** `POST /auth/reset-password` */
  resetPassword(body: AuthResetPassword, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/auth/reset-password", { body, signal: options.signal });
  }

  /** `POST /auth/revoke` */
  revoke(options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/auth/revoke", { signal: options.signal });
  }

  // --- Devices -----------------------------------------------------------

  /** `GET /devices/{deviceId}` */
  device(deviceId: string, options: RequestOptions = {}): Promise<Device> {
    return this.request<Device>("GET", "/devices/{deviceId}", {
      path: { deviceId },
      signal: options.signal,
    });
  }

  /** `PATCH /devices/{deviceId}` */
  patchDevice(deviceId: string, body: DevicePatch, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", "/devices/{deviceId}", {
      path: { deviceId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /devices/{deviceId}/functionalities` */
  addFunctionality(deviceId: string, body: FunctionalityNew, options: RequestOptions = {}): Promise<Functionality> {
    return this.request<Functionality>("POST", "/devices/{deviceId}/functionalities", {
      path: { deviceId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /devices/{deviceId}/metadata` */
  deviceMetadata(deviceId: string, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("GET", "/devices/{deviceId}/metadata", {
      path: { deviceId },
      signal: options.signal,
    });
  }

  /** `PATCH /devices/{deviceId}/metadata` */
  patchDeviceMetadata(deviceId: string, body: MetadataPatch, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("PATCH", "/devices/{deviceId}/metadata", {
      path: { deviceId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /devices/{deviceId}/run/{action}` */
  runDeviceAction(
    deviceId: string,
    action: string,
    body: ActionArgs,
    query: { functionalities: string },
    options: RequestOptions = {}
  ): Promise<ActionMultiResult> {
    return this.request<ActionMultiResult>("POST", "/devices/{deviceId}/run/{action}", {
      path: { deviceId, action },
      query: { functionalities: query.functionalities },
      body,
      signal: options.signal,
    });
  }

  /** `GET /devices/{deviceId}/tags` */
  deviceTags(deviceId: string, options: RequestOptions = {}): Promise<readonly string[]> {
    return this.request<readonly string[]>("GET", "/devices/{deviceId}/tags", {
      path: { deviceId },
      signal: options.signal,
    });
  }

  /** `PATCH /devices/{deviceId}/tags` */
  patchDeviceTags(deviceId: string, body: TagsPatch, options: RequestOptions = {}): Promise<readonly string[]> {
    return this.request<readonly string[]>("PATCH", "/devices/{deviceId}/tags", {
      path: { deviceId },
      body,
      signal: options.signal,
    });
  }

  // --- Functionalities ---------------------------------------------------

  /** `GET /functionalities/{functionalityId}` */
  functionality(functionalityId: string, options: RequestOptions = {}): Promise<Functionality> {
    return this.request<Functionality>("GET", "/functionalities/{functionalityId}", {
      path: { functionalityId },
      signal: options.signal,
    });
  }

  /** `PATCH /functionalities/{functionalityId}` */
  patchFunctionality(
    functionalityId: string,
    body: FunctionalityPatch,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", "/functionalities/{functionalityId}", {
      path: { functionalityId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /functionalities/{functionalityId}/attributes` */
  attributeValues(
    functionalityId: string,
    query: { names?: readonly string[]; from?: string; to?: string; surround?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<AttributesValues> {
    return this.request<AttributesValues>("GET", "/functionalities/{functionalityId}/attributes", {
      path: { functionalityId },
      query: { names: query.names, from: query.from, to: query.to, surround: query.surround },
      signal: options.signal,
    });
  }

  /** `GET /functionalities/{functionalityId}/attributes/{attributeName}` */
  attributeValue(
    functionalityId: string,
    attributeName: string,
    options: RequestOptions = {}
  ): Promise<AttributeValue> {
    return this.request<AttributeValue>(
      "GET",
      "/functionalities/{functionalityId}/attributes/{attributeName}",
      { path: { functionalityId, attributeName }, signal: options.signal }
    );
  }

  /** `PUT /functionalities/{functionalityId}/attributes/{attributeName}` */
  setAttribute(
    functionalityId: string,
    attributeName: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", "/functionalities/{functionalityId}/attributes/{attributeName}", {
      path: { functionalityId, attributeName },
      body,
      signal: options.signal,
    });
  }

  /** `GET /functionalities/{functionalityId}/metadata` */
  functionalityMetadata(functionalityId: string, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("GET", "/functionalities/{functionalityId}/metadata", {
      path: { functionalityId },
      signal: options.signal,
    });
  }

  /** `PATCH /functionalities/{functionalityId}/metadata` */
  patchFunctionalityMetadata(
    functionalityId: string,
    body: MetadataPatch,
    options: RequestOptions = {}
  ): Promise<Metadata> {
    return this.request<Metadata>("PATCH", "/functionalities/{functionalityId}/metadata", {
      path: { functionalityId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /functionalities/{functionalityId}/run/{action}` */
  runFunctionalityAction(
    functionalityId: string,
    action: string,
    body: ActionArgs,
    options: RequestOptions = {}
  ): Promise<ActionResult> {
    return this.request<ActionResult>("POST", "/functionalities/{functionalityId}/run/{action}", {
      path: { functionalityId, action },
      body,
      signal: options.signal,
    });
  }

  /** `GET /functionalities/{functionalityId}/tags` */
  functionalityTags(functionalityId: string, options: RequestOptions = {}): Promise<readonly string[]> {
    return this.request<readonly string[]>("GET", "/functionalities/{functionalityId}/tags", {
      path: { functionalityId },
      signal: options.signal,
    });
  }

  /** `PATCH /functionalities/{functionalityId}/tags` */
  patchFunctionalityTags(
    functionalityId: string,
    body: TagsPatch,
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>("PATCH", "/functionalities/{functionalityId}/tags", {
      path: { functionalityId },
      body,
      signal: options.signal,
    });
  }

  // --- Me ----------------------------------------------------------------

  /** `GET /me` */
  me(options: RequestOptions = {}): Promise<UserMe> {
    return this.request<UserMe>("GET", "/me", { signal: options.signal });
  }

  /** `PATCH /me` */
  patchMe(body: UserMePatch, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", "/me", { body, signal: options.signal });
  }

  // --- Notifications -----------------------------------------------------

  /** `DELETE /notifications/{notificationId}` */
  deleteNotification(notificationId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/notifications/{notificationId}", {
      path: { notificationId },
      signal: options.signal,
    });
  }

  /** `GET /notifications/{notificationId}` */
  notification(notificationId: string, options: RequestOptions = {}): Promise<Notification> {
    return this.request<Notification>("GET", "/notifications/{notificationId}", {
      path: { notificationId },
      signal: options.signal,
    });
  }

  /** `PATCH /notifications/{notificationId}` */
  patchNotification(
    notificationId: string,
    body: NotificationPatch,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", "/notifications/{notificationId}", {
      path: { notificationId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /notifications/{notificationId}/metadata` */
  notificationMetadata(notificationId: string, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("GET", "/notifications/{notificationId}/metadata", {
      path: { notificationId },
      signal: options.signal,
    });
  }

  /** `PATCH /notifications/{notificationId}/metadata` */
  patchNotificationMetadata(
    notificationId: string,
    body: MetadataPatch,
    options: RequestOptions = {}
  ): Promise<Metadata> {
    return this.request<Metadata>("PATCH", "/notifications/{notificationId}/metadata", {
      path: { notificationId },
      body,
      signal: options.signal,
    });
  }

  // --- Places ------------------------------------------------------------

  /** `GET /places` */
  places(
    query: { embedMetadata?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<readonly PlaceItem[]> {
    return this.request<readonly PlaceItem[]>("GET", "/places", {
      query: { "embed-metadata": query.embedMetadata },
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}` */
  place(placeId: string, options: RequestOptions = {}): Promise<Place> {
    return this.request<Place>("GET", "/places/{placeId}", {
      path: { placeId },
      signal: options.signal,
    });
  }

  /** `PATCH /places/{placeId}` */
  patchPlace(placeId: string, body: PlacePatch, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", "/places/{placeId}", {
      path: { placeId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/buses` */
  buses(
    placeId: string,
    query: { withPairing?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<readonly BusItem[]> {
    return this.request<readonly BusItem[]>("GET", "/places/{placeId}/buses", {
      path: { placeId },
      query: { withPairing: query.withPairing },
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/buses/{busId}/pairing` */
  pairing(placeId: string, busId: string, options: RequestOptions = {}): Promise<BusPairing> {
    return this.request<BusPairing>("GET", "/places/{placeId}/buses/{busId}/pairing", {
      path: { placeId, busId },
      signal: options.signal,
    });
  }

  /** `PUT /places/{placeId}/buses/{busId}/pairing` */
  openPairing(placeId: string, busId: string, body: BusPairing, options: RequestOptions = {}): Promise<BusPairing> {
    return this.request<BusPairing>("PUT", "/places/{placeId}/buses/{busId}/pairing", {
      path: { placeId, busId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/devices` */
  placeDevices(
    placeId: string,
    query: { devices?: string; embedMetadata?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<readonly DeviceItem[]> {
    return this.request<readonly DeviceItem[]>("GET", "/places/{placeId}/devices", {
      path: { placeId },
      query: { devices: query.devices, "embed-metadata": query.embedMetadata },
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/electricity/autonomy` */
  electricityAutonomy(
    placeId: string,
    query: { when: string; span: Span },
    options: RequestOptions = {}
  ): Promise<ElectricityAutonomy> {
    return this.request<ElectricityAutonomy>("GET", "/places/{placeId}/electricity/autonomy", {
      path: { placeId },
      query: { when: query.when, span: query.span },
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/electricity/flows` */
  electricityFlows(
    placeId: string,
    query: { flows: readonly ElectricityFlowName[] },
    options: RequestOptions = {}
  ): Promise<ElectricityFlows> {
    return this.request<ElectricityFlows>("GET", "/places/{placeId}/electricity/flows", {
      path: { placeId },
      query: { flows: query.flows },
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/electricity/flows/setup` */
  electricityFlowsSetup(placeId: string, options: RequestOptions = {}): Promise<ElectricityFlowsSetup> {
    return this.request<ElectricityFlowsSetup>("GET", "/places/{placeId}/electricity/flows/setup", {
      path: { placeId },
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/electricity/self-consumption` */
  electricitySelfConsumption(
    placeId: string,
    query: { when: string; span: Span },
    options: RequestOptions = {}
  ): Promise<ElectricitySelfConsumption> {
    return this.request<ElectricitySelfConsumption>("GET", "/places/{placeId}/electricity/self-consumption", {
      path: { placeId },
      query: { when: query.when, span: query.span },
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/functionalities` */
  placeFunctionalities(
    placeId: string,
    query: { devices?: string; functionalities?: string; embedMetadata?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<readonly FunctionalityItem[]> {
    return this.request<readonly FunctionalityItem[]>("GET", "/places/{placeId}/functionalities", {
      path: { placeId },
      query: {
        devices: query.devices,
        functionalities: query.functionalities,
        "embed-metadata": query.embedMetadata,
      },
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/metadata` */
  placeMetadata(placeId: string, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("GET", "/places/{placeId}/metadata", {
      path: { placeId },
      signal: options.signal,
    });
  }

  /** `PATCH /places/{placeId}/metadata` */
  patchPlaceMetadata(placeId: string, body: MetadataPatch, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("PATCH", "/places/{placeId}/metadata", {
      path: { placeId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/notifications` */
  placeNotifications(
    placeId: string,
    query: { embedMetadata?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<readonly NotificationItem[]> {
    return this.request<readonly NotificationItem[]>("GET", "/places/{placeId}/notifications", {
      path: { placeId },
      query: { "embed-metadata": query.embedMetadata },
      signal: options.signal,
    });
  }

  /** `POST /places/{placeId}/notifications` */
  placeNewNotification(placeId: string, body: NotificationNew, options: RequestOptions = {}): Promise<Notification> {
    return this.request<Notification>("POST", "/places/{placeId}/notifications", {
      path: { placeId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /places/{placeId}/programs` */
  placePrograms(
    placeId: string,
    query: { embedMetadata?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<readonly ProgramItem[]> {
    return this.request<readonly ProgramItem[]>("GET", "/places/{placeId}/programs", {
      path: { placeId },
      query: { "embed-metadata": query.embedMetadata },
      signal: options.signal,
    });
  }

  /** `POST /places/{placeId}/programs` */
  placeNewProgram(placeId: string, body: ProgramNew, options: RequestOptions = {}): Promise<Program> {
    return this.request<Program>("POST", "/places/{placeId}/programs", {
      path: { placeId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /places/{placeId}/run/{action}` */
  runPlaceAction(
    placeId: string,
    action: string,
    body: ActionArgs,
    query: { devices: string; functionalities: string },
    options: RequestOptions = {}
  ): Promise<ActionMultiResult> {
    return this.request<ActionMultiResult>("POST", "/places/{placeId}/run/{action}", {
      path: { placeId, action },
      query: { devices: query.devices, functionalities: query.functionalities },
      body,
      signal: options.signal,
    });
  }

  // --- Programs ----------------------------------------------------------

  /** `DELETE /programs/{programId}` */
  deleteProgram(programId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/programs/{programId}", {
      path: { programId },
      signal: options.signal,
    });
  }

  /** `GET /programs/{programId}` */
  program(programId: string, options: RequestOptions = {}): Promise<Program> {
    return this.request<Program>("GET", "/programs/{programId}", {
      path: { programId },
      signal: options.signal,
    });
  }

  /** `PATCH /programs/{programId}` */
  patchProgram(programId: string, body: ProgramPatch, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", "/programs/{programId}", {
      path: { programId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /programs/{programId}/log` */
  programLog(
    programId: string,
    query: { from: string; to?: string },
    options: RequestOptions = {}
  ): Promise<readonly ProgramLog[]> {
    return this.request<readonly ProgramLog[]>("GET", "/programs/{programId}/log", {
      path: { programId },
      query: { from: query.from, to: query.to },
      signal: options.signal,
    });
  }

  /** `GET /programs/{programId}/metadata` */
  programMetadata(programId: string, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("GET", "/programs/{programId}/metadata", {
      path: { programId },
      signal: options.signal,
    });
  }

  /** `PATCH /programs/{programId}/metadata` */
  patchProgramMetadata(programId: string, body: MetadataPatch, options: RequestOptions = {}): Promise<Metadata> {
    return this.request<Metadata>("PATCH", "/programs/{programId}/metadata", {
      path: { programId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /programs/{programId}/run` */
  runProgram(programId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/programs/{programId}/run", {
      path: { programId },
      signal: options.signal,
    });
  }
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
    if (Number.isNaN(expires)) {
      return false;
    }
    return expires - this.skewMs <= this.now();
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
