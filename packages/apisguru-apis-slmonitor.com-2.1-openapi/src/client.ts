/**
 * Zero-dependency TypeScript SDK for the SafetyLine API
 * (`apisguru-apis-slmonitor.com-2.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `Blob` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/v2.1/companies/{companyId}/me", operationId: "Api_GetUser" },
  { method: "GET", path: "/api/v2.1/companies/{companyId}/users", operationId: "Api_GetUsers" },
  {
    method: "GET",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}",
    operationId: "Api_GetUser2",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin",
    operationId: "Api_CheckIn",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin-audio",
    operationId: "Api_CheckInWithAudio",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin-text",
    operationId: "Api_CheckInWithText",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency",
    operationId: "Api_Emergency",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency-audio",
    operationId: "Api_EmergencyWithAudio",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency-text",
    operationId: "Api_EmergencyWithText",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/end",
    operationId: "Api_End",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/end-audio",
    operationId: "Api_EndWithAudio",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/end-text",
    operationId: "Api_EndWithText",
  },
  {
    method: "PUT",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/itinerary",
    operationId: "Api_UpdateItinerary",
  },
  {
    method: "PUT",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/itinerary-file",
    operationId: "Api_UpdateItineraryFile",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/location",
    operationId: "Api_ReportLocation",
  },
  {
    method: "POST",
    path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/text",
    operationId: "Api_ReportText",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Device type performing a command (`DeviceType` enum). */
export type DeviceType = 1 | 2 | 3 | 4 | 5 | 10 | 11;

/** Audio container types (`AudioContainer` enum). */
export type AudioContainer = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Audio encoding formats (`AudioEncoding` enum). */
export type AudioEncoding = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** A base64 encoded audio recording attached to a command. */
export interface Audio {
  /** The base64 encoded audio data. */
  readonly data: string;
  readonly container: AudioContainer;
  readonly encoding: AudioEncoding;
}

/** The company information. */
export interface Company {
  /** The login ID. */
  readonly login: string;
  /** The company name. */
  readonly name: string;
}

/** The group information. */
export interface Group {
  /** The group name. */
  readonly name: string;
}

/** Language enum: 1 = English, 2 = French, 3 = Spanish. */
export type Language = 1 | 2 | 3;

/** Privilege enum. */
export type Privilege = 1 | 2 | 3 | 4 | 5;

/** User state enum. */
export type UserState = 1 | 2 | 4 | 5;

/** A phone notification target. */
export interface PhoneNotification {
  readonly order: number;
  readonly phoneNumber: string;
}

/** An action a worker must follow. */
export interface MonitorAction {
  readonly order: number;
  readonly instructions: string;
}

/** A phone-book contact. */
export interface PhoneBookEntry {
  readonly order: number;
  readonly isPrivate: boolean;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly cell: string;
  readonly address: string;
  readonly comments: string;
  readonly email: string;
}

/** Battery power source enum. */
export type BatteryPowerSource = 0 | 1 | 2 | 3 | 4;

/** Power information reported by a device. */
export interface PowerInfo {
  readonly powerSource: BatteryPowerSource;
  readonly batteryLevel: number;
}

/** Device information reported alongside a location. */
export interface DeviceInfo {
  readonly battery?: PowerInfo;
  readonly model?: string;
  readonly platform?: string;
}

/** A worker's last known location. */
export interface Location {
  readonly accuracy?: number;
  readonly address: string;
  readonly altitude?: number;
  readonly altitudeAccuracy?: number;
  readonly battery?: number;
  readonly device: DeviceType;
  readonly deviceName: string;
  readonly heading?: number;
  readonly latitude: number;
  readonly longitude: number;
  readonly speed?: number;
  readonly timestamp: string;
}

/** Worker status information. */
export interface WorkerStatus {
  readonly beginMonitoringUTC?: string;
  readonly endMonitoringUTC?: string;
  readonly isAcknowledged: boolean;
  readonly lastReportUTC?: string;
  readonly nextReportUTC?: string;
  readonly state: UserState;
  readonly stateChangedUTC: string;
}

/** Information specific to workers. */
export interface WorkerInfo {
  readonly actions: readonly MonitorAction[];
  readonly itinerary: string;
  readonly lastLocation?: Location;
  readonly maximumReportInterval: string;
  readonly phoneBook: readonly PhoneBookEntry[];
  readonly reportInterval: number;
  readonly status: WorkerStatus;
}

/** Vehicle information. */
export interface Vehicle {
  readonly type: string;
  readonly color: string;
  readonly plate: string;
}

/** User information returned by the API. */
export interface User {
  readonly uniqueUserId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly fullName: string;
  readonly company: Company;
  readonly language: Language;
  readonly priveleges: readonly Privilege[];
  readonly phone: string;
  readonly cell: string;
  readonly address: string;
  readonly comments: string;
  readonly notificationPhones: readonly PhoneNotification[];
  readonly notificationEmails: readonly string[];
  readonly satelliteDeviceId: string;
  readonly group?: Group;
  readonly vehicle?: Vehicle;
  readonly workerInformation?: WorkerInfo;
}

/** A location report payload. */
export interface EventLocationData {
  readonly latitude: number;
  readonly longitude: number;
  readonly date: string;
  readonly device: DeviceInfo;
  readonly address?: string;
  readonly altitude?: number;
  readonly heading?: number;
  readonly horizontalAccuracy?: number;
  readonly speed?: number;
  readonly verticalAccuracy?: number;
}

/** Standard ASP.NET problem-details error payload. */
export interface ProblemDetails {
  readonly detail?: string;
  readonly extensions: Record<string, unknown>;
  readonly instance?: string;
  readonly status?: number;
  readonly title?: string;
  readonly type?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** HTTP basic credentials (the `Pin` security scheme). */
  basicAuth?: { readonly username: string; readonly password: string };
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

/** Optional command parameters shared by the check-in/emergency/end calls. */
export interface CommandParams {
  /** The optional check-in interval in minutes. */
  readonly interval?: number;
  /** Optional device type performing the command (default 10 = HTTP API). */
  readonly deviceType?: DeviceType;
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

const DEFAULT_BASE_URL = "https://api.slmonitor.com";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const ME_PATH = "/api/v2.1/companies/{companyId}/me";
const USERS_PATH = "/api/v2.1/companies/{companyId}/users";
const USER_PATH = `${USERS_PATH}/{uniqueUserId}`;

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

function commandQuery(params: CommandParams | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (params?.interval !== undefined) {
    query.interval = params.interval;
  }
  if (params?.deviceType !== undefined) {
    query.deviceType = params.deviceType;
  }
  return query;
}

/**
 * Typed client for the SafetyLine API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const me = await client.getMe("acme");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly basicAuth: { readonly username: string; readonly password: string } | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.basicAuth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Substitute `{param}` placeholders in an OpenAPI path template. */
  static expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/v2.1/companies/{companyId}/me` - the authenticated user. */
  async getMe(companyId: string, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", OrchidClient.expandPath(ME_PATH, { companyId }), options);
  }

  /** `GET /api/v2.1/companies/{companyId}/users` - all user profiles. */
  async getUsers(companyId: string, options: RequestOptions = {}): Promise<User[]> {
    return this.request<User[]>("GET", OrchidClient.expandPath(USERS_PATH, { companyId }), options);
  }

  /** `GET /api/v2.1/companies/{companyId}/users/{uniqueUserId}` - one profile. */
  async getUser(companyId: string, uniqueUserId: string, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", OrchidClient.expandPath(USER_PATH, { companyId, uniqueUserId }), options);
  }

  /** `POST .../checkin` - check the worker in. */
  async checkIn(
    companyId: string,
    uniqueUserId: string,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("checkin", companyId, uniqueUserId, params, options);
  }

  /** `POST .../checkin-audio` - check in with an audio recording. */
  async checkInWithAudio(
    companyId: string,
    uniqueUserId: string,
    audio: Audio,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("checkin-audio", companyId, uniqueUserId, params, options, audio);
  }

  /** `POST .../checkin-text` - check in with a text report. */
  async checkInWithText(
    companyId: string,
    uniqueUserId: string,
    text: string,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("checkin-text", companyId, uniqueUserId, params, options, text);
  }

  /** `POST .../emergency` - declare an emergency. */
  async emergency(
    companyId: string,
    uniqueUserId: string,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("emergency", companyId, uniqueUserId, params, options);
  }

  /** `POST .../emergency-audio` - declare an emergency with audio. */
  async emergencyWithAudio(
    companyId: string,
    uniqueUserId: string,
    audio: Audio,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("emergency-audio", companyId, uniqueUserId, params, options, audio);
  }

  /** `POST .../emergency-text` - declare an emergency with a text report. */
  async emergencyWithText(
    companyId: string,
    uniqueUserId: string,
    text: string,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("emergency-text", companyId, uniqueUserId, params, options, text);
  }

  /** `POST .../end` - end monitoring. */
  async end(
    companyId: string,
    uniqueUserId: string,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("end", companyId, uniqueUserId, params, options);
  }

  /** `POST .../end-audio` - end monitoring with an audio recording. */
  async endWithAudio(
    companyId: string,
    uniqueUserId: string,
    audio: Audio,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("end-audio", companyId, uniqueUserId, params, options, audio);
  }

  /** `POST .../end-text` - end monitoring with a text report. */
  async endWithText(
    companyId: string,
    uniqueUserId: string,
    text: string,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("end-text", companyId, uniqueUserId, params, options, text);
  }

  /** `PUT .../itinerary` - update the worker's itinerary text. */
  async updateItinerary(
    companyId: string,
    uniqueUserId: string,
    itinerary: string,
    options: RequestOptions = {}
  ): Promise<User> {
    return this.request<User>(
      "PUT",
      OrchidClient.expandPath(`${USER_PATH}/itinerary`, { companyId, uniqueUserId }),
      options,
      {},
      itinerary
    );
  }

  /** `PUT .../itinerary-file` - update the itinerary from a file upload. */
  async updateItineraryFile(
    companyId: string,
    uniqueUserId: string,
    itinerary: Blob,
    options: RequestOptions = {}
  ): Promise<User> {
    const form = new FormData();
    form.append("itinerary", itinerary);
    return this.request<User>(
      "PUT",
      OrchidClient.expandPath(`${USER_PATH}/itinerary-file`, { companyId, uniqueUserId }),
      options,
      {},
      form
    );
  }

  /** `POST .../location` - add a location to the worker's event history. */
  async reportLocation(
    companyId: string,
    uniqueUserId: string,
    data: EventLocationData,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.command("location", companyId, uniqueUserId, params, options, data);
  }

  /** `POST .../text` - add a text message to the worker's event history. */
  async reportText(
    companyId: string,
    uniqueUserId: string,
    text: string,
    params: CommandParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.command("text", companyId, uniqueUserId, params, options, text);
  }

  private command(
    action: string,
    companyId: string,
    uniqueUserId: string,
    params: CommandParams,
    options: RequestOptions,
    body?: unknown
  ): Promise<User> {
    return this.request<User>(
      "POST",
      OrchidClient.expandPath(`${USER_PATH}/${action}`, { companyId, uniqueUserId }),
      options,
      commandQuery(params),
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    query: Record<string, QueryValue> = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        } else if (this.basicAuth !== undefined) {
          const raw = `${this.basicAuth.username}:${this.basicAuth.password}`;
          headers.set("Authorization", `Basic ${btoa(sanitizeHeaderValue(raw))}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body instanceof FormData) {
          init.body = body;
        } else if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
