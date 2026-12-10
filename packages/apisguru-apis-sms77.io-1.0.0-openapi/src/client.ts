/**
 * Zero-dependency TypeScript SDK for the seven.io SMS gateway API
 * (`apisguru-apis-sms77.io-1.0.0-openapi`).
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
  { method: "GET", path: "/analytics", operationId: "Analytics" },
  { method: "GET", path: "/balance", operationId: "Balance" },
  { method: "GET", path: "/contacts", operationId: "ContactsGet" },
  { method: "POST", path: "/contacts", operationId: "ContactsPOST" },
  { method: "GET", path: "/hooks", operationId: "HooksGet" },
  { method: "POST", path: "/hooks", operationId: "HooksPOST" },
  { method: "POST", path: "/lookup", operationId: "Lookup" },
  { method: "POST", path: "/lookup/cnam", operationId: "LookupCnam" },
  { method: "POST", path: "/lookup/format", operationId: "LookupFormat" },
  { method: "POST", path: "/lookup/hlr", operationId: "LookupHlr" },
  { method: "POST", path: "/lookup/mnp", operationId: "LookupMnp" },
  { method: "GET", path: "/pricing", operationId: "Pricing" },
  { method: "POST", path: "/sms", operationId: "Sms" },
  { method: "GET", path: "/status", operationId: "Status" },
  { method: "POST", path: "/validate_for_voice", operationId: "ValidateForVoice" },
  { method: "POST", path: "/voice", operationId: "Voice" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Flag values used by the gateway (`0` disables, `1` enables). */
export type Flag = 0 | 1;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-API-Key` header. */
  apiKey?: string;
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

/** Error thrown for non-2xx responses or malformed JSON payloads. */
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

/** Parameters of `GET /analytics`. */
export interface AnalyticsParams {
  /** Start date `YYYY-MM-DD` (defaults to 30 days ago). */
  start?: string;
  /** End date `YYYY-MM-DD` (defaults to today). */
  end?: string;
  /** Only data of a specific label. */
  label?: string;
  /** Main account, all (sub-)accounts or specific subaccounts. */
  subaccounts?: string;
  /** Grouping of the returned data. */
  group_by?: "date" | "label" | "subaccount" | "country";
}

/** One aggregated analytics row. */
export interface AnalyticsRow {
  readonly date?: string;
  readonly direct?: number;
  readonly economy?: number;
  readonly hlr?: number;
  readonly inbound?: number;
  readonly mnp?: number;
  readonly usage_eur?: number;
  readonly voice?: number;
}

/** Parameters of `GET /contacts`. */
export interface ContactsGetParams {
  action: "read";
  /** `1` returns JSON, `0` (default) returns semicolon separated CSV. */
  json?: Flag;
}

/** Parameters of `POST /contacts`. */
export interface ContactsPostParams {
  action: "del" | "write";
  /** `1` returns JSON, `0` (default) returns plain text. */
  json?: Flag;
  /** Contact ID used for editing or deletion. */
  id?: string;
  /** Contact name. */
  nick?: string;
  /** Contact phone number. */
  empfaenger?: string;
  /** Contact email address. */
  email?: string;
}

/** Parameters of `GET /hooks`. */
export interface HooksGetParams {
  action: "read";
}

/** Parameters of `POST /hooks`. */
export interface HooksPostParams {
  action: "subscribe" | "unsubscribe";
  /** Webhook ID to unsubscribe. */
  id?: number;
  /** Target URL of the webhook. */
  target_url?: string;
  /** Event type to receive. */
  event_type?: "all" | "sms_mo" | "dlr" | "voice_status";
  /** Request method used to deliver the webhook. */
  request_method?: "POST" | "JSON" | "GET";
}

/** A registered webhook. */
export interface Hook {
  readonly created?: string;
  readonly event_type?: string;
  readonly id?: string;
  readonly request_method?: string;
  readonly target_url?: string;
}

/** Response of `GET /hooks`. */
export interface HooksResponse {
  readonly hooks?: Hook[];
  readonly success?: boolean;
}

/** Response of `POST /hooks`. */
export interface HookCreated {
  readonly id?: number;
  readonly success?: boolean;
}

/** A phone number or list of phone numbers. */
export type NumberInput = string | readonly string[];

/** Parameters of `POST /lookup`. */
export interface LookupParams {
  /** One of `cnam`, `format`, `hlr` or `mnp`. */
  type: string;
  /** Phone number(s) to look up. */
  number: NumberInput;
  /** Return the response as JSON (unsupported for `format`). */
  json?: string;
}

/** Parameters of `POST /lookup/mnp`. */
export interface LookupMnpParams {
  number: NumberInput;
  json?: string;
}

/** Parameters of the `POST /lookup/{cnam,format,hlr}` operations. */
export interface NumberParams {
  number: NumberInput;
}

/** Network operator information. */
export interface Carrier {
  readonly country?: string;
  readonly name?: string;
  readonly network_code?: string;
  readonly network_type?: string;
}

/** Roaming information of a number. */
export interface Roaming {
  readonly roaming_country_code?: string;
  readonly roaming_network_code?: string;
  readonly roaming_network_name?: string;
  readonly status?: string;
}

/** Mobile number portability details. */
export interface Mnp {
  readonly country?: string;
  readonly international_formatted?: string;
  readonly isPorted?: boolean;
  readonly mccmnc?: string;
  readonly national_format?: string;
  readonly network?: string;
  readonly number?: string;
}

/** Response of `POST /lookup`. */
export interface LookupResult {
  readonly carrier?: string;
  readonly code?: number;
  readonly country_code?: string;
  readonly country_code_iso3?: string;
  readonly country_iso?: string;
  readonly country_name?: string;
  readonly country_prefix?: string;
  readonly current_carrier?: Carrier;
  readonly international?: string;
  readonly international_format_number?: string;
  readonly international_formatted?: string;
  readonly lookup_outcome?: string;
  readonly lookup_outcome_message?: string;
  readonly name?: string;
  readonly national?: string;
  readonly national_format_number?: string;
  readonly number?: string;
  readonly original_carrier?: Carrier;
  readonly ported?: string;
  readonly reachable?: string;
  readonly roaming?: Roaming;
  readonly status?: string;
  readonly success?: boolean;
  readonly valid_number?: string;
}

/** Response of `POST /lookup/cnam`. */
export interface CnamResult {
  readonly code?: number;
  readonly name?: string;
  readonly number?: string;
  readonly success?: string;
}

/** Response of `POST /lookup/format`. */
export interface FormatResult {
  readonly carrier?: string;
  readonly country_code?: string;
  readonly country_iso?: string;
  readonly country_name?: string;
  readonly international?: string;
  readonly international_formatted?: string;
  readonly national?: string;
  readonly network_type?: string;
  readonly success?: boolean;
}

/** Response of `POST /lookup/hlr`. */
export interface HlrResult {
  readonly country_code?: string;
  readonly country_code_iso3?: string;
  readonly country_name?: string;
  readonly country_prefix?: string;
  readonly current_carrier?: Carrier;
  readonly gsm_code?: string;
  readonly gsm_message?: string;
  readonly international_format_number?: string;
  readonly international_formatted?: string;
  readonly lookup_outcome?: string;
  readonly lookup_outcome_message?: string;
  readonly national_format_number?: string;
  readonly original_carrier?: Carrier;
  readonly ported?: string;
  readonly reachable?: string;
  readonly roaming?: Roaming;
  readonly status?: boolean;
  readonly status_message?: string;
  readonly valid_number?: string;
}

/** Response of `POST /lookup/mnp`. */
export interface MnpResult {
  readonly code?: number;
  readonly mnp?: Mnp;
  readonly price?: number;
  readonly success?: boolean;
}

/** Parameters of `GET /pricing`. */
export interface PricingParams {
  /** Country ISO code (`de`, `fr`, `at`); omit for all channels. */
  country?: string;
  /** `json` (default) or `csv`. */
  format?: string;
}

/** One network tariff of the pricing table. */
export interface PricingNetwork {
  readonly comment?: string;
  readonly features?: string[];
  readonly mcc?: string;
  readonly mncs?: string[];
  readonly networkName?: string;
  readonly price?: number;
}

/** One country of the pricing table. */
export interface PricingCountry {
  readonly countryCode?: string;
  readonly countryName?: string;
  readonly countryPrefix?: string;
  readonly networks?: PricingNetwork[];
}

/** Response of `GET /pricing` in JSON format. */
export interface PricingResponse {
  readonly countCountries?: number;
  readonly countNetworks?: number;
  readonly countries?: PricingCountry[];
}

/** Response of `GET /pricing` (`application/json` or `text/csv`). */
export type PricingResult = PricingResponse | string;

/** Parameters of `POST /sms`. */
export interface SmsParams {
  /** Text message to send. */
  text: string;
  /** Recipient number or group name. */
  to: string;
  /** Custom sender name. */
  from?: string;
  /** Identifier returned in callbacks. */
  foreign_id?: string;
  /** Custom label. */
  label?: string;
  /** Custom User Data Header. */
  udh?: string;
  /** Date/time for delayed dispatch. */
  delay?: string;
  /** Disable actual sending. */
  debug?: Flag;
  /** Allow duplicated messages within 180 seconds. */
  no_reload?: Flag;
  /** Force unicode encoding. */
  unicode?: Flag;
  /** Send as flash SMS. */
  flash?: Flag;
  /** Force UTF-8 encoding. */
  utf8?: Flag;
  /** Attach message details to the response. */
  details?: Flag;
  /** Attach the message ID to the second row of a text response. */
  return_msg_id?: Flag;
  /** Return a detailed JSON response. */
  json?: Flag;
  /** Enable performance tracking for found URLs. */
  performance_tracking?: Flag;
}

/** One dispatched message. */
export interface SmsMessage {
  readonly encoding?: string;
  readonly error?: string;
  readonly error_text?: string;
  readonly id?: string;
  readonly messages?: string[];
  readonly parts?: number;
  readonly price?: number;
  readonly recipient?: string;
  readonly sender?: string;
  readonly success?: boolean;
  readonly text?: string;
}

/** Response of `POST /sms`. */
export interface SmsResponse {
  readonly balance?: number;
  readonly debug?: string;
  readonly messages?: SmsMessage[];
  readonly sms_type?: "economy" | "direct";
  readonly success?: string;
  readonly total_price?: number;
}

/** Parameters of `GET /status`. */
export interface StatusParams {
  /** ID of a previously sent SMS. */
  msg_id: string;
}

/** Parameters of `POST /validate_for_voice`. */
export interface ValidateForVoiceParams {
  /** Recipient number (not a contact). */
  number: string;
  /** Callback URL queried right after validation. */
  callback?: string;
}

/** Response of `POST /validate_for_voice`. */
export interface ValidateForVoiceResult {
  readonly code?: string;
  readonly error?: string;
  readonly success?: boolean;
}

/** Parameters of `POST /voice`. */
export interface VoiceParams {
  /** Receiver number or contact name. */
  to: string;
  /** Text converted to speech (plain text or XML, max 10000 chars). */
  text: string;
  /** `1` when `text` is XML, `0` (default) for plain text. */
  xml?: Flag;
  /** Verified sender. */
  from?: string;
}

const DEFAULT_BASE_URL = "https://gateway.seven.io/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function queryString(value: QueryValue): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return value.join(",");
}

function tryParse(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function decodeBody(text: string, contentType: string | null): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (contentType !== null && contentType.includes("json")) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the seven.io SMS gateway.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SEVEN_API_KEY });
 * const [message] = (await client.sms({ to: "491701234567", text: "Hi" })).messages ?? [];
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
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
    for (const [key, raw] of Object.entries(query ?? {})) {
      const value = queryString(raw);
      if (value !== null) {
        url.searchParams.set(key, value);
      }
    }
    return url;
  }

  /** `GET /analytics` — aggregated usage statistics. */
  analytics(params: AnalyticsParams = {}, options: RequestOptions = {}): Promise<AnalyticsRow> {
    return this.request<AnalyticsRow>(
      "GET",
      "/analytics",
      {
        start: params.start,
        end: params.end,
        label: params.label,
        subaccounts: params.subaccounts,
        group_by: params.group_by,
      },
      options
    );
  }

  /** `GET /balance` — current account balance. */
  async balance(options: RequestOptions = {}): Promise<number> {
    const raw = await this.request<string>("GET", "/balance", {}, options);
    const value = Number(typeof raw === "string" ? raw.trim() : raw);
    if (!Number.isFinite(value)) {
      throw new ApiError("Malformed balance response", 200, raw);
    }
    return value;
  }

  /** `GET /contacts` — read contacts as CSV or JSON. */
  contactsGet(params: ContactsGetParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/contacts", { action: params.action, json: params.json }, options);
  }

  /** `POST /contacts` — write or delete a contact. */
  contactsPost(params: ContactsPostParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "POST",
      "/contacts",
      {
        action: params.action,
        json: params.json,
        id: params.id,
        nick: params.nick,
        empfaenger: params.empfaenger,
        email: params.email,
      },
      options
    );
  }

  /** `GET /hooks` — list registered webhooks. */
  hooksGet(params: HooksGetParams, options: RequestOptions = {}): Promise<HooksResponse> {
    return this.request<HooksResponse>("GET", "/hooks", { action: params.action }, options);
  }

  /** `POST /hooks` — subscribe or unsubscribe a webhook. */
  hooksPost(params: HooksPostParams, options: RequestOptions = {}): Promise<HookCreated> {
    return this.request<HookCreated>(
      "POST",
      "/hooks",
      {
        action: params.action,
        id: params.id,
        target_url: params.target_url,
        event_type: params.event_type,
        request_method: params.request_method,
      },
      options
    );
  }

  /** `POST /lookup` — combined number intelligence. */
  lookup(params: LookupParams, options: RequestOptions = {}): Promise<LookupResult> {
    return this.request<LookupResult>(
      "POST",
      "/lookup",
      {
        type: params.type,
        number: params.number,
        json: params.json,
      },
      options
    );
  }

  /** `POST /lookup/cnam` — caller name lookup. */
  lookupCnam(params: NumberParams, options: RequestOptions = {}): Promise<CnamResult> {
    return this.request<CnamResult>("POST", "/lookup/cnam", { number: params.number }, options);
  }

  /** `POST /lookup/format` — number formatting and network type. */
  lookupFormat(params: NumberParams, options: RequestOptions = {}): Promise<FormatResult> {
    return this.request<FormatResult>("POST", "/lookup/format", { number: params.number }, options);
  }

  /** `POST /lookup/hlr` — home location register lookup. */
  lookupHlr(params: NumberParams, options: RequestOptions = {}): Promise<HlrResult> {
    return this.request<HlrResult>("POST", "/lookup/hlr", { number: params.number }, options);
  }

  /** `POST /lookup/mnp` — mobile number portability lookup. */
  lookupMnp(params: LookupMnpParams, options: RequestOptions = {}): Promise<MnpResult> {
    return this.request<MnpResult>(
      "POST",
      "/lookup/mnp",
      {
        number: params.number,
        json: params.json,
      },
      options
    );
  }

  /** `GET /pricing` — per network pricing information. */
  pricing(params: PricingParams = {}, options: RequestOptions = {}): Promise<PricingResult> {
    return this.request<PricingResult>(
      "GET",
      "/pricing",
      {
        country: params.country,
        format: params.format,
      },
      options
    );
  }

  /** `POST /sms` — send one or many SMS. */
  sms(params: SmsParams, options: RequestOptions = {}): Promise<SmsResponse> {
    return this.request<SmsResponse>(
      "POST",
      "/sms",
      {
        text: params.text,
        to: params.to,
        from: params.from,
        foreign_id: params.foreign_id,
        label: params.label,
        udh: params.udh,
        delay: params.delay,
        debug: params.debug,
        no_reload: params.no_reload,
        unicode: params.unicode,
        flash: params.flash,
        utf8: params.utf8,
        details: params.details,
        return_msg_id: params.return_msg_id,
        json: params.json,
        performance_tracking: params.performance_tracking,
      },
      options
    );
  }

  /** `GET /status` — delivery status of a sent SMS. */
  status(params: StatusParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/status", { msg_id: params.msg_id }, options);
  }

  /** `POST /validate_for_voice` — validate a caller ID for the voice API. */
  validateForVoice(
    params: ValidateForVoiceParams,
    options: RequestOptions = {}
  ): Promise<ValidateForVoiceResult> {
    return this.request<ValidateForVoiceResult>(
      "POST",
      "/validate_for_voice",
      {
        number: params.number,
        callback: params.callback,
      },
      options
    );
  }

  /** `POST /voice` — issue a voice call to a phone number. */
  voice(params: VoiceParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "POST",
      "/voice",
      {
        to: params.to,
        text: params.text,
        xml: params.xml,
        from: params.from,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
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
        if (this.apiKey !== undefined) {
          headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return decodeBody(text, response.headers.get("content-type")) as T;
        }
        const parsed = tryParse(text);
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
