/**
 * Zero-dependency TypeScript SDK for the Twilio Super SIM API
 * (`apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `TextEncoder` and `btoa`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/ESimProfiles", operationId: "ListEsimProfile" },
  { method: "POST", path: "/v1/ESimProfiles", operationId: "CreateEsimProfile" },
  { method: "GET", path: "/v1/ESimProfiles/{Sid}", operationId: "FetchEsimProfile" },
  { method: "GET", path: "/v1/Fleets", operationId: "ListFleet" },
  { method: "POST", path: "/v1/Fleets", operationId: "CreateFleet" },
  { method: "GET", path: "/v1/Fleets/{Sid}", operationId: "FetchFleet" },
  { method: "POST", path: "/v1/Fleets/{Sid}", operationId: "UpdateFleet" },
  { method: "GET", path: "/v1/IpCommands", operationId: "ListIpCommand" },
  { method: "POST", path: "/v1/IpCommands", operationId: "CreateIpCommand" },
  { method: "GET", path: "/v1/IpCommands/{Sid}", operationId: "FetchIpCommand" },
  { method: "GET", path: "/v1/NetworkAccessProfiles", operationId: "ListNetworkAccessProfile" },
  { method: "POST", path: "/v1/NetworkAccessProfiles", operationId: "CreateNetworkAccessProfile" },
  {
    method: "GET",
    path: "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks",
    operationId: "ListNetworkAccessProfileNetwork",
  },
  {
    method: "POST",
    path: "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks",
    operationId: "CreateNetworkAccessProfileNetwork",
  },
  {
    method: "DELETE",
    path: "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}",
    operationId: "DeleteNetworkAccessProfileNetwork",
  },
  {
    method: "GET",
    path: "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}",
    operationId: "FetchNetworkAccessProfileNetwork",
  },
  { method: "GET", path: "/v1/NetworkAccessProfiles/{Sid}", operationId: "FetchNetworkAccessProfile" },
  {
    method: "POST",
    path: "/v1/NetworkAccessProfiles/{Sid}",
    operationId: "UpdateNetworkAccessProfile",
  },
  { method: "GET", path: "/v1/Networks", operationId: "ListNetwork" },
  { method: "GET", path: "/v1/Networks/{Sid}", operationId: "FetchNetwork" },
  { method: "GET", path: "/v1/SettingsUpdates", operationId: "ListSettingsUpdate" },
  { method: "GET", path: "/v1/Sims", operationId: "ListSim" },
  { method: "POST", path: "/v1/Sims", operationId: "CreateSim" },
  { method: "GET", path: "/v1/Sims/{Sid}", operationId: "FetchSim" },
  { method: "POST", path: "/v1/Sims/{Sid}", operationId: "UpdateSim" },
  { method: "GET", path: "/v1/Sims/{SimSid}/BillingPeriods", operationId: "ListBillingPeriod" },
  { method: "GET", path: "/v1/Sims/{SimSid}/IpAddresses", operationId: "ListSimIpAddress" },
  { method: "GET", path: "/v1/SmsCommands", operationId: "ListSmsCommand" },
  { method: "POST", path: "/v1/SmsCommands", operationId: "CreateSmsCommand" },
  { method: "GET", path: "/v1/SmsCommands/{Sid}", operationId: "FetchSmsCommand" },
  { method: "GET", path: "/v1/UsageRecords", operationId: "ListUsageRecord" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value that may be absent on a Twilio resource payload. */
export type Nullable<T> = T | null;

/** HTTP method accepted by the callback-related form fields. */
export type HttpMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Direction of an IP or SMS command relative to the Super SIM. */
export type CommandDirection = "to_sim" | "from_sim";

/** Scalar value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a form-encoded request body field. */
export type FormValue = QueryValue | readonly string[];

/** Pagination metadata returned by every list operation. */
export interface PageMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: Nullable<string>;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: Nullable<string>;
  readonly url?: string;
}

/** Discriminator for the collection property of a list response. */
export type CollectionKey =
  | "esim_profiles"
  | "fleets"
  | "ip_commands"
  | "network_access_profiles"
  | "networks"
  | "settings_updates"
  | "sims"
  | "billing_periods"
  | "ip_addresses"
  | "sms_commands"
  | "usage_records";

/** Typed list envelope keyed by the collection property of the operation. */
export type Page<K extends CollectionKey, T> = { readonly meta?: PageMeta } & {
  readonly [P in K]?: readonly T[];
};

/** Extract the records of a list envelope, tolerating a missing collection. */
export function pageItems<K extends CollectionKey, T>(page: Page<K, T>, key: K): readonly T[] {
  const items = page[key];
  return items ?? [];
}

/** eSIM Profile that can be loaded onto a consumer eUICC SIM. */
export interface EsimProfile {
  readonly account_sid?: Nullable<string>;
  readonly activation_code?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly eid?: Nullable<string>;
  readonly error_code?: Nullable<string>;
  readonly error_message?: Nullable<string>;
  readonly iccid?: Nullable<string>;
  readonly matching_id?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly smdp_plus_address?: Nullable<string>;
  readonly status?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Fleet of Super SIMs sharing network and command settings. */
export interface Fleet {
  readonly account_sid?: Nullable<string>;
  readonly data_enabled?: Nullable<boolean>;
  readonly data_limit?: Nullable<number>;
  readonly data_metering?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly ip_commands_method?: Nullable<string>;
  readonly ip_commands_url?: Nullable<string>;
  readonly network_access_profile_sid?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sms_commands_enabled?: Nullable<boolean>;
  readonly sms_commands_method?: Nullable<string>;
  readonly sms_commands_url?: Nullable<string>;
  readonly unique_name?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Machine-to-machine IP command sent to or from a Super SIM. */
export interface IpCommand {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly device_ip?: Nullable<string>;
  readonly device_port?: Nullable<number>;
  readonly direction?: Nullable<string>;
  readonly payload?: Nullable<string>;
  readonly payload_type?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sim_iccid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly status?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Mobile operator network a Super SIM can connect to. */
export interface Network {
  readonly friendly_name?: Nullable<string>;
  readonly identifiers?: Nullable<readonly unknown[]>;
  readonly iso_country?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Profile controlling which cellular networks a Fleet may use. */
export interface NetworkAccessProfile {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly links?: Nullable<Record<string, unknown>>;
  readonly sid?: Nullable<string>;
  readonly unique_name?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Network attached to a Network Access Profile. */
export interface NetworkAccessProfileNetwork {
  readonly friendly_name?: Nullable<string>;
  readonly identifiers?: Nullable<readonly unknown[]>;
  readonly iso_country?: Nullable<string>;
  readonly network_access_profile_sid?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Settings update applied to a Super SIM. */
export interface SettingsUpdate {
  readonly date_completed?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly iccid?: Nullable<string>;
  readonly packages?: Nullable<readonly unknown[]>;
  readonly sid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly status?: Nullable<string>;
}

/** Individual IoT Super SIM. */
export interface Sim {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly fleet_sid?: Nullable<string>;
  readonly iccid?: Nullable<string>;
  readonly links?: Nullable<Record<string, unknown>>;
  readonly sid?: Nullable<string>;
  readonly status?: Nullable<string>;
  readonly unique_name?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Billing period of a Super SIM. */
export interface BillingPeriod {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly end_time?: Nullable<string>;
  readonly period_type?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly start_time?: Nullable<string>;
}

/** IP address assigned to a Super SIM. */
export interface SimIpAddress {
  readonly ip_address?: Nullable<string>;
  readonly ip_address_version?: Nullable<string>;
}

/** Machine-to-machine SMS command sent to or from a SIM. */
export interface SmsCommand {
  readonly account_sid?: Nullable<string>;
  readonly date_created?: Nullable<string>;
  readonly date_updated?: Nullable<string>;
  readonly direction?: Nullable<string>;
  readonly payload?: Nullable<string>;
  readonly sid?: Nullable<string>;
  readonly sim_sid?: Nullable<string>;
  readonly status?: Nullable<string>;
  readonly url?: Nullable<string>;
}

/** Usage information for Super SIM resources. */
export interface UsageRecord {
  readonly account_sid?: Nullable<string>;
  readonly billed_unit?: Nullable<string>;
  readonly data_download?: Nullable<number>;
  readonly data_total?: Nullable<number>;
  readonly data_total_billed?: Nullable<number>;
  readonly data_upload?: Nullable<number>;
  readonly fleet_sid?: Nullable<string>;
  readonly iso_country?: Nullable<string>;
  readonly network_sid?: Nullable<string>;
  readonly period?: unknown;
  readonly sim_sid?: Nullable<string>;
}

/** Resolved HTTP Basic credentials. */
export interface AuthCredentials {
  readonly accountSid: string;
  readonly authToken: string;
}

/** Async credential source used for rotating tokens. */
export type AuthProvider = () => Promise<AuthCredentials>;

/** Constructor options for {@link SupersimClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://supersim.twilio.com`. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio Auth Token used for HTTP Basic authentication. */
  authToken?: string;
  /**
   * Async credential source. Concurrent callers share a single in-flight
   * refresh so a rotating token is never fetched twice in parallel.
   */
  authProvider?: AuthProvider;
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

/** Common pagination parameters shared by every list operation. */
export interface PageParams {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Parameters of `GET /v1/ESimProfiles`. */
export interface ListEsimProfileParams extends PageParams {
  Eid?: string;
  SimSid?: string;
  Status?: string;
}

/** Form body of `POST /v1/ESimProfiles`. */
export interface CreateEsimProfileParams {
  CallbackMethod?: HttpMethod;
  CallbackUrl?: string;
  Eid?: string;
  GenerateMatchingId?: boolean;
}

/** Parameters of `GET /v1/Fleets`. */
export interface ListFleetParams extends PageParams {
  NetworkAccessProfile?: string;
}

/** Form body of `POST /v1/Fleets`. */
export interface CreateFleetParams {
  DataEnabled?: boolean;
  DataLimit?: number;
  IpCommandsMethod?: HttpMethod;
  IpCommandsUrl?: string;
  NetworkAccessProfile: string;
  SmsCommandsEnabled?: boolean;
  SmsCommandsMethod?: HttpMethod;
  SmsCommandsUrl?: string;
  UniqueName?: string;
}

/** Form body of `POST /v1/Fleets/{Sid}`. */
export interface UpdateFleetParams {
  DataLimit?: number;
  IpCommandsMethod?: HttpMethod;
  IpCommandsUrl?: string;
  NetworkAccessProfile?: string;
  SmsCommandsMethod?: HttpMethod;
  SmsCommandsUrl?: string;
  UniqueName?: string;
}

/** Parameters of `GET /v1/IpCommands`. */
export interface ListIpCommandParams extends PageParams {
  Sim?: string;
  SimIccid?: string;
  Status?: string;
  Direction?: CommandDirection;
}

/** Form body of `POST /v1/IpCommands`. */
export interface CreateIpCommandParams {
  CallbackMethod?: HttpMethod;
  CallbackUrl?: string;
  DevicePort: number;
  Payload: string;
  PayloadType?: "text" | "binary";
  Sim: string;
}

/** Form body of `POST /v1/NetworkAccessProfiles`. */
export interface CreateNetworkAccessProfileParams {
  Networks?: readonly string[];
  UniqueName?: string;
}

/** Form body of `POST /v1/NetworkAccessProfiles/{Sid}`. */
export interface UpdateNetworkAccessProfileParams {
  UniqueName?: string;
}

/** Form body of `POST /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks`. */
export interface CreateNetworkAccessProfileNetworkParams {
  Network: string;
}

/** Parameters of `GET /v1/Networks`. */
export interface ListNetworkParams extends PageParams {
  IsoCountry?: string;
  Mcc?: string;
  Mnc?: string;
}

/** Parameters of `GET /v1/SettingsUpdates`. */
export interface ListSettingsUpdateParams extends PageParams {
  Sim?: string;
  Status?: string;
}

/** Parameters of `GET /v1/Sims`. */
export interface ListSimParams extends PageParams {
  Status?: string;
  Fleet?: string;
  Iccid?: string;
}

/** Form body of `POST /v1/Sims`. */
export interface CreateSimParams {
  Iccid: string;
  RegistrationCode: string;
}

/** Form body of `POST /v1/Sims/{Sid}`. */
export interface UpdateSimParams {
  AccountSid?: string;
  CallbackMethod?: HttpMethod;
  CallbackUrl?: string;
  Fleet?: string;
  Status?: "ready" | "active" | "inactive";
  UniqueName?: string;
}

/** Parameters of `GET /v1/SmsCommands`. */
export interface ListSmsCommandParams extends PageParams {
  Sim?: string;
  Status?: string;
  Direction?: CommandDirection;
}

/** Form body of `POST /v1/SmsCommands`. */
export interface CreateSmsCommandParams {
  CallbackMethod?: HttpMethod;
  CallbackUrl?: string;
  Payload: string;
  Sim: string;
}

/** Parameters of `GET /v1/UsageRecords`. */
export interface ListUsageRecordParams extends PageParams {
  Sim?: string;
  Fleet?: string;
  Network?: string;
  IsoCountry?: string;
  Group?: "sim" | "fleet" | "network" | "isoCountry";
  Granularity?: "hour" | "day" | "all";
  StartTime?: string;
  EndTime?: string;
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

const DEFAULT_BASE_URL = "https://supersim.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;
const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:\.\.|[\\/]|%2e|%2f|%5c|%00)/i;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const REDACTED = "[REDACTED]";
const MAX_REDACT_DEPTH = 12;

/** Reject keys that could mutate object prototypes. */
export function assertSafeKey(key: string): void {
  if (POLLUTION_KEYS.has(key)) {
    throw new Error(`Prototype pollution blocked: ${key}`);
  }
}

/** Strip CR/LF and NUL characters so headers cannot be injected. */
function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Replace any known secret with a fixed marker before it reaches a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 3) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/** Recursively redact secrets from an arbitrary parsed response body. */
export function redactValue(value: unknown, secrets: readonly (string | undefined)[]): unknown {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  const seen = new Set<unknown>();
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined || next.depth > MAX_REDACT_DEPTH) {
      continue;
    }
    const current = next.value;
    if (typeof current === "string") {
      continue;
    }
    if (current === null || typeof current !== "object" || seen.has(current)) {
      continue;
    }
    seen.add(current);
    if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i += 1) {
        const item: unknown = current[i];
        if (typeof item === "string") {
          current[i] = redactSecrets(item, secrets);
        } else {
          stack.push({ value: item, depth: next.depth + 1 });
        }
      }
      continue;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      const item = record[key];
      if (typeof item === "string") {
        record[key] = redactSecrets(item, secrets);
      } else {
        stack.push({ value: item, depth: next.depth + 1 });
      }
    }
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

/** Percent-encode a single path segment, rejecting traversal sequences. */
function encodeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (TRAVERSAL.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
}

/** Serialize form fields, expanding arrays into repeated keys. */
function toFormBody(fields: Record<string, FormValue>): URLSearchParams {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    assertSafeKey(key);
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        body.append(key, String(item));
      }
    } else {
      body.set(key, String(value));
    }
  }
  return body;
}

/** Base64-encode a UTF-8 string without Node-only globals. */
function base64(input: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(input)));
}

/**
 * Typed client for the Twilio Super SIM API.
 *
 * @example
 * const client = new SupersimClient({ accountSid, authToken });
 * const sims = await client.listSim({ PageSize: 10 });
 */
export class SupersimClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly authProvider: AuthProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private credentials: AuthCredentials | null = null;
  private refreshInFlight: Promise<AuthCredentials> | null = null;
  private tokenGeneration = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.authProvider = options.authProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(PATH_PARAM, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeSegment(name, value);
    });
    if (resolved.includes("{") || resolved.includes("}")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname.includes("..") || url.pathname.includes("//")) {
      throw new Error("Path traversal blocked");
    }
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve credentials, coalescing concurrent refreshes into one call. */
  private async currentCredentials(): Promise<AuthCredentials | null> {
    if (this.authProvider === undefined) {
      if (this.accountSid === undefined || this.authToken === undefined) {
        return null;
      }
      return { accountSid: this.accountSid, authToken: this.authToken };
    }
    if (this.credentials !== null) {
      return this.credentials;
    }
    if (this.refreshInFlight === null) {
      const generation = this.tokenGeneration;
      const provider = this.authProvider;
      this.refreshInFlight = Promise.resolve()
        .then(() => provider())
        .then((fresh) => {
          if (generation === this.tokenGeneration) {
            this.credentials = fresh;
          }
          return fresh;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  /** Force the next request to fetch fresh credentials. */
  private invalidateCredentials(): void {
    this.tokenGeneration += 1;
    this.credentials = null;
  }

  /** Replace leaked credentials with a marker before an error escapes. */
  private redactError(error: unknown): unknown {
    const secrets = [this.authToken, this.accountSid, this.credentials?.authToken];
    if (error instanceof ApiError) {
      const message = redactSecrets(error.message, secrets);
      const body =
        typeof error.body === "string"
          ? redactSecrets(error.body, secrets)
          : redactValue(error.body, secrets);
      return new ApiError(message, error.status, body);
    }
    if (error instanceof Error) {
      error.message = redactSecrets(error.message, secrets);
      return error;
    }
    return error;
  }

  /** `GET /v1/ESimProfiles` — list eSIM Profiles. */
  async listEsimProfile(
    params: ListEsimProfileParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"esim_profiles", EsimProfile>> {
    return this.request("GET", "/v1/ESimProfiles", {}, { ...params }, undefined, options);
  }

  /** `POST /v1/ESimProfiles` — order an eSIM Profile. */
  async createEsimProfile(
    params: CreateEsimProfileParams = {},
    options: RequestOptions = {}
  ): Promise<EsimProfile> {
    return this.request("POST", "/v1/ESimProfiles", {}, {}, { ...params }, options);
  }

  /** `GET /v1/ESimProfiles/{Sid}` — fetch an eSIM Profile. */
  async fetchEsimProfile(sid: string, options: RequestOptions = {}): Promise<EsimProfile> {
    return this.request("GET", "/v1/ESimProfiles/{Sid}", { Sid: sid }, {}, undefined, options);
  }

  /** `GET /v1/Fleets` — list Fleets. */
  async listFleet(
    params: ListFleetParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"fleets", Fleet>> {
    return this.request("GET", "/v1/Fleets", {}, { ...params }, undefined, options);
  }

  /** `POST /v1/Fleets` — create a Fleet. */
  async createFleet(params: CreateFleetParams, options: RequestOptions = {}): Promise<Fleet> {
    return this.request("POST", "/v1/Fleets", {}, {}, { ...params }, options);
  }

  /** `GET /v1/Fleets/{Sid}` — fetch a Fleet. */
  async fetchFleet(sid: string, options: RequestOptions = {}): Promise<Fleet> {
    return this.request("GET", "/v1/Fleets/{Sid}", { Sid: sid }, {}, undefined, options);
  }

  /** `POST /v1/Fleets/{Sid}` — update a Fleet. */
  async updateFleet(
    sid: string,
    params: UpdateFleetParams = {},
    options: RequestOptions = {}
  ): Promise<Fleet> {
    return this.request("POST", "/v1/Fleets/{Sid}", { Sid: sid }, {}, { ...params }, options);
  }

  /** `GET /v1/IpCommands` — list IP Commands. */
  async listIpCommand(
    params: ListIpCommandParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"ip_commands", IpCommand>> {
    return this.request("GET", "/v1/IpCommands", {}, { ...params }, undefined, options);
  }

  /** `POST /v1/IpCommands` — send an IP Command to a Super SIM. */
  async createIpCommand(
    params: CreateIpCommandParams,
    options: RequestOptions = {}
  ): Promise<IpCommand> {
    return this.request("POST", "/v1/IpCommands", {}, {}, { ...params }, options);
  }

  /** `GET /v1/IpCommands/{Sid}` — fetch an IP Command. */
  async fetchIpCommand(sid: string, options: RequestOptions = {}): Promise<IpCommand> {
    return this.request("GET", "/v1/IpCommands/{Sid}", { Sid: sid }, {}, undefined, options);
  }

  /** `GET /v1/NetworkAccessProfiles` — list Network Access Profiles. */
  async listNetworkAccessProfile(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"network_access_profiles", NetworkAccessProfile>> {
    return this.request("GET", "/v1/NetworkAccessProfiles", {}, { ...params }, undefined, options);
  }

  /** `POST /v1/NetworkAccessProfiles` — create a Network Access Profile. */
  async createNetworkAccessProfile(
    params: CreateNetworkAccessProfileParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkAccessProfile> {
    return this.request("POST", "/v1/NetworkAccessProfiles", {}, {}, { ...params }, options);
  }

  /** `GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks` — list attached Networks. */
  async listNetworkAccessProfileNetwork(
    networkAccessProfileSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"networks", NetworkAccessProfileNetwork>> {
    return this.request(
      "GET",
      "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks",
      { NetworkAccessProfileSid: networkAccessProfileSid },
      { ...params },
      undefined,
      options
    );
  }

  /** `POST /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks` — attach a Network. */
  async createNetworkAccessProfileNetwork(
    networkAccessProfileSid: string,
    params: CreateNetworkAccessProfileNetworkParams,
    options: RequestOptions = {}
  ): Promise<NetworkAccessProfileNetwork> {
    return this.request(
      "POST",
      "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks",
      { NetworkAccessProfileSid: networkAccessProfileSid },
      {},
      { ...params },
      options
    );
  }

  /** `DELETE /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}` — detach a Network. */
  async deleteNetworkAccessProfileNetwork(
    networkAccessProfileSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}",
      { NetworkAccessProfileSid: networkAccessProfileSid, Sid: sid },
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}` — fetch an attached Network. */
  async fetchNetworkAccessProfileNetwork(
    networkAccessProfileSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<NetworkAccessProfileNetwork> {
    return this.request(
      "GET",
      "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}",
      { NetworkAccessProfileSid: networkAccessProfileSid, Sid: sid },
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/NetworkAccessProfiles/{Sid}` — fetch a Network Access Profile. */
  async fetchNetworkAccessProfile(
    sid: string,
    options: RequestOptions = {}
  ): Promise<NetworkAccessProfile> {
    return this.request(
      "GET",
      "/v1/NetworkAccessProfiles/{Sid}",
      { Sid: sid },
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/NetworkAccessProfiles/{Sid}` — update a Network Access Profile. */
  async updateNetworkAccessProfile(
    sid: string,
    params: UpdateNetworkAccessProfileParams = {},
    options: RequestOptions = {}
  ): Promise<NetworkAccessProfile> {
    return this.request(
      "POST",
      "/v1/NetworkAccessProfiles/{Sid}",
      { Sid: sid },
      {},
      { ...params },
      options
    );
  }

  /** `GET /v1/Networks` — list Networks. */
  async listNetwork(
    params: ListNetworkParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"networks", Network>> {
    return this.request("GET", "/v1/Networks", {}, { ...params }, undefined, options);
  }

  /** `GET /v1/Networks/{Sid}` — fetch a Network. */
  async fetchNetwork(sid: string, options: RequestOptions = {}): Promise<Network> {
    return this.request("GET", "/v1/Networks/{Sid}", { Sid: sid }, {}, undefined, options);
  }

  /** `GET /v1/SettingsUpdates` — list Settings Updates. */
  async listSettingsUpdate(
    params: ListSettingsUpdateParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"settings_updates", SettingsUpdate>> {
    return this.request("GET", "/v1/SettingsUpdates", {}, { ...params }, undefined, options);
  }

  /** `GET /v1/Sims` — list Super SIMs. */
  async listSim(
    params: ListSimParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"sims", Sim>> {
    return this.request("GET", "/v1/Sims", {}, { ...params }, undefined, options);
  }

  /** `POST /v1/Sims` — register a Super SIM to your Account. */
  async createSim(params: CreateSimParams, options: RequestOptions = {}): Promise<Sim> {
    return this.request("POST", "/v1/Sims", {}, {}, { ...params }, options);
  }

  /** `GET /v1/Sims/{Sid}` — fetch a Super SIM. */
  async fetchSim(sid: string, options: RequestOptions = {}): Promise<Sim> {
    return this.request("GET", "/v1/Sims/{Sid}", { Sid: sid }, {}, undefined, options);
  }

  /** `POST /v1/Sims/{Sid}` — update a Super SIM. */
  async updateSim(
    sid: string,
    params: UpdateSimParams = {},
    options: RequestOptions = {}
  ): Promise<Sim> {
    return this.request("POST", "/v1/Sims/{Sid}", { Sid: sid }, {}, { ...params }, options);
  }

  /** `GET /v1/Sims/{SimSid}/BillingPeriods` — list Billing Periods for a Super SIM. */
  async listBillingPeriod(
    simSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"billing_periods", BillingPeriod>> {
    return this.request(
      "GET",
      "/v1/Sims/{SimSid}/BillingPeriods",
      { SimSid: simSid },
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /v1/Sims/{SimSid}/IpAddresses` — list IP Addresses for a Super SIM. */
  async listSimIpAddress(
    simSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"ip_addresses", SimIpAddress>> {
    return this.request(
      "GET",
      "/v1/Sims/{SimSid}/IpAddresses",
      { SimSid: simSid },
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /v1/SmsCommands` — list SMS Commands. */
  async listSmsCommand(
    params: ListSmsCommandParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"sms_commands", SmsCommand>> {
    return this.request("GET", "/v1/SmsCommands", {}, { ...params }, undefined, options);
  }

  /** `POST /v1/SmsCommands` — send an SMS Command to a SIM. */
  async createSmsCommand(
    params: CreateSmsCommandParams,
    options: RequestOptions = {}
  ): Promise<SmsCommand> {
    return this.request("POST", "/v1/SmsCommands", {}, {}, { ...params }, options);
  }

  /** `GET /v1/SmsCommands/{Sid}` — fetch an SMS Command. */
  async fetchSmsCommand(sid: string, options: RequestOptions = {}): Promise<SmsCommand> {
    return this.request("GET", "/v1/SmsCommands/{Sid}", { Sid: sid }, {}, undefined, options);
  }

  /** `GET /v1/UsageRecords` — list Usage Records. */
  async listUsageRecord(
    params: ListUsageRecordParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"usage_records", UsageRecord>> {
    return this.request("GET", "/v1/UsageRecords", {}, { ...params }, undefined, options);
  }

  private request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    form: Record<string, FormValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);

    const attempt = async (index: number): Promise<T> => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const credentials = await this.currentCredentials();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let body: string | undefined;
        if (form !== undefined) {
          body = toFormBody(form).toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        if (credentials !== null) {
          const pair = `${sanitizeHeaderValue(credentials.accountSid)}:${sanitizeHeaderValue(
            credentials.authToken
          )}`;
          headers.set("Authorization", `Basic ${base64(pair)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.authProvider !== undefined) {
          this.invalidateCredentials();
        }
        if (RETRYABLE_STATUS.has(response.status) && index < this.maxRetries) {
          await sleep(this.retryDelay(response, index));
          return attempt(index + 1);
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw this.redactError(error);
        }
        if (index < this.maxRetries) {
          await sleep(this.baseDelayMs * (index + 1));
          return attempt(index + 1);
        }
        throw this.redactError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    };

    return attempt(0).catch((error: unknown) => {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(`Request failed: ${method} ${path}`);
    });
  }

  private retryDelay(response: Response, attemptIndex: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attemptIndex + 1);
  }
}

/** Convenience factory mirroring `new SupersimClient(options)`. */
export function createClient(options: ClientOptions = {}): SupersimClient {
  return new SupersimClient(options);
}
