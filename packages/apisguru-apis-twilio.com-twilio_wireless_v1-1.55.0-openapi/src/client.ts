/**
 * Zero-dependency TypeScript SDK for the Twilio Programmable Wireless API
 * (`apisguru-apis-twilio.com-twilio_wireless_v1-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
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
  { method: "GET", path: "/v1/Commands", operationId: "ListCommand" },
  { method: "POST", path: "/v1/Commands", operationId: "CreateCommand" },
  { method: "DELETE", path: "/v1/Commands/{Sid}", operationId: "DeleteCommand" },
  { method: "GET", path: "/v1/Commands/{Sid}", operationId: "FetchCommand" },
  { method: "GET", path: "/v1/RatePlans", operationId: "ListRatePlan" },
  { method: "POST", path: "/v1/RatePlans", operationId: "CreateRatePlan" },
  { method: "DELETE", path: "/v1/RatePlans/{Sid}", operationId: "DeleteRatePlan" },
  { method: "GET", path: "/v1/RatePlans/{Sid}", operationId: "FetchRatePlan" },
  { method: "POST", path: "/v1/RatePlans/{Sid}", operationId: "UpdateRatePlan" },
  { method: "GET", path: "/v1/Sims", operationId: "ListSim" },
  { method: "DELETE", path: "/v1/Sims/{Sid}", operationId: "DeleteSim" },
  { method: "GET", path: "/v1/Sims/{Sid}", operationId: "FetchSim" },
  { method: "POST", path: "/v1/Sims/{Sid}", operationId: "UpdateSim" },
  { method: "GET", path: "/v1/Sims/{SimSid}/DataSessions", operationId: "ListDataSession" },
  { method: "GET", path: "/v1/Sims/{SimSid}/UsageRecords", operationId: "ListUsageRecord" },
  { method: "GET", path: "/v1/UsageRecords", operationId: "ListAccountUsageRecord" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** HTTP verb used by the API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

/** A single query-string or form-encoded parameter value. */
export type ParamValue = string | number | boolean | readonly string[] | null | undefined;

/** Map of parameter names to values. */
export type ParamMap = Record<string, ParamValue>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio Auth Token used for HTTP Basic authentication. */
  authToken?: string;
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

/** Twilio pagination metadata. */
export interface PageMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** A machine-to-machine command sent to or from a device. */
export interface CommandResource {
  readonly account_sid?: string | null;
  readonly command?: string | null;
  readonly command_mode?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly delivery_receipt_requested?: boolean | null;
  readonly direction?: string | null;
  readonly sid?: string | null;
  readonly sim_sid?: string | null;
  readonly status?: string | null;
  readonly transport?: string | null;
  readonly url?: string | null;
}

/** Capabilities and restrictions for SIMs. */
export interface RatePlanResource {
  readonly account_sid?: string | null;
  readonly data_enabled?: boolean | null;
  readonly data_limit?: number | null;
  readonly data_metering?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly international_roaming?: readonly string[] | null;
  readonly international_roaming_data_limit?: number | null;
  readonly messaging_enabled?: boolean | null;
  readonly national_roaming_data_limit?: number | null;
  readonly national_roaming_enabled?: boolean | null;
  readonly sid?: string | null;
  readonly unique_name?: string | null;
  readonly url?: string | null;
  readonly voice_enabled?: boolean | null;
}

/** A Programmable Wireless SIM. */
export interface SimResource {
  readonly account_sid?: string | null;
  readonly commands_callback_method?: string | null;
  readonly commands_callback_url?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly e_id?: string | null;
  readonly friendly_name?: string | null;
  readonly iccid?: string | null;
  readonly ip_address?: string | null;
  readonly links?: Readonly<Record<string, string>> | null;
  readonly rate_plan_sid?: string | null;
  readonly reset_status?: string | null;
  readonly sid?: string | null;
  readonly sms_fallback_method?: string | null;
  readonly sms_fallback_url?: string | null;
  readonly sms_method?: string | null;
  readonly sms_url?: string | null;
  readonly status?: string | null;
  readonly unique_name?: string | null;
  readonly url?: string | null;
  readonly voice_fallback_method?: string | null;
  readonly voice_fallback_url?: string | null;
  readonly voice_method?: string | null;
  readonly voice_url?: string | null;
}

/** A data session of a SIM. */
export interface DataSessionResource {
  readonly account_sid?: string | null;
  readonly cell_id?: string | null;
  readonly cell_location_estimate?: Readonly<Record<string, unknown>> | null;
  readonly end?: string | null;
  readonly imei?: string | null;
  readonly last_updated?: string | null;
  readonly operator_country?: string | null;
  readonly operator_mcc?: string | null;
  readonly operator_mnc?: string | null;
  readonly operator_name?: string | null;
  readonly packets_downloaded?: number | null;
  readonly packets_uploaded?: number | null;
  readonly radio_link?: string | null;
  readonly sid?: string | null;
  readonly sim_sid?: string | null;
  readonly start?: string | null;
}

/** Reporting period of a usage record. */
export interface UsagePeriod {
  readonly start?: string;
  readonly end?: string;
}

/** Usage information for a single SIM. */
export interface SimUsageRecordResource {
  readonly account_sid?: string | null;
  readonly commands?: Readonly<Record<string, unknown>> | null;
  readonly data?: Readonly<Record<string, unknown>> | null;
  readonly period?: UsagePeriod | null;
  readonly sim_sid?: string | null;
}

/** Aggregated usage information for an account. */
export interface AccountUsageRecordResource {
  readonly account_sid?: string | null;
  readonly commands?: Readonly<Record<string, unknown>> | null;
  readonly data?: Readonly<Record<string, unknown>> | null;
  readonly period?: UsagePeriod | null;
}

/** Paginated Commands response. */
export interface CommandList {
  readonly commands?: readonly CommandResource[];
  readonly meta?: PageMeta;
}

/** Paginated RatePlans response. */
export interface RatePlanList {
  readonly rate_plans?: readonly RatePlanResource[];
  readonly meta?: PageMeta;
}

/** Paginated Sims response. */
export interface SimList {
  readonly sims?: readonly SimResource[];
  readonly meta?: PageMeta;
}

/** Paginated DataSessions response. */
export interface DataSessionList {
  readonly data_sessions?: readonly DataSessionResource[];
  readonly meta?: PageMeta;
}

/** Paginated SIM UsageRecords response. */
export interface SimUsageRecordList {
  readonly usage_records?: readonly SimUsageRecordResource[];
  readonly meta?: PageMeta;
}

/** Paginated account UsageRecords response. */
export interface AccountUsageRecordList {
  readonly usage_records?: readonly AccountUsageRecordResource[];
  readonly meta?: PageMeta;
}

/** Callback verbs accepted by Twilio for `CallbackMethod` style fields. */
export type CallbackMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** `command_mode` values. */
export type CommandMode = "text" | "binary";

/** `command` status values. */
export type CommandStatus = "queued" | "sent" | "delivered" | "received" | "failed";

/** `command` direction values. */
export type CommandDirection = "from_sim" | "to_sim";

/** `command` transport values. */
export type CommandTransport = "sms" | "ip";

/** `sim` status values. */
export type SimStatus =
  | "new"
  | "ready"
  | "active"
  | "suspended"
  | "deactivated"
  | "canceled"
  | "scheduled"
  | "updating";

/** Usage record granularity values. */
export type UsageGranularity = "hourly" | "daily" | "all";

/** Shared list paging parameters. */
export type PageParams = {
  /** How many resources to return in each list page (default 50, max 1000). */
  PageSize?: number;
  /** The page index. */
  Page?: number;
  /** The page token provided by the API. */
  PageToken?: string;
};

/** Parameters of `ListCommand`. */
export type ListCommandParams = PageParams & {
  /** The `sid` or `unique_name` of the Sim resource to read. */
  Sim?: string;
  /** The status of the resources to read. */
  Status?: CommandStatus;
  /** Only return Commands with this direction value. */
  Direction?: CommandDirection;
  /** Only return Commands with this transport value. */
  Transport?: CommandTransport;
};

/** Parameters of `CreateCommand`. */
export type CreateCommandParams = {
  /** The message body of the Command. */
  Command: string;
  /** The HTTP method used to call `callback_url`. */
  CallbackMethod?: CallbackMethod;
  /** The URL called when the Command has finished sending. */
  CallbackUrl?: string;
  /** The mode to use when sending the SMS message. */
  CommandMode?: CommandMode;
  /** Whether to request a delivery receipt from the recipient. */
  DeliveryReceiptRequested?: boolean;
  /** Whether to include the SID of the command in the message body. */
  IncludeSid?: string;
  /** The `sid` or `unique_name` of the SIM to send the Command to. */
  Sim?: string;
};

/** Parameters of `CreateRatePlan`. */
export type CreateRatePlanParams = {
  /** Whether SIMs can use GPRS/3G/4G/LTE data connectivity. */
  DataEnabled?: boolean;
  /** Total monthly data usage in Megabytes on the home network. */
  DataLimit?: number;
  /** The model used to meter data usage. */
  DataMetering?: string;
  /** A descriptive string for the resource. */
  FriendlyName?: string;
  /** Services usable outside of the United States. */
  InternationalRoaming?: readonly string[];
  /** Total monthly data usage in Megabytes while roaming abroad. */
  InternationalRoamingDataLimit?: number;
  /** Whether SIMs can send and receive SMS. */
  MessagingEnabled?: boolean;
  /** Total monthly data usage in Megabytes on non-home networks. */
  NationalRoamingDataLimit?: number;
  /** Whether SIMs can roam on non-home networks. */
  NationalRoamingEnabled?: boolean;
  /** An application-defined unique identifier for the resource. */
  UniqueName?: string;
  /** Deprecated. */
  VoiceEnabled?: boolean;
};

/** Parameters of `UpdateRatePlan`. */
export type UpdateRatePlanParams = {
  /** A descriptive string for the resource. */
  FriendlyName?: string;
  /** An application-defined unique identifier for the resource. */
  UniqueName?: string;
};

/** Parameters of `ListSim`. */
export type ListSimParams = PageParams & {
  /** Only return Sim resources with this status. */
  Status?: SimStatus;
  /** Only return Sim resources with this ICCID. */
  Iccid?: string;
  /** The SID or unique name of a RatePlan resource. */
  RatePlan?: string;
  /** Deprecated. */
  EId?: string;
  /** Only return Sim resources with this registration code. */
  SimRegistrationCode?: string;
};

/** Parameters of `UpdateSim`. */
export type UpdateSimParams = {
  /** The Account SID the Sim resource should belong to. */
  AccountSid?: string;
  /** The HTTP method used to call `callback_url`. */
  CallbackMethod?: CallbackMethod;
  /** The URL called when the SIM has finished updating. */
  CallbackUrl?: string;
  /** The HTTP method used to call `commands_callback_url`. */
  CommandsCallbackMethod?: CallbackMethod;
  /** The URL called when the SIM sends a Command. */
  CommandsCallbackUrl?: string;
  /** A descriptive string for the Sim resource. */
  FriendlyName?: string;
  /** The SID or unique name of the RatePlan to assign. */
  RatePlan?: string;
  /** Set to `resetting` to initiate a connectivity reset. */
  ResetStatus?: "resetting";
  /** The HTTP method used to call `sms_fallback_url`. */
  SmsFallbackMethod?: CallbackMethod;
  /** The URL called when an error occurs on `sms_url`. */
  SmsFallbackUrl?: string;
  /** The HTTP method used to call `sms_url`. */
  SmsMethod?: CallbackMethod;
  /** The URL called for SMS messages that are not Commands. */
  SmsUrl?: string;
  /** The new status of the Sim resource. */
  Status?: SimStatus;
  /** An application-defined unique identifier for the resource. */
  UniqueName?: string;
  /** Deprecated. */
  VoiceFallbackMethod?: CallbackMethod;
  /** Deprecated. */
  VoiceFallbackUrl?: string;
  /** Deprecated. */
  VoiceMethod?: CallbackMethod;
  /** Deprecated. */
  VoiceUrl?: string;
};

/** Parameters of `ListUsageRecord`. */
export type ListUsageRecordParams = PageParams & {
  /** Only include usage that occurred on or before this date. */
  End?: string;
  /** Only include usage that occurred on or after this date. */
  Start?: string;
  /** How to summarize the usage by time. */
  Granularity?: UsageGranularity;
};

/** Parameters of `ListAccountUsageRecord`. */
export type ListAccountUsageRecordParams = ListUsageRecordParams;

const DEFAULT_BASE_URL = "https://wireless.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COMMANDS_PATH = "/v1/Commands";
const COMMAND_PATH = "/v1/Commands/{Sid}";
const RATE_PLANS_PATH = "/v1/RatePlans";
const RATE_PLAN_PATH = "/v1/RatePlans/{Sid}";
const SIMS_PATH = "/v1/Sims";
const SIM_PATH = "/v1/Sims/{Sid}";
const DATA_SESSIONS_PATH = "/v1/Sims/{SimSid}/DataSessions";
const SIM_USAGE_PATH = "/v1/Sims/{SimSid}/UsageRecords";
const ACCOUNT_USAGE_PATH = "/v1/UsageRecords";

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

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (match: string, name: string): string => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function applyParams(target: URLSearchParams, params: ParamMap): void {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const item of value) {
        target.append(key, item);
      }
    } else {
      target.set(key, String(value));
    }
  }
}

function encodeForm(form: ParamMap): string {
  const params = new URLSearchParams();
  applyParams(params, form);
  return params.toString();
}

function basicAuth(accountSid: string, authToken: string): string {
  return `Basic ${btoa(`${accountSid}:${authToken}`)}`;
}

/**
 * Typed client for the Twilio Programmable Wireless API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const sims = await client.listSim({ Status: "active" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: ParamMap): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (query) {
      applyParams(url.searchParams, query);
    }
    return url;
  }

  /** `GET /v1/Commands` - retrieve a list of Commands from your account. */
  async listCommand(params: ListCommandParams = {}, options: RequestOptions = {}): Promise<CommandList> {
    return this.request<CommandList>("GET", COMMANDS_PATH, params, undefined, options);
  }

  /** `POST /v1/Commands` - send a Command to a Sim. */
  async createCommand(params: CreateCommandParams, options: RequestOptions = {}): Promise<CommandResource> {
    return this.request<CommandResource>("POST", COMMANDS_PATH, undefined, params, options);
  }

  /** `DELETE /v1/Commands/{Sid}` - delete a Command instance from your account. */
  async deleteCommand(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(COMMAND_PATH, { Sid: sid }), undefined, undefined, options);
  }

  /** `GET /v1/Commands/{Sid}` - fetch a Command instance from your account. */
  async fetchCommand(sid: string, options: RequestOptions = {}): Promise<CommandResource> {
    return this.request<CommandResource>("GET", fillPath(COMMAND_PATH, { Sid: sid }), undefined, undefined, options);
  }

  /** `GET /v1/RatePlans` - list RatePlans. */
  async listRatePlan(params: PageParams = {}, options: RequestOptions = {}): Promise<RatePlanList> {
    return this.request<RatePlanList>("GET", RATE_PLANS_PATH, params, undefined, options);
  }

  /** `POST /v1/RatePlans` - create a RatePlan. */
  async createRatePlan(
    params: CreateRatePlanParams = {},
    options: RequestOptions = {}
  ): Promise<RatePlanResource> {
    return this.request<RatePlanResource>("POST", RATE_PLANS_PATH, undefined, params, options);
  }

  /** `DELETE /v1/RatePlans/{Sid}` - delete a RatePlan. */
  async deleteRatePlan(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(RATE_PLAN_PATH, { Sid: sid }), undefined, undefined, options);
  }

  /** `GET /v1/RatePlans/{Sid}` - fetch a RatePlan. */
  async fetchRatePlan(sid: string, options: RequestOptions = {}): Promise<RatePlanResource> {
    return this.request<RatePlanResource>("GET", fillPath(RATE_PLAN_PATH, { Sid: sid }), undefined, undefined, options);
  }

  /** `POST /v1/RatePlans/{Sid}` - update a RatePlan. */
  async updateRatePlan(
    sid: string,
    params: UpdateRatePlanParams = {},
    options: RequestOptions = {}
  ): Promise<RatePlanResource> {
    return this.request<RatePlanResource>(
      "POST",
      fillPath(RATE_PLAN_PATH, { Sid: sid }),
      undefined,
      params,
      options
    );
  }

  /** `GET /v1/Sims` - retrieve a list of Sim resources on your Account. */
  async listSim(params: ListSimParams = {}, options: RequestOptions = {}): Promise<SimList> {
    return this.request<SimList>("GET", SIMS_PATH, params, undefined, options);
  }

  /** `DELETE /v1/Sims/{Sid}` - delete a Sim resource on your Account. */
  async deleteSim(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(SIM_PATH, { Sid: sid }), undefined, undefined, options);
  }

  /** `GET /v1/Sims/{Sid}` - fetch a Sim resource on your Account. */
  async fetchSim(sid: string, options: RequestOptions = {}): Promise<SimResource> {
    return this.request<SimResource>("GET", fillPath(SIM_PATH, { Sid: sid }), undefined, undefined, options);
  }

  /** `POST /v1/Sims/{Sid}` - update the given properties of a Sim resource. */
  async updateSim(sid: string, params: UpdateSimParams = {}, options: RequestOptions = {}): Promise<SimResource> {
    return this.request<SimResource>("POST", fillPath(SIM_PATH, { Sid: sid }), undefined, params, options);
  }

  /** `GET /v1/Sims/{SimSid}/DataSessions` - list Data Sessions of a Sim. */
  async listDataSession(
    simSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<DataSessionList> {
    return this.request<DataSessionList>(
      "GET",
      fillPath(DATA_SESSIONS_PATH, { SimSid: simSid }),
      params,
      undefined,
      options
    );
  }

  /** `GET /v1/Sims/{SimSid}/UsageRecords` - list Usage Records of a Sim. */
  async listUsageRecord(
    simSid: string,
    params: ListUsageRecordParams = {},
    options: RequestOptions = {}
  ): Promise<SimUsageRecordList> {
    return this.request<SimUsageRecordList>(
      "GET",
      fillPath(SIM_USAGE_PATH, { SimSid: simSid }),
      params,
      undefined,
      options
    );
  }

  /** `GET /v1/UsageRecords` - aggregated Usage information for all SIMs on an Account. */
  async listAccountUsageRecord(
    params: ListAccountUsageRecordParams = {},
    options: RequestOptions = {}
  ): Promise<AccountUsageRecordList> {
    return this.request<AccountUsageRecordList>("GET", ACCOUNT_USAGE_PATH, params, undefined, options);
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    query: ParamMap | undefined,
    form: ParamMap | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const body = form ? encodeForm(form) : undefined;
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
        if (this.accountSid && this.authToken) {
          headers.set("Authorization", basicAuth(this.accountSid, this.authToken));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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
