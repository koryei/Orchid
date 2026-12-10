/**
 * Zero-dependency TypeScript SDK for the Ad Exchange Buyer API v1.3
 * (`apisguru-apis-googleapis.com-adexchangebuyer-v1.3-openapi`).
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
  { method: "GET", path: "/accounts", operationId: "adexchangebuyer.accounts.list" },
  { method: "GET", path: "/accounts/{id}", operationId: "adexchangebuyer.accounts.get" },
  { method: "PATCH", path: "/accounts/{id}", operationId: "adexchangebuyer.accounts.patch" },
  { method: "PUT", path: "/accounts/{id}", operationId: "adexchangebuyer.accounts.update" },
  { method: "GET", path: "/billinginfo", operationId: "adexchangebuyer.billingInfo.list" },
  { method: "GET", path: "/billinginfo/{accountId}", operationId: "adexchangebuyer.billingInfo.get" },
  { method: "GET", path: "/billinginfo/{accountId}/{billingId}", operationId: "adexchangebuyer.budget.get" },
  { method: "PATCH", path: "/billinginfo/{accountId}/{billingId}", operationId: "adexchangebuyer.budget.patch" },
  { method: "PUT", path: "/billinginfo/{accountId}/{billingId}", operationId: "adexchangebuyer.budget.update" },
  { method: "GET", path: "/creatives", operationId: "adexchangebuyer.creatives.list" },
  { method: "POST", path: "/creatives", operationId: "adexchangebuyer.creatives.insert" },
  {
    method: "GET",
    path: "/creatives/{accountId}/{buyerCreativeId}",
    operationId: "adexchangebuyer.creatives.get",
  },
  { method: "GET", path: "/directdeals", operationId: "adexchangebuyer.directDeals.list" },
  { method: "GET", path: "/directdeals/{id}", operationId: "adexchangebuyer.directDeals.get" },
  { method: "GET", path: "/performancereport", operationId: "adexchangebuyer.performanceReport.list" },
  {
    method: "GET",
    path: "/pretargetingconfigs/{accountId}",
    operationId: "adexchangebuyer.pretargetingConfig.list",
  },
  {
    method: "POST",
    path: "/pretargetingconfigs/{accountId}",
    operationId: "adexchangebuyer.pretargetingConfig.insert",
  },
  {
    method: "DELETE",
    path: "/pretargetingconfigs/{accountId}/{configId}",
    operationId: "adexchangebuyer.pretargetingConfig.delete",
  },
  {
    method: "GET",
    path: "/pretargetingconfigs/{accountId}/{configId}",
    operationId: "adexchangebuyer.pretargetingConfig.get",
  },
  {
    method: "PATCH",
    path: "/pretargetingconfigs/{accountId}/{configId}",
    operationId: "adexchangebuyer.pretargetingConfig.patch",
  },
  {
    method: "PUT",
    path: "/pretargetingconfigs/{accountId}/{configId}",
    operationId: "adexchangebuyer.pretargetingConfig.update",
  },
];

/** HTTP verbs used by the API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Query-string parameter map. */
export type QueryParams = Record<string, QueryValue>;

/** Path placeholder values. */
export type PathParams = Record<string, string | number | undefined>;

/**
 * Query parameters shared by every operation of the API
 * (`alt`, `fields`, `key`, `oauth_token`, `prettyPrint`, `quotaUser`, `userIp`).
 */
export interface CommonQuery {
  alt?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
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

// ---------------------------------------------------------------------------
// Resource schemas
// ---------------------------------------------------------------------------

/** Bidder location with a distinct URL. */
export interface BidderLocation {
  maximumQps?: number;
  region?: string;
  url?: string;
}

/** Configuration data for an Ad Exchange buyer account. */
export interface Account {
  bidderLocation?: readonly BidderLocation[];
  cookieMatchingNid?: string;
  cookieMatchingUrl?: string;
  id?: number;
  kind?: string;
  maximumActiveCreatives?: number;
  maximumTotalQps?: number;
  numberActiveCreatives?: number;
}

/** Feed of accounts the user has access to. */
export interface AccountsList {
  items?: readonly Account[];
  kind?: string;
}

/** Billing information for one account. */
export interface BillingInfo {
  accountId?: number;
  accountName?: string;
  billingId?: readonly string[];
  kind?: string;
}

/** Feed of billing information entries. */
export interface BillingInfoList {
  items?: readonly BillingInfo[];
  kind?: string;
}

/** Budget configuration for an adgroup. */
export interface Budget {
  accountId?: string;
  billingId?: string;
  budgetAmount?: string;
  currencyCode?: string;
  id?: string;
  kind?: string;
}

/** Ad technology providers detected for a creative. */
export interface AdTechnologyProviders {
  detectedProviderIds?: readonly string[];
  hasUnidentifiedProvider?: boolean;
}

/** Image asset used by native ads. */
export interface ImageAsset {
  height?: number;
  url?: string;
  width?: number;
}

/** Native ad payload of a creative. */
export interface NativeAd {
  advertiser?: string;
  appIcon?: ImageAsset;
  body?: string;
  callToAction?: string;
  clickTrackingUrl?: string;
  headline?: string;
  image?: ImageAsset;
  impressionTrackingUrl?: readonly string[];
  logo?: ImageAsset;
  price?: string;
  starRating?: number;
}

/** Correction or disapproval reason applied to a creative. */
export interface CreativeReason {
  details?: readonly string[];
  reason?: string;
}

/** Single filtering reason entry. */
export interface FilteringReason {
  filteringCount?: string;
  filteringStatus?: number;
}

/** Filtering reasons for a creative. */
export interface FilteringReasons {
  date?: string;
  reasons?: readonly FilteringReason[];
}

/** A creative and its classification data. */
export interface Creative {
  HTMLSnippet?: string;
  accountId?: number;
  adTechnologyProviders?: AdTechnologyProviders;
  advertiserId?: readonly string[];
  advertiserName?: string;
  agencyId?: string;
  apiUploadTimestamp?: string;
  attribute?: readonly number[];
  buyerCreativeId?: string;
  clickThroughUrl?: readonly string[];
  corrections?: readonly CreativeReason[];
  disapprovalReasons?: readonly CreativeReason[];
  filteringReasons?: FilteringReasons;
  height?: number;
  impressionTrackingUrl?: readonly string[];
  kind?: string;
  nativeAd?: NativeAd;
  productCategories?: readonly number[];
  restrictedCategories?: readonly number[];
  sensitiveCategories?: readonly number[];
  status?: string;
  vendorType?: readonly number[];
  version?: number;
  videoURL?: string;
  width?: number;
}

/** Feed of active creatives. */
export interface CreativesList {
  items?: readonly Creative[];
  kind?: string;
  nextPageToken?: string;
}

/** Configuration data for a direct deal. */
export interface DirectDeal {
  accountId?: number;
  advertiser?: string;
  allowsAlcohol?: boolean;
  buyerAccountId?: string;
  currencyCode?: string;
  dealTier?: string;
  endTime?: string;
  fixedCpm?: string;
  id?: string;
  kind?: string;
  name?: string;
  privateExchangeMinCpm?: string;
  publisherBlocksOverriden?: boolean;
  sellerNetwork?: string;
  startTime?: string;
}

/** Feed of direct deals. */
export interface DirectDealsList {
  directDeals?: readonly DirectDeal[];
  kind?: string;
}

/** Performance metrics for one account and time range. */
export interface PerformanceReport {
  bidRate?: number;
  bidRequestRate?: number;
  calloutStatusRate?: readonly unknown[];
  cookieMatcherStatusRate?: readonly unknown[];
  creativeStatusRate?: readonly unknown[];
  filteredBidRate?: number;
  hostedMatchStatusRate?: readonly unknown[];
  inventoryMatchRate?: number;
  kind?: string;
  latency50thPercentile?: number;
  latency85thPercentile?: number;
  latency95thPercentile?: number;
  noQuotaInRegion?: number;
  outOfQuota?: number;
  pixelMatchRequests?: number;
  pixelMatchResponses?: number;
  quotaConfiguredLimit?: number;
  quotaThrottledLimit?: number;
  region?: string;
  successfulRequestRate?: number;
  timestamp?: string;
  unsuccessfulRequestRate?: number;
}

/** Feed of performance reports. */
export interface PerformanceReportList {
  kind?: string;
  performanceReport?: readonly PerformanceReport[];
}

/** Placement matched or excluded by a pretargeting config. */
export interface Placement {
  token?: string;
  type?: string;
}

/** Supported creative dimension. */
export interface Dimension {
  height?: string;
  width?: string;
}

/** Pretargeting configuration. */
export interface PretargetingConfig {
  billingId?: string;
  configId?: string;
  configName?: string;
  creativeType?: readonly string[];
  dimensions?: readonly Dimension[];
  excludedContentLabels?: readonly string[];
  excludedGeoCriteriaIds?: readonly string[];
  excludedPlacements?: readonly Placement[];
  excludedUserLists?: readonly string[];
  excludedVerticals?: readonly string[];
  geoCriteriaIds?: readonly string[];
  isActive?: boolean;
  kind?: string;
  languages?: readonly string[];
  maximumQps?: string;
  mobileCarriers?: readonly string[];
  mobileDevices?: readonly string[];
  mobileOperatingSystemVersions?: readonly string[];
  placements?: readonly Placement[];
  platforms?: readonly string[];
  supportedCreativeAttributes?: readonly string[];
  userLists?: readonly string[];
  vendorTypes?: readonly string[];
  verticals?: readonly string[];
}

/** Feed of pretargeting configurations. */
export interface PretargetingConfigList {
  items?: readonly PretargetingConfig[];
  kind?: string;
}

/** Query parameters accepted by `GET /creatives`. */
export interface CreativeListQuery extends CommonQuery {
  accountId?: readonly number[];
  buyerCreativeId?: readonly string[];
  maxResults?: number;
  pageToken?: string;
  statusFilter?: "approved" | "disapproved" | "not_checked";
}

/** Query parameters accepted by `GET /performancereport`. */
export interface PerformanceReportQuery extends CommonQuery {
  accountId: string;
  endDateTime: string;
  startDateTime: string;
  maxResults?: number;
  pageToken?: string;
}

const DEFAULT_BASE_URL = "https://www.googleapis.com/adexchangebuyer/v1.3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

function isArrayValue(value: QueryValue): value is readonly (string | number)[] {
  return Array.isArray(value);
}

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

function tryParseJson(text: string): { ok: boolean; value: unknown } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, value: text };
  }
}

function parseBody(text: string, contentType: string | null): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson =
    (contentType !== null && contentType.includes("json")) || text.startsWith("{") || text.startsWith("[");
  if (!looksJson) {
    return text;
  }
  const parsed = tryParseJson(text);
  if (!parsed.ok) {
    throw new ApiError("Malformed JSON response", 200, text);
  }
  return parsed.value;
}

/**
 * Typed client for the Ad Exchange Buyer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const accounts = await client.listAccounts();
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
  buildUrl(path: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base).origin;
    const expanded = path.replace(PATH_PLACEHOLDER, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      const raw = String(value);
      if (/[/\\\r\n]/.test(raw) || raw.includes("..")) {
        throw new Error(`Invalid path parameter: ${name}`);
      }
      return encodeURIComponent(raw);
    });
    if (PATH_PLACEHOLDER.test(expanded)) {
      throw new Error(`Unresolved path placeholder in ${path}`);
    }
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (isArrayValue(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /accounts` — retrieves the authenticated user's list of accounts. */
  listAccounts(params: CommonQuery = {}, options: RequestOptions = {}): Promise<AccountsList> {
    return this.send<AccountsList>("GET", "/accounts", {}, { ...params }, undefined, options);
  }

  /** `GET /accounts/{id}` — gets one account by ID. */
  getAccount(id: number, params: CommonQuery = {}, options: RequestOptions = {}): Promise<Account> {
    return this.send<Account>("GET", "/accounts/{id}", { id }, { ...params }, undefined, options);
  }

  /** `PATCH /accounts/{id}` — updates an existing account with patch semantics. */
  patchAccount(
    id: number,
    body: Account,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.send<Account>("PATCH", "/accounts/{id}", { id }, { ...params }, body, options);
  }

  /** `PUT /accounts/{id}` — updates an existing account. */
  updateAccount(
    id: number,
    body: Account,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.send<Account>("PUT", "/accounts/{id}", { id }, { ...params }, body, options);
  }

  /** `GET /billinginfo` — lists billing information for all accounts. */
  listBillingInfo(params: CommonQuery = {}, options: RequestOptions = {}): Promise<BillingInfoList> {
    return this.send<BillingInfoList>("GET", "/billinginfo", {}, { ...params }, undefined, options);
  }

  /** `GET /billinginfo/{accountId}` — billing information for one account. */
  getBillingInfo(
    accountId: number,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<BillingInfo> {
    return this.send<BillingInfo>("GET", "/billinginfo/{accountId}", { accountId }, { ...params }, undefined, options);
  }

  /** `GET /billinginfo/{accountId}/{billingId}` — budget information for an adgroup. */
  getBudget(
    accountId: string,
    billingId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.send<Budget>(
      "GET",
      "/billinginfo/{accountId}/{billingId}",
      { accountId, billingId },
      { ...params },
      undefined,
      options
    );
  }

  /** `PATCH /billinginfo/{accountId}/{billingId}` — updates a budget with patch semantics. */
  patchBudget(
    accountId: string,
    billingId: string,
    body: Budget,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.send<Budget>(
      "PATCH",
      "/billinginfo/{accountId}/{billingId}",
      { accountId, billingId },
      { ...params },
      body,
      options
    );
  }

  /** `PUT /billinginfo/{accountId}/{billingId}` — updates a budget. */
  updateBudget(
    accountId: string,
    billingId: string,
    body: Budget,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.send<Budget>(
      "PUT",
      "/billinginfo/{accountId}/{billingId}",
      { accountId, billingId },
      { ...params },
      body,
      options
    );
  }

  /** `GET /creatives` — lists the authenticated user's active creatives. */
  listCreatives(params: CreativeListQuery = {}, options: RequestOptions = {}): Promise<CreativesList> {
    return this.send<CreativesList>("GET", "/creatives", {}, { ...params }, undefined, options);
  }

  /** `POST /creatives` — submits a new creative. */
  insertCreative(
    body: Creative,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Creative> {
    return this.send<Creative>("POST", "/creatives", {}, { ...params }, body, options);
  }

  /** `GET /creatives/{accountId}/{buyerCreativeId}` — status of a single creative. */
  getCreative(
    accountId: number,
    buyerCreativeId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Creative> {
    return this.send<Creative>(
      "GET",
      "/creatives/{accountId}/{buyerCreativeId}",
      { accountId, buyerCreativeId },
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /directdeals` — lists the authenticated user's direct deals. */
  listDirectDeals(params: CommonQuery = {}, options: RequestOptions = {}): Promise<DirectDealsList> {
    return this.send<DirectDealsList>("GET", "/directdeals", {}, { ...params }, undefined, options);
  }

  /** `GET /directdeals/{id}` — gets one direct deal by ID. */
  getDirectDeal(id: string, params: CommonQuery = {}, options: RequestOptions = {}): Promise<DirectDeal> {
    return this.send<DirectDeal>("GET", "/directdeals/{id}", { id }, { ...params }, undefined, options);
  }

  /** `GET /performancereport` — retrieves the authenticated user's performance metrics. */
  listPerformanceReports(
    params: PerformanceReportQuery,
    options: RequestOptions = {}
  ): Promise<PerformanceReportList> {
    return this.send<PerformanceReportList>("GET", "/performancereport", {}, { ...params }, undefined, options);
  }

  /** `GET /pretargetingconfigs/{accountId}` — lists pretargeting configurations. */
  listPretargetingConfigs(
    accountId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<PretargetingConfigList> {
    return this.send<PretargetingConfigList>(
      "GET",
      "/pretargetingconfigs/{accountId}",
      { accountId },
      { ...params },
      undefined,
      options
    );
  }

  /** `POST /pretargetingconfigs/{accountId}` — inserts a new pretargeting configuration. */
  insertPretargetingConfig(
    accountId: string,
    body: PretargetingConfig,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.send<PretargetingConfig>(
      "POST",
      "/pretargetingconfigs/{accountId}",
      { accountId },
      { ...params },
      body,
      options
    );
  }

  /** `DELETE /pretargetingconfigs/{accountId}/{configId}` — deletes a configuration. */
  deletePretargetingConfig(
    accountId: string,
    configId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.send<undefined>(
      "DELETE",
      "/pretargetingconfigs/{accountId}/{configId}",
      { accountId, configId },
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /pretargetingconfigs/{accountId}/{configId}` — gets one configuration. */
  getPretargetingConfig(
    accountId: string,
    configId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.send<PretargetingConfig>(
      "GET",
      "/pretargetingconfigs/{accountId}/{configId}",
      { accountId, configId },
      { ...params },
      undefined,
      options
    );
  }

  /** `PATCH /pretargetingconfigs/{accountId}/{configId}` — updates a configuration with patch semantics. */
  patchPretargetingConfig(
    accountId: string,
    configId: string,
    body: PretargetingConfig,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.send<PretargetingConfig>(
      "PATCH",
      "/pretargetingconfigs/{accountId}/{configId}",
      { accountId, configId },
      { ...params },
      body,
      options
    );
  }

  /** `PUT /pretargetingconfigs/{accountId}/{configId}` — updates a configuration. */
  updatePretargetingConfig(
    accountId: string,
    configId: string,
    body: PretargetingConfig,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.send<PretargetingConfig>(
      "PUT",
      "/pretargetingconfigs/{accountId}/{configId}",
      { accountId, configId },
      { ...params },
      body,
      options
    );
  }

  private async send<T>(
    method: HttpMethod,
    path: string,
    pathParams: PathParams,
    query: QueryParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const mergedQuery: QueryParams = { ...query };
    if (this.apiKey !== undefined && mergedQuery.key === undefined) {
      mergedQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, pathParams, mergedQuery);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return parseBody(text, response.headers.get("Content-Type")) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const parsed = tryParseJson(text);
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed.ok ? parsed.value : text
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted === true) {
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
