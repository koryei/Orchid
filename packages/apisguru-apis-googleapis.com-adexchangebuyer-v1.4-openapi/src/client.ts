/**
 * Zero-dependency TypeScript SDK for the Ad Exchange Buyer API v1.4
 * (`apisguru-apis-googleapis.com-adexchangebuyer-v1.4-openapi`).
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
  {
    method: "GET",
    path: "/billinginfo/{accountId}/{billingId}",
    operationId: "adexchangebuyer.budget.get",
  },
  {
    method: "PATCH",
    path: "/billinginfo/{accountId}/{billingId}",
    operationId: "adexchangebuyer.budget.patch",
  },
  {
    method: "PUT",
    path: "/billinginfo/{accountId}/{billingId}",
    operationId: "adexchangebuyer.budget.update",
  },
  { method: "GET", path: "/creatives", operationId: "adexchangebuyer.creatives.list" },
  { method: "POST", path: "/creatives", operationId: "adexchangebuyer.creatives.insert" },
  {
    method: "GET",
    path: "/creatives/{accountId}/{buyerCreativeId}",
    operationId: "adexchangebuyer.creatives.get",
  },
  {
    method: "POST",
    path: "/creatives/{accountId}/{buyerCreativeId}/addDeal/{dealId}",
    operationId: "adexchangebuyer.creatives.addDeal",
  },
  {
    method: "GET",
    path: "/creatives/{accountId}/{buyerCreativeId}/listDeals",
    operationId: "adexchangebuyer.creatives.listDeals",
  },
  {
    method: "POST",
    path: "/creatives/{accountId}/{buyerCreativeId}/removeDeal/{dealId}",
    operationId: "adexchangebuyer.creatives.removeDeal",
  },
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
  {
    method: "POST",
    path: "/privateauction/{privateAuctionId}/updateproposal",
    operationId: "adexchangebuyer.marketplaceprivateauction.updateproposal",
  },
  { method: "GET", path: "/products/search", operationId: "adexchangebuyer.products.search" },
  { method: "GET", path: "/products/{productId}", operationId: "adexchangebuyer.products.get" },
  { method: "POST", path: "/proposals/insert", operationId: "adexchangebuyer.proposals.insert" },
  { method: "GET", path: "/proposals/search", operationId: "adexchangebuyer.proposals.search" },
  { method: "GET", path: "/proposals/{proposalId}", operationId: "adexchangebuyer.proposals.get" },
  {
    method: "GET",
    path: "/proposals/{proposalId}/deals",
    operationId: "adexchangebuyer.marketplacedeals.list",
  },
  {
    method: "POST",
    path: "/proposals/{proposalId}/deals/delete",
    operationId: "adexchangebuyer.marketplacedeals.delete",
  },
  {
    method: "POST",
    path: "/proposals/{proposalId}/deals/insert",
    operationId: "adexchangebuyer.marketplacedeals.insert",
  },
  {
    method: "POST",
    path: "/proposals/{proposalId}/deals/update",
    operationId: "adexchangebuyer.marketplacedeals.update",
  },
  {
    method: "GET",
    path: "/proposals/{proposalId}/notes",
    operationId: "adexchangebuyer.marketplacenotes.list",
  },
  {
    method: "POST",
    path: "/proposals/{proposalId}/notes/insert",
    operationId: "adexchangebuyer.marketplacenotes.insert",
  },
  {
    method: "POST",
    path: "/proposals/{proposalId}/setupcomplete",
    operationId: "adexchangebuyer.proposals.setupcomplete",
  },
  {
    method: "PATCH",
    path: "/proposals/{proposalId}/{revisionNumber}/{updateAction}",
    operationId: "adexchangebuyer.proposals.patch",
  },
  {
    method: "PUT",
    path: "/proposals/{proposalId}/{revisionNumber}/{updateAction}",
    operationId: "adexchangebuyer.proposals.update",
  },
  {
    method: "GET",
    path: "/publisher/{accountId}/profiles",
    operationId: "adexchangebuyer.pubprofiles.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Query-string parameters: primitives, arrays of primitives, or `undefined` to skip. */
export type QueryParams = Record<string, unknown>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Generic JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link AdExchangeBuyerClient}. */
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/adexchangebuyer/v1.4";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the Ad Exchange Buyer API.
 *
 * @example
 * const client = new AdExchangeBuyerClient();
 * const accounts = await client.accountsList();
 */
export class AdExchangeBuyerClient {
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

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Query entries that are `undefined`, `null`, empty strings, plain objects or
   * already consumed as path parameters are ignored; arrays become repeated
   * parameters (`form`/`explode` semantics).
   */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: QueryParams = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const usedPathKeys = new Set<string>();
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      usedPathKeys.add(key);
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (usedPathKeys.has(key)) continue;
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null && item !== "") {
            url.searchParams.append(key, String(item));
          }
        }
        continue;
      }
      if (typeof value === "object") continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /accounts` — retrieves the authenticated user's list of accounts. */
  async accountsList(query: QueryParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/accounts", {}, query, options);
  }

  /** `GET /accounts/{id}` — gets one account by ID. */
  async accountsGet(
    id: number,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/accounts/{id}", { id }, query, options);
  }

  /** `PATCH /accounts/{id}` — updates an existing account (patch semantics). */
  async accountsPatch(
    id: number,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/accounts/{id}", { id }, query, options, body);
  }

  /** `PUT /accounts/{id}` — updates an existing account. */
  async accountsUpdate(
    id: number,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/accounts/{id}", { id }, query, options, body);
  }

  /** `GET /billinginfo` — lists billing information for all accounts. */
  async billingInfoList(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/billinginfo", {}, query, options);
  }

  /** `GET /billinginfo/{accountId}` — billing information for one account. */
  async billingInfoGet(
    accountId: number,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/billinginfo/{accountId}", { accountId }, query, options);
  }

  /** `GET /billinginfo/{accountId}/{billingId}` — budget info for an adgroup. */
  async budgetGet(
    accountId: string,
    billingId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/billinginfo/{accountId}/{billingId}",
      { accountId, billingId },
      query,
      options
    );
  }

  /** `PATCH /billinginfo/{accountId}/{billingId}` — updates a budget (patch semantics). */
  async budgetPatch(
    accountId: string,
    billingId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/billinginfo/{accountId}/{billingId}",
      { accountId, billingId },
      query,
      options,
      body
    );
  }

  /** `PUT /billinginfo/{accountId}/{billingId}` — updates a budget. */
  async budgetUpdate(
    accountId: string,
    billingId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/billinginfo/{accountId}/{billingId}",
      { accountId, billingId },
      query,
      options,
      body
    );
  }

  /** `GET /creatives` — lists the authenticated user's active creatives. */
  async creativesList(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/creatives", {}, query, options);
  }

  /** `POST /creatives` — submits a new creative. */
  async creativesInsert(
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/creatives", {}, query, options, body);
  }

  /** `GET /creatives/{accountId}/{buyerCreativeId}` — status of a single creative. */
  async creativesGet(
    accountId: number,
    buyerCreativeId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/creatives/{accountId}/{buyerCreativeId}",
      { accountId, buyerCreativeId },
      query,
      options
    );
  }

  /** `POST /creatives/{accountId}/{buyerCreativeId}/addDeal/{dealId}` — associates a deal. */
  async creativesAddDeal(
    accountId: number,
    buyerCreativeId: string,
    dealId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/creatives/{accountId}/{buyerCreativeId}/addDeal/{dealId}",
      { accountId, buyerCreativeId, dealId },
      query,
      options
    );
  }

  /** `GET /creatives/{accountId}/{buyerCreativeId}/listDeals` — external deal ids of a creative. */
  async creativesListDeals(
    accountId: number,
    buyerCreativeId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/creatives/{accountId}/{buyerCreativeId}/listDeals",
      { accountId, buyerCreativeId },
      query,
      options
    );
  }

  /** `POST /creatives/{accountId}/{buyerCreativeId}/removeDeal/{dealId}` — disassociates a deal. */
  async creativesRemoveDeal(
    accountId: number,
    buyerCreativeId: string,
    dealId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/creatives/{accountId}/{buyerCreativeId}/removeDeal/{dealId}",
      { accountId, buyerCreativeId, dealId },
      query,
      options
    );
  }

  /** `GET /performancereport` — performance metrics of the authenticated user. */
  async performanceReportList(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/performancereport", {}, query, options);
  }

  /** `GET /pretargetingconfigs/{accountId}` — pretargeting configurations. */
  async pretargetingConfigList(
    accountId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/pretargetingconfigs/{accountId}",
      { accountId },
      query,
      options
    );
  }

  /** `POST /pretargetingconfigs/{accountId}` — inserts a pretargeting configuration. */
  async pretargetingConfigInsert(
    accountId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/pretargetingconfigs/{accountId}",
      { accountId },
      query,
      options,
      body
    );
  }

  /** `DELETE /pretargetingconfigs/{accountId}/{configId}` — deletes a configuration. */
  async pretargetingConfigDelete(
    accountId: string,
    configId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/pretargetingconfigs/{accountId}/{configId}",
      { accountId, configId },
      query,
      options
    );
  }

  /** `GET /pretargetingconfigs/{accountId}/{configId}` — gets a configuration. */
  async pretargetingConfigGet(
    accountId: string,
    configId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/pretargetingconfigs/{accountId}/{configId}",
      { accountId, configId },
      query,
      options
    );
  }

  /** `PATCH /pretargetingconfigs/{accountId}/{configId}` — updates a configuration (patch semantics). */
  async pretargetingConfigPatch(
    accountId: string,
    configId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/pretargetingconfigs/{accountId}/{configId}",
      { accountId, configId },
      query,
      options,
      body
    );
  }

  /** `PUT /pretargetingconfigs/{accountId}/{configId}` — updates a configuration. */
  async pretargetingConfigUpdate(
    accountId: string,
    configId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/pretargetingconfigs/{accountId}/{configId}",
      { accountId, configId },
      query,
      options,
      body
    );
  }

  /** `POST /privateauction/{privateAuctionId}/updateproposal` — updates a private auction proposal. */
  async marketplacePrivateAuctionUpdateProposal(
    privateAuctionId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/privateauction/{privateAuctionId}/updateproposal",
      { privateAuctionId },
      query,
      options,
      body
    );
  }

  /** `GET /products/search` — gets the requested product. */
  async productsSearch(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/products/search", {}, query, options);
  }

  /** `GET /products/{productId}` — gets the requested product by id. */
  async productsGet(
    productId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/products/{productId}", { productId }, query, options);
  }

  /** `POST /proposals/insert` — creates the given list of proposals. */
  async proposalsInsert(
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/proposals/insert", {}, query, options, body);
  }

  /** `GET /proposals/search` — searches for proposals using a pql query. */
  async proposalsSearch(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/proposals/search", {}, query, options);
  }

  /** `GET /proposals/{proposalId}` — gets a proposal by id. */
  async proposalsGet(
    proposalId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/proposals/{proposalId}", { proposalId }, query, options);
  }

  /** `GET /proposals/{proposalId}/deals` — lists all deals for a proposal. */
  async marketplaceDealsList(
    proposalId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/proposals/{proposalId}/deals",
      { proposalId },
      query,
      options
    );
  }

  /** `POST /proposals/{proposalId}/deals/delete` — deletes the specified deals. */
  async marketplaceDealsDelete(
    proposalId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/proposals/{proposalId}/deals/delete",
      { proposalId },
      query,
      options,
      body
    );
  }

  /** `POST /proposals/{proposalId}/deals/insert` — adds new deals for a proposal. */
  async marketplaceDealsInsert(
    proposalId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/proposals/{proposalId}/deals/insert",
      { proposalId },
      query,
      options,
      body
    );
  }

  /** `POST /proposals/{proposalId}/deals/update` — replaces all deals in a proposal. */
  async marketplaceDealsUpdate(
    proposalId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/proposals/{proposalId}/deals/update",
      { proposalId },
      query,
      options,
      body
    );
  }

  /** `GET /proposals/{proposalId}/notes` — gets all notes associated with a proposal. */
  async marketplaceNotesList(
    proposalId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/proposals/{proposalId}/notes",
      { proposalId },
      query,
      options
    );
  }

  /** `POST /proposals/{proposalId}/notes/insert` — adds notes to a proposal. */
  async marketplaceNotesInsert(
    proposalId: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/proposals/{proposalId}/notes/insert",
      { proposalId },
      query,
      options,
      body
    );
  }

  /** `POST /proposals/{proposalId}/setupcomplete` — marks proposal setup as complete. */
  async proposalsSetupComplete(
    proposalId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/proposals/{proposalId}/setupcomplete",
      { proposalId },
      query,
      options
    );
  }

  /** `PATCH /proposals/{proposalId}/{revisionNumber}/{updateAction}` — updates a proposal (patch semantics). */
  async proposalsPatch(
    proposalId: string,
    revisionNumber: string,
    updateAction: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/proposals/{proposalId}/{revisionNumber}/{updateAction}",
      { proposalId, revisionNumber, updateAction },
      query,
      options,
      body
    );
  }

  /** `PUT /proposals/{proposalId}/{revisionNumber}/{updateAction}` — updates a proposal. */
  async proposalsUpdate(
    proposalId: string,
    revisionNumber: string,
    updateAction: string,
    body: JsonObject,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/proposals/{proposalId}/{revisionNumber}/{updateAction}",
      { proposalId, revisionNumber, updateAction },
      query,
      options,
      body
    );
  }

  /** `GET /publisher/{accountId}/profiles` — publisher profiles by account id. */
  async pubProfilesList(
    accountId: number,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/publisher/{accountId}/profiles",
      { accountId },
      query,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: QueryParams,
    options: RequestOptions,
    body?: JsonObject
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new AdExchangeBuyerClient(options)`. */
export function createClient(options: ClientOptions = {}): AdExchangeBuyerClient {
  return new AdExchangeBuyerClient(options);
}
