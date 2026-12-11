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

/** Route table: operation id -> [HTTP method, OpenAPI path]. */
const ROUTES: Record<string, readonly [string, string]> = {
  ListEsimProfile: ["GET", "/v1/ESimProfiles"],
  CreateEsimProfile: ["POST", "/v1/ESimProfiles"],
  FetchEsimProfile: ["GET", "/v1/ESimProfiles/{Sid}"],
  ListFleet: ["GET", "/v1/Fleets"],
  CreateFleet: ["POST", "/v1/Fleets"],
  FetchFleet: ["GET", "/v1/Fleets/{Sid}"],
  UpdateFleet: ["POST", "/v1/Fleets/{Sid}"],
  ListIpCommand: ["GET", "/v1/IpCommands"],
  CreateIpCommand: ["POST", "/v1/IpCommands"],
  FetchIpCommand: ["GET", "/v1/IpCommands/{Sid}"],
  ListNetworkAccessProfile: ["GET", "/v1/NetworkAccessProfiles"],
  CreateNetworkAccessProfile: ["POST", "/v1/NetworkAccessProfiles"],
  ListNetworkAccessProfileNetwork: [
    "GET",
    "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks",
  ],
  CreateNetworkAccessProfileNetwork: [
    "POST",
    "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks",
  ],
  DeleteNetworkAccessProfileNetwork: [
    "DELETE",
    "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}",
  ],
  FetchNetworkAccessProfileNetwork: [
    "GET",
    "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}",
  ],
  FetchNetworkAccessProfile: ["GET", "/v1/NetworkAccessProfiles/{Sid}"],
  UpdateNetworkAccessProfile: ["POST", "/v1/NetworkAccessProfiles/{Sid}"],
  ListNetwork: ["GET", "/v1/Networks"],
  FetchNetwork: ["GET", "/v1/Networks/{Sid}"],
  ListSettingsUpdate: ["GET", "/v1/SettingsUpdates"],
  ListSim: ["GET", "/v1/Sims"],
  CreateSim: ["POST", "/v1/Sims"],
  FetchSim: ["GET", "/v1/Sims/{Sid}"],
  UpdateSim: ["POST", "/v1/Sims/{Sid}"],
  ListBillingPeriod: ["GET", "/v1/Sims/{SimSid}/BillingPeriods"],
  ListSimIpAddress: ["GET", "/v1/Sims/{SimSid}/IpAddresses"],
  ListSmsCommand: ["GET", "/v1/SmsCommands"],
  CreateSmsCommand: ["POST", "/v1/SmsCommands"],
  FetchSmsCommand: ["GET", "/v1/SmsCommands/{Sid}"],
  ListUsageRecord: ["GET", "/v1/UsageRecords"],
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(ROUTES).map(
  ([operationId, [method, path]]) => ({ method, path, operationId })
);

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
  return page[key] ?? [];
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
  /** Async credential source; concurrent callers share one in-flight refresh. */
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
const MAX_RETRY_AFTER_MS = 2_000;

/** Reject keys that could mutate object prototypes. */
export function assertSafeKey(key: string): void {
  if (POLLUTION_KEYS.has(key)) {
    throw new Error(`Prototype pollution blocked: ${key}`);
  }
}

/** Strip CR/LF and NUL characters so headers cannot be injected. */
function safeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function safeHeaderName(name: string): string {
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
    if (typeof current === "string" || current === null || typeof current !== "object") {
      continue;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    const depth = next.depth + 1;
    if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i += 1) {
        const item: unknown = current[i];
        if (typeof item === "string") {
          current[i] = redactSecrets(item, secrets);
        } else {
          stack.push({ value: item, depth });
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
        stack.push({ value: item, depth });
      }
    }
  }
  return value;
}

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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
const base64 = (input: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(input)));

/** Milliseconds requested by a `Retry-After` header, or 0 when absent/invalid. */
export function retryAfterMs(response: Response): number {
  const header = response.headers.get("Retry-After");
  if (header === null) {
    return 0;
  }
  if (/^\d+(?:\.\d+)?$/.test(header.trim())) {
    return Math.min(Number(header) * 1000, MAX_RETRY_AFTER_MS);
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_AFTER_MS);
}

/**
 * Credential cache with single-flight refresh.
 *
 * Concurrent callers share one in-flight provider call; a failure clears the
 * in-flight slot so the next caller retries, and {@link invalidate} bumps the
 * generation so a refresh that started before a 401 cannot repopulate the
 * cache with the stale token.
 */
export class TokenStore {
  private readonly provider: AuthProvider;
  private credentials: AuthCredentials | null = null;
  private refreshInFlight: Promise<AuthCredentials> | null = null;
  private tokenGeneration = 0;
  private readonly onRefresh: () => void;

  constructor(provider: AuthProvider, onRefresh: () => void = () => undefined) {
    this.provider = provider;
    this.onRefresh = onRefresh;
  }

  /** Provider calls started so far (useful for diagnostics). */
  get cached(): AuthCredentials | null {
    return this.credentials;
  }

  /** Resolve credentials, coalescing concurrent refreshes into one call. */
  async get(): Promise<AuthCredentials> {
    if (this.credentials !== null) {
      return this.credentials;
    }
    if (this.refreshInFlight === null) {
      const generation = this.tokenGeneration;
      this.onRefresh();
      this.refreshInFlight = Promise.resolve()
        .then(() => this.provider())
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
  invalidate(): void {
    this.tokenGeneration += 1;
    this.credentials = null;
  }
}

/** One executable operation row. */
interface Operation {
  readonly method: string;
  readonly path: string;
  readonly pathParams: readonly string[];
  readonly sendForm: boolean;
}

const OPERATIONS = new Map<string, Operation>();
for (const [operationId, [method, path]] of Object.entries(ROUTES)) {
  OPERATIONS.set(operationId, {
    method,
    path,
    pathParams: [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? ""),
    sendForm: method !== "GET" && method !== "DELETE",
  });
}

/**
 * Typed client for the Twilio Super SIM API.
 *
 * One generic request pipeline serves every operation; the operation table
 * (`ROUTES`) is the single source of truth for method, path and operation id.
 *
 * @example
 * const client = new SupersimClient({ accountSid, authToken });
 * const sims = await client.listSim({ PageSize: 10 });
 */
export class SupersimClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly tokens: TokenStore | null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  static {
    for (const operationId of OPERATIONS.keys()) {
      Object.defineProperty(SupersimClient.prototype, operationId, {
        value: function (this: SupersimClient, ...args: unknown[]): Promise<unknown> {
          const operation = OPERATIONS.get(operationId);
          if (operation === undefined) {
            throw new Error(`Unknown operation: ${operationId}`);
          }
          const pathParams: Record<string, string> = {};
          for (let i = 0; i < operation.pathParams.length; i += 1) {
            pathParams[operation.pathParams[i] ?? ""] = String(args[i]);
          }
          const params = (args[operation.pathParams.length] ?? {}) as Record<string, QueryValue>;
          const options = (args[operation.pathParams.length + 1] ?? {}) as RequestOptions;
          return operation.sendForm
            ? this.send(operation, pathParams, {}, params, options)
            : this.send(operation, pathParams, params, undefined, options);
        },
      });
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.tokens =
      options.authProvider === undefined ? null : new TokenStore(options.authProvider);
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
    if (url.origin !== new URL(base).origin) {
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

  /** Resolve credentials for one request (static Basic auth or provider). */
  private async currentCredentials(): Promise<AuthCredentials | null> {
    if (this.tokens !== null) {
      return this.tokens.get();
    }
    if (this.accountSid === undefined || this.authToken === undefined) {
      return null;
    }
    return { accountSid: this.accountSid, authToken: this.authToken };
  }

  /** Replace leaked credentials with a marker before an error escapes. */
  private redactError(error: unknown): unknown {
    const secrets = [this.authToken, this.accountSid, this.tokens?.cached?.authToken];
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
    }
    return error;
  }

  /** Build request headers, including Basic auth when credentials exist. */
  private async requestHeaders(form: Record<string, FormValue> | undefined): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(safeHeaderName(key), safeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (form !== undefined) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
    }
    const credentials = await this.currentCredentials();
    if (credentials !== null) {
      const pair = `${safeHeaderValue(credentials.accountSid)}:${safeHeaderValue(
        credentials.authToken
      )}`;
      headers.set("Authorization", `Basic ${base64(pair)}`);
    }
    return headers;
  }

  /** Execute one operation with timeout, retries and redaction. */
  private async send(
    operation: Operation,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    form: Record<string, FormValue> | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(operation.path, pathParams, query);
    const body = form === undefined ? undefined : toFormBody(form).toString();
    for (let index = 0; ; index += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let wait: number | null = null;
      try {
        const headers = await this.requestHeaders(form);
        const response = await this.fetchFn(url, {
          method: operation.method,
          headers,
          body,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed;
        }
        if (response.status === 401) {
          this.tokens?.invalidate();
        }
        if (RETRYABLE_STATUS.has(response.status) && index < this.maxRetries) {
          wait = retryAfterMs(response) || this.baseDelayMs * (index + 1);
        } else {
          throw new ApiError(
            `HTTP ${response.status} for ${operation.method} ${operation.path}`,
            response.status,
            parsed
          );
        }
      } catch (error) {
        if (error instanceof ApiError || index >= this.maxRetries) {
          const reason = timedOut ? `request timed out after ${this.timeoutMs}ms` : "";
          const failure = reason.length > 0 && error instanceof Error ? new Error(reason) : error;
          throw this.redactError(failure);
        }
        wait = this.baseDelayMs * (index + 1);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
      if (wait !== null) {
        await delay(wait);
      }
    }
  }
}

/**
 * Typed operation signature for every row of `ROUTES`, merged into
 * {@link SupersimClient}. These declarations are erased at build time; the
 * runtime implementation is installed once from the table.
 */
export interface SupersimClient {
  /** `GET /v1/ESimProfiles` — list eSIM Profiles. */
  listEsimProfile(
    params?: ListEsimProfileParams,
    options?: RequestOptions
  ): Promise<Page<"esim_profiles", EsimProfile>>;
  /** `POST /v1/ESimProfiles` — order an eSIM Profile. */
  createEsimProfile(params?: CreateEsimProfileParams, options?: RequestOptions): Promise<EsimProfile>;
  /** `GET /v1/ESimProfiles/{Sid}` — fetch an eSIM Profile. */
  fetchEsimProfile(sid: string, options?: RequestOptions): Promise<EsimProfile>;
  /** `GET /v1/Fleets` — list Fleets. */
  listFleet(params?: ListFleetParams, options?: RequestOptions): Promise<Page<"fleets", Fleet>>;
  /** `POST /v1/Fleets` — create a Fleet. */
  createFleet(params: CreateFleetParams, options?: RequestOptions): Promise<Fleet>;
  /** `GET /v1/Fleets/{Sid}` — fetch a Fleet. */
  fetchFleet(sid: string, options?: RequestOptions): Promise<Fleet>;
  /** `POST /v1/Fleets/{Sid}` — update a Fleet. */
  updateFleet(sid: string, params?: UpdateFleetParams, options?: RequestOptions): Promise<Fleet>;
  /** `GET /v1/IpCommands` — list IP Commands. */
  listIpCommand(
    params?: ListIpCommandParams,
    options?: RequestOptions
  ): Promise<Page<"ip_commands", IpCommand>>;
  /** `POST /v1/IpCommands` — send an IP Command to a Super SIM. */
  createIpCommand(params: CreateIpCommandParams, options?: RequestOptions): Promise<IpCommand>;
  /** `GET /v1/IpCommands/{Sid}` — fetch an IP Command. */
  fetchIpCommand(sid: string, options?: RequestOptions): Promise<IpCommand>;
  /** `GET /v1/NetworkAccessProfiles` — list Network Access Profiles. */
  listNetworkAccessProfile(
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Page<"network_access_profiles", NetworkAccessProfile>>;
  /** `POST /v1/NetworkAccessProfiles` — create a Network Access Profile. */
  createNetworkAccessProfile(
    params?: CreateNetworkAccessProfileParams,
    options?: RequestOptions
  ): Promise<NetworkAccessProfile>;
  /** `GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks` — list attached Networks. */
  listNetworkAccessProfileNetwork(
    networkAccessProfileSid: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Page<"networks", NetworkAccessProfileNetwork>>;
  /** `POST /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks` — attach a Network. */
  createNetworkAccessProfileNetwork(
    networkAccessProfileSid: string,
    params: CreateNetworkAccessProfileNetworkParams,
    options?: RequestOptions
  ): Promise<NetworkAccessProfileNetwork>;
  /** `DELETE /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}` — detach a Network. */
  deleteNetworkAccessProfileNetwork(
    networkAccessProfileSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}` — fetch an attached Network. */
  fetchNetworkAccessProfileNetwork(
    networkAccessProfileSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<NetworkAccessProfileNetwork>;
  /** `GET /v1/NetworkAccessProfiles/{Sid}` — fetch a Network Access Profile. */
  fetchNetworkAccessProfile(sid: string, options?: RequestOptions): Promise<NetworkAccessProfile>;
  /** `POST /v1/NetworkAccessProfiles/{Sid}` — update a Network Access Profile. */
  updateNetworkAccessProfile(
    sid: string,
    params?: UpdateNetworkAccessProfileParams,
    options?: RequestOptions
  ): Promise<NetworkAccessProfile>;
  /** `GET /v1/Networks` — list Networks. */
  listNetwork(params?: ListNetworkParams, options?: RequestOptions): Promise<Page<"networks", Network>>;
  /** `GET /v1/Networks/{Sid}` — fetch a Network. */
  fetchNetwork(sid: string, options?: RequestOptions): Promise<Network>;
  /** `GET /v1/SettingsUpdates` — list Settings Updates. */
  listSettingsUpdate(
    params?: ListSettingsUpdateParams,
    options?: RequestOptions
  ): Promise<Page<"settings_updates", SettingsUpdate>>;
  /** `GET /v1/Sims` — list Super SIMs. */
  listSim(params?: ListSimParams, options?: RequestOptions): Promise<Page<"sims", Sim>>;
  /** `POST /v1/Sims` — register a Super SIM to your Account. */
  createSim(params: CreateSimParams, options?: RequestOptions): Promise<Sim>;
  /** `GET /v1/Sims/{Sid}` — fetch a Super SIM. */
  fetchSim(sid: string, options?: RequestOptions): Promise<Sim>;
  /** `POST /v1/Sims/{Sid}` — update a Super SIM. */
  updateSim(sid: string, params?: UpdateSimParams, options?: RequestOptions): Promise<Sim>;
  /** `GET /v1/Sims/{SimSid}/BillingPeriods` — list Billing Periods for a Super SIM. */
  listBillingPeriod(
    simSid: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Page<"billing_periods", BillingPeriod>>;
  /** `GET /v1/Sims/{SimSid}/IpAddresses` — list IP Addresses for a Super SIM. */
  listSimIpAddress(
    simSid: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Page<"ip_addresses", SimIpAddress>>;
  /** `GET /v1/SmsCommands` — list SMS Commands. */
  listSmsCommand(
    params?: ListSmsCommandParams,
    options?: RequestOptions
  ): Promise<Page<"sms_commands", SmsCommand>>;
  /** `POST /v1/SmsCommands` — send an SMS Command to a SIM. */
  createSmsCommand(params: CreateSmsCommandParams, options?: RequestOptions): Promise<SmsCommand>;
  /** `GET /v1/SmsCommands/{Sid}` — fetch an SMS Command. */
  fetchSmsCommand(sid: string, options?: RequestOptions): Promise<SmsCommand>;
  /** `GET /v1/UsageRecords` — list Usage Records. */
  listUsageRecord(
    params?: ListUsageRecordParams,
    options?: RequestOptions
  ): Promise<Page<"usage_records", UsageRecord>>;
}

/** Convenience factory mirroring `new SupersimClient(options)`. */
export function createClient(options: ClientOptions = {}): SupersimClient {
  return new SupersimClient(options);
}

// The dispatch table is keyed by OpenAPI operation id; expose every operation
// under the camelCase method name declared by the interface above.
for (const operationId of OPERATIONS.keys()) {
  const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  const descriptor = Object.getOwnPropertyDescriptor(SupersimClient.prototype, operationId);
  if (descriptor !== undefined) {
    Object.defineProperty(SupersimClient.prototype, name, descriptor);
  }
}
