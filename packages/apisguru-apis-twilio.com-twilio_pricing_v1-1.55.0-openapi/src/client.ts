/**
 * Zero-dependency TypeScript SDK for the Twilio Pricing API
 * (`apisguru-apis-twilio.com-twilio_pricing_v1-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and `btoa`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/Messaging/Countries", operationId: "ListMessagingCountry" },
  { method: "GET", path: "/v1/Messaging/Countries/{IsoCountry}", operationId: "FetchMessagingCountry" },
  { method: "GET", path: "/v1/PhoneNumbers/Countries", operationId: "ListPhoneNumberCountry" },
  { method: "GET", path: "/v1/PhoneNumbers/Countries/{IsoCountry}", operationId: "FetchPhoneNumberCountry" },
  { method: "GET", path: "/v1/Voice/Countries", operationId: "ListVoiceCountry" },
  { method: "GET", path: "/v1/Voice/Countries/{IsoCountry}", operationId: "FetchVoiceCountry" },
  { method: "GET", path: "/v1/Voice/Numbers/{Number}", operationId: "FetchVoiceNumber" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Pagination metadata returned alongside every list response. */
export interface PageMeta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

/** Envelope shared by the list operations. */
export interface ListResponse<T> {
  countries?: T[];
  meta?: PageMeta;
}

/** Country summary shared by messaging, phone number and voice pricing. */
export interface CountrySummary {
  country?: string | null;
  iso_country?: string | null;
  url?: string | null;
}

/** A single price entry for a number type. */
export interface PriceRecord {
  base_price?: number;
  current_price?: number;
  number_type?: string;
}

/** Outbound SMS price for one MCC/MNC pair. */
export interface OutboundSmsPrice {
  carrier?: string;
  mcc?: string;
  mnc?: string;
  prices?: PriceRecord[];
}

/** Messaging pricing details for one country. */
export interface MessagingCountry extends CountrySummary {
  inbound_sms_prices?: PriceRecord[] | null;
  outbound_sms_prices?: OutboundSmsPrice[] | null;
  price_unit?: string | null;
}

/** Phone number pricing details for one country. */
export interface PhoneNumberCountry extends CountrySummary {
  phone_number_prices?: PriceRecord[] | null;
  price_unit?: string | null;
}

/** Inbound call price for one number type. */
export interface InboundCallPrice {
  base_price?: number;
  current_price?: number;
  number_type?: string;
}

/** Outbound call price for a group of prefixes. */
export interface OutboundPrefixPrice {
  base_price?: number;
  current_price?: number;
  friendly_name?: string;
  prefixes?: string[];
}

/** Voice pricing details for one country. */
export interface VoiceCountry extends CountrySummary {
  inbound_call_prices?: InboundCallPrice[] | null;
  outbound_prefix_prices?: OutboundPrefixPrice[] | null;
  price_unit?: string | null;
}

/** Outbound call price of a single phone number. */
export interface OutboundCallPrice {
  base_price?: number;
  current_price?: number;
}

/** Voice pricing details for one phone number. */
export interface VoiceNumber {
  country?: string | null;
  inbound_call_price?: InboundCallPrice | null;
  iso_country?: string | null;
  number?: string | null;
  outbound_call_price?: OutboundCallPrice | null;
  price_unit?: string | null;
  url?: string | null;
}

/** Query parameters accepted by the list operations. */
export interface ListParams {
  /** How many resources to return in each list page (1-1000). */
  pageSize?: number;
  /** The page index. */
  page?: number;
  /** The page token provided by the API. */
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP basic authentication. */
  accountSid?: string;
  /** Twilio auth token used for HTTP basic authentication. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://pricing.twilio.com";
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

function pathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Twilio Pricing API.
 *
 * @example
 * const client = new OrchidClient({ accountSid: "AC...", authToken: "..." });
 * const voice = await client.fetchVoiceCountry("US");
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/Messaging/Countries` — messaging pricing by country. */
  listMessagingCountries(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResponse<CountrySummary>> {
    return this.request<ListResponse<CountrySummary>>(
      "GET",
      "/v1/Messaging/Countries",
      this.listQuery(params),
      options
    );
  }

  /** `GET /v1/Messaging/Countries/{IsoCountry}` — messaging pricing for one country. */
  fetchMessagingCountry(isoCountry: string, options: RequestOptions = {}): Promise<MessagingCountry> {
    return this.request<MessagingCountry>(
      "GET",
      `/v1/Messaging/Countries/${pathSegment("IsoCountry", isoCountry)}`,
      {},
      options
    );
  }

  /** `GET /v1/PhoneNumbers/Countries` — phone number pricing by country. */
  listPhoneNumberCountries(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResponse<CountrySummary>> {
    return this.request<ListResponse<CountrySummary>>(
      "GET",
      "/v1/PhoneNumbers/Countries",
      this.listQuery(params),
      options
    );
  }

  /** `GET /v1/PhoneNumbers/Countries/{IsoCountry}` — phone number pricing for one country. */
  fetchPhoneNumberCountry(isoCountry: string, options: RequestOptions = {}): Promise<PhoneNumberCountry> {
    return this.request<PhoneNumberCountry>(
      "GET",
      `/v1/PhoneNumbers/Countries/${pathSegment("IsoCountry", isoCountry)}`,
      {},
      options
    );
  }

  /** `GET /v1/Voice/Countries` — voice pricing by country. */
  listVoiceCountries(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResponse<CountrySummary>> {
    return this.request<ListResponse<CountrySummary>>(
      "GET",
      "/v1/Voice/Countries",
      this.listQuery(params),
      options
    );
  }

  /** `GET /v1/Voice/Countries/{IsoCountry}` — voice pricing for one country. */
  fetchVoiceCountry(isoCountry: string, options: RequestOptions = {}): Promise<VoiceCountry> {
    return this.request<VoiceCountry>(
      "GET",
      `/v1/Voice/Countries/${pathSegment("IsoCountry", isoCountry)}`,
      {},
      options
    );
  }

  /** `GET /v1/Voice/Numbers/{Number}` — voice pricing for one phone number. */
  fetchVoiceNumber(number: string, options: RequestOptions = {}): Promise<VoiceNumber> {
    return this.request<VoiceNumber>(
      "GET",
      `/v1/Voice/Numbers/${pathSegment("Number", number)}`,
      {},
      options
    );
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken };
  }

  private authHeader(): string | undefined {
    if (this.accountSid === undefined || this.authToken === undefined) {
      return undefined;
    }
    const sid = sanitizeHeaderValue(this.accountSid);
    const token = sanitizeHeaderValue(this.authToken);
    return `Basic ${btoa(`${sid}:${token}`)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const authorization = this.authHeader();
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
        if (authorization !== undefined) {
          headers.set("Authorization", authorization);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
