/**
 * Zero-dependency TypeScript SDK for the Twilio Super SIM API.
 *
 * Every operation is one row of the endpoint table; a single generic request
 * pipeline built on Web Standards (`fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController`, `TextEncoder`, `btoa`) serves them all.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `METHOD path operationId` rows covering the whole OpenAPI document. */
const TABLE = `
GET /v1/ESimProfiles ListEsimProfile
POST /v1/ESimProfiles CreateEsimProfile
GET /v1/ESimProfiles/{Sid} FetchEsimProfile
GET /v1/Fleets ListFleet
POST /v1/Fleets CreateFleet
GET /v1/Fleets/{Sid} FetchFleet
POST /v1/Fleets/{Sid} UpdateFleet
GET /v1/IpCommands ListIpCommand
POST /v1/IpCommands CreateIpCommand
GET /v1/IpCommands/{Sid} FetchIpCommand
GET /v1/NetworkAccessProfiles ListNetworkAccessProfile
POST /v1/NetworkAccessProfiles CreateNetworkAccessProfile
GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks ListNetworkAccessProfileNetwork
POST /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks CreateNetworkAccessProfileNetwork
DELETE /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid} DeleteNetworkAccessProfileNetwork
GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid} FetchNetworkAccessProfileNetwork
GET /v1/NetworkAccessProfiles/{Sid} FetchNetworkAccessProfile
POST /v1/NetworkAccessProfiles/{Sid} UpdateNetworkAccessProfile
GET /v1/Networks ListNetwork
GET /v1/Networks/{Sid} FetchNetwork
GET /v1/SettingsUpdates ListSettingsUpdate
GET /v1/Sims ListSim
POST /v1/Sims CreateSim
GET /v1/Sims/{Sid} FetchSim
POST /v1/Sims/{Sid} UpdateSim
GET /v1/Sims/{SimSid}/BillingPeriods ListBillingPeriod
GET /v1/Sims/{SimSid}/IpAddresses ListSimIpAddress
GET /v1/SmsCommands ListSmsCommand
POST /v1/SmsCommands CreateSmsCommand
GET /v1/SmsCommands/{Sid} FetchSmsCommand
GET /v1/UsageRecords ListUsageRecord
`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.trim()
  .split("\n")
  .map((row) => row.split(" "))
  .map(([method = "", path = "", operationId = ""]) => ({ method, path, operationId }));

const PARAM = /\{(\w+)\}/g;

/** Names of the `{Path}` parameters of one OpenAPI path template. */
const paramsOf = (path: string): readonly string[] =>
  [...path.matchAll(PARAM)].map((match) => match[1] ?? "");

/** Operation id -> camelCase method name. */
const camel = (id: string): string => id.charAt(0).toLowerCase() + id.slice(1);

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

const BASE = "https://supersim.twilio.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const UNSAFE = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:\.\.|[\\/]|%2e|%2f|%5c|%00)/i;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const MARK = "[REDACTED]";
const MAX_DEPTH = 12;
const MAX_WAIT = 2_000;

/** Reject keys that could mutate object prototypes. */
export function assertSafeKey(key: string): void {
  if (UNSAFE.has(key)) {
    throw new Error(`Prototype pollution blocked: ${key}`);
  }
}

/** Replace any known secret with a fixed marker before it reaches a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 3) {
      out = out.split(secret).join(MARK);
    }
  }
  return out;
}

/** Recursively redact secrets from an arbitrary parsed response body. */
export function redactValue(
  value: unknown,
  secrets: readonly (string | undefined)[],
  depth = 0
): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (value === null || typeof value !== "object" || depth > MAX_DEPTH) {
    return value;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    record[key] = redactValue(record[key], secrets, depth + 1);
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
  if (TRAVERSAL.test(value) || CONTROL.test(value)) {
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

function headerValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Base64-encode a UTF-8 string without Node-only globals. */
const base64 = (input: string): string => btoa(String.fromCharCode(...new TextEncoder().encode(input)));

/** Milliseconds requested by a `Retry-After` header, or 0 when absent/invalid. */
export function retryAfterMs(response: Response): number {
  const header = response.headers.get("Retry-After");
  if (header === null) {
    return 0;
  }
  if (/^\d+(?:\.\d+)?$/.test(header.trim())) {
    return Math.min(Number(header) * 1000, MAX_WAIT);
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.min(Math.max(date - Date.now(), 0), MAX_WAIT);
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
  private readonly p: AuthProvider;
  private c: AuthCredentials | null = null;
  private f: Promise<AuthCredentials> | null = null;
  private g = 0;

  constructor(provider: AuthProvider) {
    this.p = provider;
  }

  /** Credentials currently cached, if any. */
  get cached(): AuthCredentials | null {
    return this.c;
  }

  /** Resolve credentials, coalescing concurrent refreshes into one call. */
  async get(): Promise<AuthCredentials> {
    if (this.c !== null) {
      return this.c;
    }
    if (this.f === null) {
      const g = this.g;
      this.f = Promise.resolve()
        .then(() => this.p())
        .then((fresh) => {
          if (g === this.g) {
            this.c = fresh;
          }
          return fresh;
        })
        .finally(() => {
          this.f = null;
        });
    }
    return this.f;
  }

  /** Force the next request to fetch fresh credentials. */
  invalidate(): void {
    this.g += 1;
    this.c = null;
  }
}

/**
 * Typed client for the Twilio Super SIM API.
 *
 * One generic request pipeline serves every operation; {@link SDK_ENDPOINTS}
 * is the single source of truth for method, path and operation id.
 *
 * @example
 * const client = new SupersimClient({ accountSid, authToken });
 * const sims = await client.listSim({ PageSize: 10 });
 */
export class SupersimClient {
  readonly baseUrl: string;
  private s: string | undefined;
  private t: string | undefined;
  private k: TokenStore | null;
  private h: Readonly<Record<string, string>>;
  private to: number;
  private r: number;
  private d: number;
  private f: FetchLike;

  static {
    for (const { method, path, operationId } of SDK_ENDPOINTS) {
      const names = paramsOf(path);
      const form = method !== "GET" && method !== "DELETE";
      Object.defineProperty(SupersimClient.prototype, camel(operationId), {
        value(this: SupersimClient, ...args: unknown[]): Promise<unknown> {
          const pathParams: Record<string, string> = {};
          names.forEach((name, i) => {
            pathParams[name] = String(args[i]);
          });
          const params = (args[names.length] ?? {}) as Record<string, QueryValue>;
          const options = (args[names.length + 1] ?? {}) as RequestOptions;
          return form
            ? this.send(method, path, pathParams, {}, params, options)
            : this.send(method, path, pathParams, params, undefined, options);
        },
      });
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.s = options.accountSid;
    this.t = options.authToken;
    this.k = options.authProvider === undefined ? null : new TokenStore(options.authProvider);
    this.h = options.headers ?? {};
    this.to = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(PARAM, (_match, name: string) => {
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
  private async creds(): Promise<AuthCredentials | null> {
    if (this.k !== null) {
      return this.k.get();
    }
    if (this.s === undefined || this.t === undefined) {
      return null;
    }
    return { accountSid: this.s, authToken: this.t };
  }

  /** Replace leaked credentials with a marker before an error escapes. */
  private redact(error: unknown): unknown {
    const secrets = [this.t, this.s, this.k?.cached?.authToken];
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
  private async headers(form: Record<string, FormValue> | undefined): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.h)) {
      if (!HEADER_NAME.test(key)) {
        throw new Error("Invalid header name");
      }
      headers.set(key, headerValue(value));
    }
    headers.set("Accept", "application/json");
    if (form !== undefined) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
    }
    const credentials = await this.creds();
    if (credentials !== null) {
      const pair = `${headerValue(credentials.accountSid)}:${headerValue(credentials.authToken)}`;
      headers.set("Authorization", `Basic ${base64(pair)}`);
    }
    return headers;
  }

  /** Execute one operation with timeout, retries and redaction. */
  private async send(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    form: Record<string, FormValue> | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, pathParams, query);
    const body = form === undefined ? undefined : toFormBody(form).toString();
    for (let index = 0; ; index += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.to);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      let wait: number | null = null;
      try {
        const headers = await this.headers(form);
        const response = await this.f(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed;
        }
        if (response.status === 401) {
          this.k?.invalidate();
        }
        if (RETRYABLE.has(response.status) && index < this.r) {
          wait = retryAfterMs(response) || this.d * (index + 1);
        } else {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError || index >= this.r) {
          const reason = timedOut ? `request timed out after ${this.to}ms` : "";
          const failure = reason.length > 0 && error instanceof Error ? new Error(reason) : error;
          throw this.redact(failure);
        }
        wait = this.d * (index + 1);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
      if (wait !== null) {
        await delay(wait);
      }
    }
  }
}

/**
 * Typed operation signature for every row of the endpoint table, merged into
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
