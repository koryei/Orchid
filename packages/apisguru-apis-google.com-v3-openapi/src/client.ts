/**
 * Zero-dependency TypeScript SDK for the Google Travel Partner API v3
 * (`apisguru-apis-google.com-v3-openapi`).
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
  { method: "POST", path: "/v3/{account}/hotels:setLiveOnGoogle", operationId: "travelpartner.accounts.hotels.setLiveOnGoogle" },
  { method: "DELETE", path: "/v3/{name}", operationId: "travelpartner.accounts.accountLinks.delete" },
  { method: "GET", path: "/v3/{name}", operationId: "travelpartner.accounts.reconciliationReports.get" },
  { method: "PATCH", path: "/v3/{name}", operationId: "travelpartner.accounts.brands.patch" },
  { method: "GET", path: "/v3/{name}/freeBookingLinksReportViews:query", operationId: "travelpartner.accounts.freeBookingLinksReportViews.query" },
  { method: "GET", path: "/v3/{name}/participationReportViews:query", operationId: "travelpartner.accounts.participationReportViews.query" },
  { method: "GET", path: "/v3/{name}/propertyPerformanceReportViews:query", operationId: "travelpartner.accounts.propertyPerformanceReportViews.query" },
  { method: "GET", path: "/v3/{parent}/accountLinks", operationId: "travelpartner.accounts.accountLinks.list" },
  { method: "POST", path: "/v3/{parent}/accountLinks", operationId: "travelpartner.accounts.accountLinks.create" },
  { method: "GET", path: "/v3/{parent}/brands", operationId: "travelpartner.accounts.brands.list" },
  { method: "POST", path: "/v3/{parent}/brands", operationId: "travelpartner.accounts.brands.create" },
  { method: "GET", path: "/v3/{parent}/hotelViews", operationId: "travelpartner.accounts.hotelViews.list" },
  { method: "GET", path: "/v3/{parent}/hotelViews:summarize", operationId: "travelpartner.accounts.hotelViews.summarize" },
  { method: "GET", path: "/v3/{parent}/icons", operationId: "travelpartner.accounts.icons.list" },
  { method: "POST", path: "/v3/{parent}/icons", operationId: "travelpartner.accounts.icons.create" },
  { method: "POST", path: "/v3/{parent}/listings:verify", operationId: "travelpartner.accounts.listings.verify" },
  { method: "GET", path: "/v3/{parent}/priceAccuracyViews", operationId: "travelpartner.accounts.priceAccuracyViews.list" },
  { method: "GET", path: "/v3/{parent}/priceAccuracyViews:summarize", operationId: "travelpartner.accounts.priceAccuracyViews.summarize" },
  { method: "GET", path: "/v3/{parent}/priceCoverageViews", operationId: "travelpartner.accounts.priceCoverageViews.list" },
  { method: "GET", path: "/v3/{parent}/priceCoverageViews:latest", operationId: "travelpartner.accounts.priceCoverageViews.getLatest" },
  { method: "GET", path: "/v3/{parent}/reconciliationReports", operationId: "travelpartner.accounts.reconciliationReports.list" },
  { method: "POST", path: "/v3/{parent}/reconciliationReports", operationId: "travelpartner.accounts.reconciliationReports.create" },
  { method: "POST", path: "/v3/{parent}/reconciliationReports:validate", operationId: "travelpartner.accounts.reconciliationReports.validate" },
];

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameter bag. */
export type QueryBag = Record<string, QueryValue>;

/** Global Google API query parameters shared by every operation. */
export interface GlobalQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Query parameters shared by the three report view `:query` operations. */
export interface ReportQuery extends GlobalQuery {
  aggregateBy?: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters for listing hotel views. */
export interface HotelViewsQuery extends GlobalQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters for the reconciliation report listing. */
export interface ReconciliationReportsQuery extends GlobalQuery {
  endDate?: string;
  startDate?: string;
}

/** Query parameters for fetching a reconciliation report. */
export interface ReconciliationReportGetQuery extends GlobalQuery {
  includeMatchedPrices?: boolean;
  includeNonScoring?: boolean;
  includePixels?: boolean;
}

/** Query parameters for patching a brand. */
export interface BrandPatchQuery extends GlobalQuery {
  allowMissing?: boolean;
  updateMask?: string;
}

/** Request body for `hotels:setLiveOnGoogle`. */
export interface SetLiveOnGoogleRequest {
  liveOnGoogle?: boolean;
  partnerHotelIds?: string[];
}

/** Response body for `hotels:setLiveOnGoogle`. */
export interface SetLiveOnGoogleResponse {
  failedHotelIds?: string[];
  updatedHotelIds?: string[];
}

/** Localized text value. */
export interface LocalizedText {
  languageCode?: string;
  text?: string;
}

/** Brand resource payload. */
export interface Brand {
  displayNames?: LocalizedText[];
  icon?: string;
  name?: string;
}

/** Properties of a Hotel Center account reachable from a Google Ads account. */
export interface AccountLinkTarget {
  allHotels?: boolean;
  hotelList?: { partnerHotelIds?: string[] };
}

/** Account link resource payload. */
export interface AccountLink {
  accountLinkTarget?: AccountLinkTarget;
  googleAdsCustomerName?: string;
  name?: string;
  status?: string;
}

/** Icon resource payload. */
export interface Icon {
  imageData?: string;
  name?: string;
  reference?: string;
}

/** Reconciliation report resource payload. */
export interface ReconciliationReport {
  contents?: string;
  fileName?: string;
  name?: string;
}

/** Request body for `listings:verify`. */
export interface VerifyListingsRequest {
  xmlListing?: string;
}

/** Constructor options for {@link TravelPartnerClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://travelpartner.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

function encodePathValue(label: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${label}`);
  }
  if (/[\\?#]/.test(value) || /%2e|%2f|%5c/i.test(value)) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${label}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

function toQueryBag<T extends object>(query: T): QueryBag {
  const bag: QueryBag = {};
  for (const [key, value] of Object.entries(query)) {
    bag[key] = value as QueryValue;
  }
  return bag;
}

/**
 * Typed client for the Google Travel Partner API v3.
 *
 * @example
 * const client = new TravelPartnerClient();
 * const views = await client.listHotelViews("accounts/123");
 */
export class TravelPartnerClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: QueryBag = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v3/{account}/hotels:setLiveOnGoogle` */
  async setLiveOnGoogle(
    account: string,
    body: SetLiveOnGoogleRequest,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<SetLiveOnGoogleResponse> {
    return this.call<SetLiveOnGoogleResponse>(
      "POST",
      "/v3/{account}/hotels:setLiveOnGoogle",
      { account },
      toQueryBag(query),
      body,
      options
    );
  }

  /** `DELETE /v3/{name}` */
  async deleteAccountLink(
    name: string,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "/v3/{name}", { name }, toQueryBag(query), undefined, options);
  }

  /** `GET /v3/{name}` */
  async getReconciliationReport(
    name: string,
    query: ReconciliationReportGetQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v3/{name}", { name }, toQueryBag(query), undefined, options);
  }

  /** `PATCH /v3/{name}` */
  async patchBrand(
    name: string,
    body: Brand,
    query: BrandPatchQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PATCH", "/v3/{name}", { name }, toQueryBag(query), body, options);
  }

  /** `GET /v3/{name}/freeBookingLinksReportViews:query` */
  async queryFreeBookingLinksReport(
    name: string,
    query: ReportQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{name}/freeBookingLinksReportViews:query",
      { name },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{name}/participationReportViews:query` */
  async queryParticipationReport(
    name: string,
    query: ReportQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{name}/participationReportViews:query",
      { name },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{name}/propertyPerformanceReportViews:query` */
  async queryPropertyPerformanceReport(
    name: string,
    query: ReportQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{name}/propertyPerformanceReportViews:query",
      { name },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{parent}/accountLinks` */
  async listAccountLinks(
    parent: string,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{parent}/accountLinks",
      { parent },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `POST /v3/{parent}/accountLinks` */
  async createAccountLink(
    parent: string,
    body: AccountLink,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v3/{parent}/accountLinks",
      { parent },
      toQueryBag(query),
      body,
      options
    );
  }

  /** `GET /v3/{parent}/brands` */
  async listBrands(parent: string, query: GlobalQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v3/{parent}/brands", { parent }, toQueryBag(query), undefined, options);
  }

  /** `POST /v3/{parent}/brands` */
  async createBrand(
    parent: string,
    brandId: string,
    body: Brand,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v3/{parent}/brands",
      { parent },
      toQueryBag({ ...query, brandId }),
      body,
      options
    );
  }

  /** `GET /v3/{parent}/hotelViews` */
  async listHotelViews(
    parent: string,
    query: HotelViewsQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{parent}/hotelViews",
      { parent },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{parent}/hotelViews:summarize` */
  async summarizeHotelViews(
    parent: string,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{parent}/hotelViews:summarize",
      { parent },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{parent}/icons` */
  async listIcons(parent: string, query: GlobalQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v3/{parent}/icons", { parent }, toQueryBag(query), undefined, options);
  }

  /** `POST /v3/{parent}/icons` */
  async createIcon(
    parent: string,
    body: Icon,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v3/{parent}/icons", { parent }, toQueryBag(query), body, options);
  }

  /** `POST /v3/{parent}/listings:verify` */
  async verifyListings(
    parent: string,
    body: VerifyListingsRequest,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v3/{parent}/listings:verify",
      { parent },
      toQueryBag(query),
      body,
      options
    );
  }

  /** `GET /v3/{parent}/priceAccuracyViews` */
  async listPriceAccuracyViews(
    parent: string,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{parent}/priceAccuracyViews",
      { parent },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{parent}/priceAccuracyViews:summarize` */
  async summarizePriceAccuracy(
    parent: string,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{parent}/priceAccuracyViews:summarize",
      { parent },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{parent}/priceCoverageViews` */
  async listPriceCoverageViews(
    parent: string,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{parent}/priceCoverageViews",
      { parent },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{parent}/priceCoverageViews:latest` */
  async getLatestPriceCoverage(
    parent: string,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{parent}/priceCoverageViews:latest",
      { parent },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `GET /v3/{parent}/reconciliationReports` */
  async listReconciliationReports(
    parent: string,
    query: ReconciliationReportsQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v3/{parent}/reconciliationReports",
      { parent },
      toQueryBag(query),
      undefined,
      options
    );
  }

  /** `POST /v3/{parent}/reconciliationReports` */
  async createReconciliationReport(
    parent: string,
    body: ReconciliationReport,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v3/{parent}/reconciliationReports",
      { parent },
      toQueryBag(query),
      body,
      options
    );
  }

  /** `POST /v3/{parent}/reconciliationReports:validate` */
  async validateReconciliationReport(
    parent: string,
    body: ReconciliationReport,
    query: GlobalQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v3/{parent}/reconciliationReports:validate",
      { parent },
      toQueryBag(query),
      body,
      options
    );
  }

  private async call<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: QueryBag,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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

/** Convenience factory mirroring `new TravelPartnerClient(options)`. */
export function createClient(options: ClientOptions = {}): TravelPartnerClient {
  return new TravelPartnerClient(options);
}
