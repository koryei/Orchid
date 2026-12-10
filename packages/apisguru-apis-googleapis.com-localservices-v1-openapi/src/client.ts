/**
 * Zero-dependency TypeScript SDK for the Local Services API
 * (`apisguru-apis-googleapis.com-localservices-v1-openapi`).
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
  { method: "GET", path: "/v1/accountReports:search", operationId: "localservices.accountReports.search" },
  { method: "GET", path: "/v1/detailedLeadReports:search", operationId: "localservices.detailedLeadReports.search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A calendar date split into the Google API `day`/`month`/`year` query fields. */
export interface DateParts {
  /** Day of a month (1-31), or 0 to specify a year by itself. */
  day?: number;
  /** Month of a year (1-12), or 0 to specify a year without month and day. */
  month?: number;
  /** Year of the date (1-9999), or 0 to specify a date without a year. */
  year?: number;
}

/** Common Google API system query parameters accepted by every operation. */
export interface SystemParams {
  /** V1 error format: "1" or "2". */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response: json, media or proto. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key of the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Whether to return the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota-tracking string (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media uploads (raw, multipart). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media uploads (media, multipart). */
  uploadType?: string;
}

/** Parameters shared by both report search operations. */
export interface ReportSearchParams extends SystemParams {
  /** End of the requested date range. */
  endDate?: DateParts;
  /** Maximum number of reports to return (default 1000, maximum 10000). */
  pageSize?: number;
  /** `nextPageToken` from a previous response to continue listing. */
  pageToken?: string;
  /** Search expression, e.g. `manager_customer_id:123`. Required. */
  query?: string;
  /** Start of the requested date range. */
  startDate?: DateParts;
}

/** Parameters accepted by {@link OrchidClient.searchAccountReports}. */
export type AccountReportsSearchParams = ReportSearchParams;

/** Parameters accepted by {@link OrchidClient.searchDetailedLeadReports}. */
export type DetailedLeadReportsSearchParams = ReportSearchParams;

/** Aggregator specific information for an aggregator GLS account. */
export interface AggregatorInfo {
  readonly aggregatorProviderId?: string;
}

/** Aggregate data for one GLS account over a date range. */
export interface AccountReport {
  readonly accountId?: string;
  readonly aggregatorInfo?: AggregatorInfo;
  readonly averageFiveStarRating?: number;
  readonly averageWeeklyBudget?: number;
  readonly businessName?: string;
  readonly currencyCode?: string;
  readonly currentPeriodChargedLeads?: string;
  readonly currentPeriodConnectedPhoneCalls?: string;
  readonly currentPeriodPhoneCalls?: string;
  readonly currentPeriodTotalCost?: number;
  readonly impressionsLastTwoDays?: string;
  readonly phoneLeadResponsiveness?: number;
  readonly previousPeriodChargedLeads?: string;
  readonly previousPeriodConnectedPhoneCalls?: string;
  readonly previousPeriodPhoneCalls?: string;
  readonly previousPeriodTotalCost?: number;
  readonly totalReview?: number;
}

/** Container for booking lead specific information. */
export interface BookingLead {
  readonly bookingAppointmentTimestamp?: string;
  readonly consumerEmail?: string;
  readonly consumerPhoneNumber?: string;
  readonly customerName?: string;
  readonly jobType?: string;
}

/** Container for message lead specific information. */
export interface MessageLead {
  readonly consumerPhoneNumber?: string;
  readonly customerName?: string;
  readonly jobType?: string;
  readonly postalCode?: string;
}

/** Container for phone lead specific information. */
export interface PhoneLead {
  readonly chargedCallTimestamp?: string;
  readonly chargedConnectedCallDurationSeconds?: string;
  readonly consumerPhoneNumber?: string;
}

/** IANA time zone reference. */
export interface TimeZone {
  readonly id?: string;
  readonly version?: string;
}

/** One detailed lead report identified by its lead id. */
export interface DetailedLeadReport {
  readonly accountId?: string;
  readonly aggregatorInfo?: AggregatorInfo;
  readonly bookingLead?: BookingLead;
  readonly businessName?: string;
  readonly chargeStatus?: "CHARGE_STATUS_UNSPECIFIED" | "CHARGED" | "NOT_CHARGED" | string;
  readonly currencyCode?: string;
  readonly disputeStatus?: string;
  readonly geo?: string;
  readonly googleAdsLeadId?: string;
  readonly leadCategory?: string;
  readonly leadCreationTimestamp?: string;
  readonly leadId?: string;
  readonly leadPrice?: number;
  readonly leadType?: "LEAD_TYPE_UNSPECIFIED" | "MESSAGE" | "PHONE_CALL" | "BOOKING" | string;
  readonly messageLead?: MessageLead;
  readonly phoneLead?: PhoneLead;
  readonly timezone?: TimeZone;
}

/** Paginated response from `GET /v1/accountReports:search`. */
export interface SearchAccountReportsResponse {
  readonly accountReports?: readonly AccountReport[];
  readonly nextPageToken?: string;
}

/** Paginated response from `GET /v1/detailedLeadReports:search`. */
export interface SearchDetailedLeadReportsResponse {
  readonly detailedLeadReports?: readonly DetailedLeadReport[];
  readonly nextPageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://localservices.googleapis.com";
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

function putDate(target: Record<string, QueryValue>, prefix: string, date: DateParts | undefined): void {
  if (!date) {
    return;
  }
  target[`${prefix}.day`] = date.day;
  target[`${prefix}.month`] = date.month;
  target[`${prefix}.year`] = date.year;
}

function reportQuery(params: ReportSearchParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
    pageSize: params.pageSize,
    pageToken: params.pageToken,
    query: params.query,
  };
  putDate(query, "endDate", params.endDate);
  putDate(query, "startDate", params.startDate);
  return query;
}

/**
 * Typed client for the Local Services API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const page = await client.searchAccountReports({ query: "manager_customer_id:123" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /**
   * `GET /v1/accountReports:search` — account reports with aggregate account data
   * for all linked GLS accounts.
   */
  async searchAccountReports(
    params: AccountReportsSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchAccountReportsResponse> {
    const query = reportQuery(params);
    if (query.key === undefined) {
      query.key = this.apiKey;
    }
    return this.request<SearchAccountReportsResponse>(
      "GET",
      "/v1/accountReports:search",
      query,
      options
    );
  }

  /**
   * `GET /v1/detailedLeadReports:search` — detailed lead reports for leads received
   * by all linked GLS accounts.
   */
  async searchDetailedLeadReports(
    params: DetailedLeadReportsSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchDetailedLeadReportsResponse> {
    const query = reportQuery(params);
    if (query.key === undefined) {
      query.key = this.apiKey;
    }
    return this.request<SearchDetailedLeadReportsResponse>(
      "GET",
      "/v1/detailedLeadReports:search",
      query,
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
