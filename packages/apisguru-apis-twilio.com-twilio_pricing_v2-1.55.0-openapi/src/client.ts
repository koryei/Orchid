/**
 * Zero-dependency TypeScript SDK for the Twilio Pricing API v2
 * (`apisguru-apis-twilio.com-twilio_pricing_v2-1.55.0-openapi`).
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
  { method: "GET", path: "/v2/Trunking/Countries", operationId: "ListTrunkingCountry" },
  { method: "GET", path: "/v2/Trunking/Countries/{IsoCountry}", operationId: "FetchTrunkingCountry" },
  {
    method: "GET",
    path: "/v2/Trunking/Numbers/{DestinationNumber}",
    operationId: "FetchTrunkingNumber",
  },
  { method: "GET", path: "/v2/Voice/Countries", operationId: "ListVoiceCountry" },
  { method: "GET", path: "/v2/Voice/Countries/{IsoCountry}", operationId: "FetchVoiceCountry" },
  { method: "GET", path: "/v2/Voice/Numbers/{DestinationNumber}", operationId: "FetchVoiceNumber" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Pagination metadata returned by Twilio list endpoints. */
export interface ListMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** An originating call price record. */
export interface InboundCallPrice {
  readonly base_price?: number;
  readonly current_price?: number;
  readonly number_type?: string;
}

/** A terminating/outbound prefix price record. */
export interface OutboundPrefixPrice {
  readonly base_price?: number;
  readonly current_price?: number;
  readonly destination_prefixes?: readonly string[];
  readonly friendly_name?: string;
  readonly origination_prefixes?: readonly string[];
}

/** An outbound call price with origin record. */
export interface OutboundCallPriceWithOrigin {
  readonly base_price?: number;
  readonly current_price?: number;
  readonly origination_prefixes?: readonly string[];
}

/** `pricing.v2.trunking_country` resource. */
export interface TrunkingCountry {
  readonly country?: string | null;
  readonly iso_country?: string | null;
  readonly url?: string | null;
}

/** `pricing.v2.trunking_country-instance` resource. */
export interface TrunkingCountryInstance {
  readonly country?: string | null;
  readonly iso_country?: string | null;
  readonly originating_call_prices?: readonly InboundCallPrice[] | null;
  readonly price_unit?: string | null;
  readonly terminating_prefix_prices?: readonly OutboundPrefixPrice[] | null;
  readonly url?: string | null;
}

/** `pricing.v2.trunking_number` resource. */
export interface TrunkingNumber {
  readonly country?: string | null;
  readonly destination_number?: string | null;
  readonly iso_country?: string | null;
  readonly originating_call_price?: InboundCallPrice | null;
  readonly origination_number?: string | null;
  readonly price_unit?: string | null;
  readonly terminating_prefix_prices?: readonly OutboundPrefixPrice[] | null;
  readonly url?: string | null;
}

/** `pricing.v2.voice.voice_country` resource. */
export interface VoiceCountry {
  readonly country?: string | null;
  readonly iso_country?: string | null;
  readonly url?: string | null;
}

/** `pricing.v2.voice.voice_country-instance` resource. */
export interface VoiceCountryInstance {
  readonly country?: string | null;
  readonly inbound_call_prices?: readonly InboundCallPrice[] | null;
  readonly iso_country?: string | null;
  readonly outbound_prefix_prices?: readonly OutboundPrefixPrice[] | null;
  readonly price_unit?: string | null;
  readonly url?: string | null;
}

/** `pricing.v2.voice.voice_number` resource. */
export interface VoiceNumber {
  readonly country?: string | null;
  readonly destination_number?: string | null;
  readonly inbound_call_price?: InboundCallPrice | null;
  readonly iso_country?: string | null;
  readonly origination_number?: string | null;
  readonly outbound_call_prices?: readonly OutboundCallPriceWithOrigin[] | null;
  readonly price_unit?: string | null;
  readonly url?: string | null;
}

/** Response envelope of `GET /v2/Trunking/Countries`. */
export interface TrunkingCountryList {
  readonly countries?: readonly TrunkingCountry[];
  readonly meta?: ListMeta;
}

/** Response envelope of `GET /v2/Voice/Countries`. */
export interface VoiceCountryList {
  readonly countries?: readonly VoiceCountry[];
  readonly meta?: ListMeta;
}

/** Pagination parameters shared by the list endpoints. */
export interface PageParams {
  /** How many resources to return in each list page (max 1000). */
  pageSize?: number;
  /** The page index. */
  page?: number;
  /** The page token provided by the API. */
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://pricing.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio auth token used for HTTP Basic authentication. */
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

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the Twilio Pricing API v2.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const countries = await client.listVoiceCountries({ pageSize: 10 });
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

  /** `GET /v2/Trunking/Countries` — trunking pricing by country. */
  async listTrunkingCountries(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<TrunkingCountryList> {
    return this.request<TrunkingCountryList>("GET", "/v2/Trunking/Countries", pageQuery(params), options);
  }

  /** `GET /v2/Trunking/Countries/{IsoCountry}` — fetch one trunking country. */
  async fetchTrunkingCountry(isoCountry: string, options: RequestOptions = {}): Promise<TrunkingCountryInstance> {
    return this.request<TrunkingCountryInstance>(
      "GET",
      `/v2/Trunking/Countries/${encodePathSegment(isoCountry)}`,
      {},
      options
    );
  }

  /** `GET /v2/Trunking/Numbers/{DestinationNumber}` — trunking pricing for a number. */
  async fetchTrunkingNumber(
    destinationNumber: string,
    params: { originationNumber?: string } = {},
    options: RequestOptions = {}
  ): Promise<TrunkingNumber> {
    return this.request<TrunkingNumber>(
      "GET",
      `/v2/Trunking/Numbers/${encodePathSegment(destinationNumber)}`,
      { OriginationNumber: params.originationNumber },
      options
    );
  }

  /** `GET /v2/Voice/Countries` — voice pricing by country. */
  async listVoiceCountries(params: PageParams = {}, options: RequestOptions = {}): Promise<VoiceCountryList> {
    return this.request<VoiceCountryList>("GET", "/v2/Voice/Countries", pageQuery(params), options);
  }

  /** `GET /v2/Voice/Countries/{IsoCountry}` — fetch one voice country. */
  async fetchVoiceCountry(isoCountry: string, options: RequestOptions = {}): Promise<VoiceCountryInstance> {
    return this.request<VoiceCountryInstance>(
      "GET",
      `/v2/Voice/Countries/${encodePathSegment(isoCountry)}`,
      {},
      options
    );
  }

  /** `GET /v2/Voice/Numbers/{DestinationNumber}` — voice pricing for a number. */
  async fetchVoiceNumber(
    destinationNumber: string,
    params: { originationNumber?: string } = {},
    options: RequestOptions = {}
  ): Promise<VoiceNumber> {
    return this.request<VoiceNumber>(
      "GET",
      `/v2/Voice/Numbers/${encodePathSegment(destinationNumber)}`,
      { OriginationNumber: params.originationNumber },
      options
    );
  }

  private authorization(): string | undefined {
    if (!this.accountSid || !this.authToken) {
      return undefined;
    }
    return `Basic ${btoa(`${this.accountSid}:${this.authToken}`)}`;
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
        const authorization = this.authorization();
        if (authorization) {
          headers.set("Authorization", authorization);
        }
        headers.set("Accept", "application/json");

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

function pageQuery(params: PageParams): Record<string, QueryValue> {
  return { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
