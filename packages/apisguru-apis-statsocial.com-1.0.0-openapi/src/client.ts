/**
 * Zero-dependency TypeScript SDK for the StatSocial Platform API
 * (`apisguru-apis-statsocial.com-1.0.0-openapi`).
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
  { method: "GET", path: "/applications/status/", operationId: "get_applications_status" },
  { method: "GET", path: "/reports/", operationId: "get_reports" },
  { method: "POST", path: "/reports/", operationId: "post_reports" },
  { method: "GET", path: "/reports/custom/create/", operationId: "get_reports_custom_create" },
  { method: "POST", path: "/reports/custom/create/", operationId: "post_reports_custom_create" },
  { method: "GET", path: "/reports/custom/generate/", operationId: "get_reports_custom_generate" },
  { method: "POST", path: "/reports/custom/generate/", operationId: "post_reports_custom_generate" },
  { method: "GET", path: "/reports/custom/insert/", operationId: "get_reports_custom_insert" },
  { method: "POST", path: "/reports/custom/insert/", operationId: "post_reports_custom_insert" },
  { method: "GET", path: "/reports/dates/", operationId: "get_reports_dates" },
  { method: "POST", path: "/reports/dates/", operationId: "post_reports_dates" },
  { method: "GET", path: "/reports/status/", operationId: "get_reports_status" },
  { method: "POST", path: "/reports/status/", operationId: "post_reports_status" },
  { method: "GET", path: "/reports/tweet/create/", operationId: "get_reports_tweet_create" },
  { method: "POST", path: "/reports/tweet/create/", operationId: "post_reports_tweet_create" },
  { method: "GET", path: "/reports/twitter/create/", operationId: "get_reports_twitter_create" },
  { method: "POST", path: "/reports/twitter/create/", operationId: "post_reports_twitter_create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON envelope returned by every StatSocial endpoint. */
export interface StatSocialEnvelope<Data = unknown> {
  readonly success?: string;
  readonly msg?: string;
  readonly data?: Data;
}

/** Report descriptor returned inside the application status payload. */
export interface ReportInfo {
  readonly created?: string;
  readonly name?: string;
  readonly report_type?: string;
  readonly status?: string;
}

/** Payload of `GET /applications/status/`. */
export interface ApplicationStatusData {
  readonly remaining_count?: number;
  readonly reports?: ReportInfo;
  readonly total_reports_count?: number;
  readonly total_reports_done?: number;
}

/** Payload of `GET|POST /reports/custom/create/`. */
export interface CustomCreateData {
  readonly report_hash?: string;
}

/** Payload of `GET|POST /reports/custom/generate/`. */
export interface CustomGenerateData {
  readonly upload_hash?: string;
}

/** Payload of `GET|POST /reports/custom/insert/`. */
export interface CustomInsertData {
  readonly distinct_relations?: number;
  readonly total_relations?: number;
}

/** Payload of `GET|POST /reports/tweet/create/`. */
export interface CreateTweetData {
  readonly aggregate_report_hash?: string;
  readonly daily_report_hash?: string;
  readonly monthly_report_hash?: string;
  readonly weekly_report_hash?: string;
}

/** Payload of `GET|POST /reports/twitter/create/`. */
export interface CreateTwitterData {
  readonly report_hash?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Application key sent as the `api_key` header on every request. */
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

/** Parameters of `GET /applications/status/`. */
export interface ApplicationStatusParams {
  /** User application key. */
  key: string;
}

/** Parameters of `GET|POST /reports/`. */
export interface ReportsParams {
  /** Unique report hash. */
  report_hash: string;
  /** Baseline identifier, defaults to `world`. */
  baseline?: number;
  /** Unix timestamp of the report generation date. */
  report_date?: number;
  /** Sample report indicator. */
  sample: number;
}

/** Parameters of `GET|POST /reports/custom/create/`. */
export interface CustomCreateParams {
  /** Upload hash used for inserting handles. */
  upload_hash: string;
  /** JSON encoded filtering options. */
  filter?: string;
}

/** Parameters of `GET|POST /reports/custom/generate/`. */
export interface CustomGenerateParams {
  /** Name of the report. */
  report_name: string;
}

/** Parameters of `GET|POST /reports/custom/insert/`. */
export interface CustomInsertParams {
  /** Upload hash used for inserting handles. */
  upload_hash: string;
  /** Twitter ids to insert, e.g. `[177490485]` or a raw array of ids. */
  ids: readonly string[] | string;
}

/** Parameters of `GET|POST /reports/dates/` and `GET|POST /reports/status/`. */
export interface ReportHashParams {
  /** Unique report hash. */
  report_hash: string;
}

/** Parameters of `GET|POST /reports/tweet/create/`. */
export interface TweetCreateParams {
  /** Name of the report. */
  report_name: string;
  /** Unix timestamp; start_date is set to the previous midnight. */
  start_date: number;
  /** Unix timestamp; end_date is set to the next midnight. */
  end_date: number;
  /** Single keyword or JSON encoded multi-term query. */
  terms: string;
  /** JSON encoded filtering options. */
  filter?: string;
}

/** Parameters of `GET|POST /reports/twitter/create/`. */
export interface TwitterCreateParams {
  /** Twitter id, required when `twitter_handle` is absent. */
  twitter_id?: number;
  /** Twitter handle, required when `twitter_id` is absent. */
  twitter_handle?: string;
  /** JSON encoded filtering options. */
  filter?: string;
}

const DEFAULT_BASE_URL = "http://api.statsocial.com/api";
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

function normalizeIds(ids: readonly string[] | string): string {
  if (typeof ids === "string") {
    return ids;
  }
  return `[${ids.join(",")}]`;
}

/**
 * Typed client for the StatSocial Platform API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "app-key" });
 * const status = await client.getApplicationsStatus({ key: "app-key" });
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

  /** `GET /applications/status/` — remaining window, count and generated reports. */
  async getApplicationsStatus(
    params: ApplicationStatusParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<ApplicationStatusData>> {
    return this.request<StatSocialEnvelope<ApplicationStatusData>>(
      "GET",
      "/applications/status/",
      { key: params.key },
      options
    );
  }

  /** `GET /reports/` — obtain report output. */
  async getReports(
    params: ReportsParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope> {
    return this.request<StatSocialEnvelope>(
      "GET",
      "/reports/",
      {
        report_hash: params.report_hash,
        baseline: params.baseline,
        report_date: params.report_date,
        sample: params.sample,
      },
      options
    );
  }

  /** `POST /reports/` — obtain report output. */
  async postReports(
    params: ReportsParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope> {
    return this.request<StatSocialEnvelope>(
      "POST",
      "/reports/",
      {
        report_hash: params.report_hash,
        baseline: params.baseline,
        report_date: params.report_date,
        sample: params.sample,
      },
      options
    );
  }

  /** `GET /reports/custom/create/` — step 3 of executing a custom report. */
  async getCustomCreate(
    params: CustomCreateParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CustomCreateData>> {
    return this.request<StatSocialEnvelope<CustomCreateData>>(
      "GET",
      "/reports/custom/create/",
      { upload_hash: params.upload_hash, filter: params.filter },
      options
    );
  }

  /** `POST /reports/custom/create/` — step 3 of executing a custom report. */
  async postCustomCreate(
    params: CustomCreateParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CustomCreateData>> {
    return this.request<StatSocialEnvelope<CustomCreateData>>(
      "POST",
      "/reports/custom/create/",
      { upload_hash: params.upload_hash, filter: params.filter },
      options
    );
  }

  /** `GET /reports/custom/generate/` — step 1 of executing a custom report. */
  async getCustomGenerate(
    params: CustomGenerateParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CustomGenerateData>> {
    return this.request<StatSocialEnvelope<CustomGenerateData>>(
      "GET",
      "/reports/custom/generate/",
      { report_name: params.report_name },
      options
    );
  }

  /** `POST /reports/custom/generate/` — step 1 of executing a custom report. */
  async postCustomGenerate(
    params: CustomGenerateParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CustomGenerateData>> {
    return this.request<StatSocialEnvelope<CustomGenerateData>>(
      "POST",
      "/reports/custom/generate/",
      { report_name: params.report_name },
      options
    );
  }

  /** `GET /reports/custom/insert/` — step 2 of executing a custom report. */
  async getCustomInsert(
    params: CustomInsertParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CustomInsertData>> {
    return this.request<StatSocialEnvelope<CustomInsertData>>(
      "GET",
      "/reports/custom/insert/",
      { upload_hash: params.upload_hash, ids: normalizeIds(params.ids) },
      options
    );
  }

  /** `POST /reports/custom/insert/` — step 2 of executing a custom report. */
  async postCustomInsert(
    params: CustomInsertParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CustomInsertData>> {
    return this.request<StatSocialEnvelope<CustomInsertData>>(
      "POST",
      "/reports/custom/insert/",
      { upload_hash: params.upload_hash, ids: normalizeIds(params.ids) },
      options
    );
  }

  /** `GET /reports/dates/` — report dates available for a specific report. */
  async getReportDates(
    params: ReportHashParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<readonly number[]>> {
    return this.request<StatSocialEnvelope<readonly number[]>>(
      "GET",
      "/reports/dates/",
      { report_hash: params.report_hash },
      options
    );
  }

  /** `POST /reports/dates/` — report dates available for a specific report. */
  async postReportDates(
    params: ReportHashParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<readonly number[]>> {
    return this.request<StatSocialEnvelope<readonly number[]>>(
      "POST",
      "/reports/dates/",
      { report_hash: params.report_hash },
      options
    );
  }

  /** `GET /reports/status/` — list of generated reports. */
  async getReportStatus(
    params: ReportHashParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope> {
    return this.request<StatSocialEnvelope>(
      "GET",
      "/reports/status/",
      { report_hash: params.report_hash },
      options
    );
  }

  /** `POST /reports/status/` — list of generated reports. */
  async postReportStatus(
    params: ReportHashParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope> {
    return this.request<StatSocialEnvelope>(
      "POST",
      "/reports/status/",
      { report_hash: params.report_hash },
      options
    );
  }

  /** `GET /reports/tweet/create/` — create tweet reports. */
  async getTweetCreate(
    params: TweetCreateParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CreateTweetData>> {
    return this.request<StatSocialEnvelope<CreateTweetData>>(
      "GET",
      "/reports/tweet/create/",
      {
        report_name: params.report_name,
        start_date: params.start_date,
        end_date: params.end_date,
        terms: params.terms,
        filter: params.filter,
      },
      options
    );
  }

  /** `POST /reports/tweet/create/` — create tweet reports. */
  async postTweetCreate(
    params: TweetCreateParams,
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CreateTweetData>> {
    return this.request<StatSocialEnvelope<CreateTweetData>>(
      "POST",
      "/reports/tweet/create/",
      {
        report_name: params.report_name,
        start_date: params.start_date,
        end_date: params.end_date,
        terms: params.terms,
        filter: params.filter,
      },
      options
    );
  }

  /** `GET /reports/twitter/create/` — create twitter follower report. */
  async getTwitterCreate(
    params: TwitterCreateParams = {},
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CreateTwitterData>> {
    return this.request<StatSocialEnvelope<CreateTwitterData>>(
      "GET",
      "/reports/twitter/create/",
      { twitter_id: params.twitter_id, twitter_handle: params.twitter_handle, filter: params.filter },
      options
    );
  }

  /** `POST /reports/twitter/create/` — create twitter follower report. */
  async postTwitterCreate(
    params: TwitterCreateParams = {},
    options: RequestOptions = {}
  ): Promise<StatSocialEnvelope<CreateTwitterData>> {
    return this.request<StatSocialEnvelope<CreateTwitterData>>(
      "POST",
      "/reports/twitter/create/",
      { twitter_id: params.twitter_id, twitter_handle: params.twitter_handle, filter: params.filter },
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
          headers.set("api_key", sanitizeHeaderValue(this.apiKey));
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
