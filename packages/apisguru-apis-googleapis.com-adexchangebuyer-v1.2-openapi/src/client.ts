/**
 * Zero-dependency TypeScript SDK for the Ad Exchange Buyer API v1.2
 * (`apisguru-apis-googleapis.com-adexchangebuyer-v1.2-openapi`).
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
  { method: "GET", path: "/creatives", operationId: "adexchangebuyer.creatives.list" },
  { method: "POST", path: "/creatives", operationId: "adexchangebuyer.creatives.insert" },
  {
    method: "GET",
    path: "/creatives/{accountId}/{buyerCreativeId}",
    operationId: "adexchangebuyer.creatives.get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A bidder location configured on an account. */
export interface BidderLocation {
  readonly maximumQps?: number;
  readonly region?: string;
  readonly url?: string;
}

/** Configuration data for an Ad Exchange buyer account. */
export interface Account {
  readonly bidderLocation?: readonly BidderLocation[];
  readonly cookieMatchingNid?: string;
  readonly cookieMatchingUrl?: string;
  readonly id?: number;
  readonly kind?: string;
  readonly maximumActiveCreatives?: number;
  readonly maximumTotalQps?: number;
  readonly numberActiveCreatives?: number;
}

/** An account feed listing the buyer accounts the user has access to. */
export interface AccountsList {
  readonly items?: readonly Account[];
  readonly kind?: string;
}

/** A correction applied to a creative. */
export interface Correction {
  readonly details?: readonly string[];
  readonly reason?: string;
}

/** A disapproval reason attached to a creative. */
export interface DisapprovalReason {
  readonly details?: readonly string[];
  readonly reason?: string;
}

/** Aggregated filtering statistics for a creative. */
export interface FilteringReasons {
  readonly date?: string;
  readonly reasons?: readonly { readonly filteringCount?: string; readonly filteringStatus?: number }[];
}

/** A creative and its classification data. */
export interface Creative {
  readonly HTMLSnippet?: string;
  readonly accountId?: number;
  readonly advertiserId?: readonly string[];
  readonly advertiserName?: string;
  readonly agencyId?: string;
  readonly apiUploadTimestamp?: string;
  readonly attribute?: readonly number[];
  readonly buyerCreativeId?: string;
  readonly clickThroughUrl?: readonly string[];
  readonly corrections?: readonly Correction[];
  readonly disapprovalReasons?: readonly DisapprovalReason[];
  readonly filteringReasons?: FilteringReasons;
  readonly height?: number;
  readonly impressionTrackingUrl?: readonly string[];
  readonly kind?: string;
  readonly productCategories?: readonly number[];
  readonly restrictedCategories?: readonly number[];
  readonly sensitiveCategories?: readonly number[];
  readonly status?: string;
  readonly vendorType?: readonly number[];
  readonly version?: number;
  readonly videoURL?: string;
  readonly width?: number;
}

/** The creatives feed for the buyer accounts the user has access to. */
export interface CreativesList {
  readonly items?: readonly Creative[];
  readonly kind?: string;
  readonly nextPageToken?: string;
}

/** Common Google API query parameters shared by every operation. */
export interface GoogleQueryParams {
  alt?: "json";
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}

/** Parameters accepted by `GET /creatives`. */
export interface CreativesListParams extends GoogleQueryParams {
  maxResults?: number;
  pageToken?: string;
  statusFilter?: "approved" | "disapproved" | "not_checked";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as a bearer header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/adexchangebuyer/v1.2";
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

function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function segment(value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(text);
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

  /** `GET /accounts` — retrieves the authenticated user's list of accounts. */
  async listAccounts(
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<AccountsList> {
    return this.request<AccountsList>("GET", "/accounts", this.common(params), undefined, options);
  }

  /** `GET /accounts/{id}` — gets one account by ID. */
  async getAccount(
    id: number,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>(
      "GET",
      `/accounts/${segment(id)}`,
      this.common(params),
      undefined,
      options
    );
  }

  /** `PATCH /accounts/{id}` — updates an existing account (patch semantics). */
  async patchAccount(
    id: number,
    body: Account,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>(
      "PATCH",
      `/accounts/${segment(id)}`,
      this.common(params),
      body,
      options
    );
  }

  /** `PUT /accounts/{id}` — updates an existing account. */
  async updateAccount(
    id: number,
    body: Account,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>(
      "PUT",
      `/accounts/${segment(id)}`,
      this.common(params),
      body,
      options
    );
  }

  /** `GET /creatives` — retrieves the authenticated user's active creatives. */
  async listCreatives(
    params: CreativesListParams = {},
    options: RequestOptions = {}
  ): Promise<CreativesList> {
    const { maxResults, pageToken, statusFilter, ...common } = params;
    return this.request<CreativesList>(
      "GET",
      "/creatives",
      toQuery({
        ...this.common(common),
        maxResults,
        pageToken,
        statusFilter,
      }),
      undefined,
      options
    );
  }

  /** `POST /creatives` — submits a new creative. */
  async insertCreative(
    body: Creative,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Creative> {
    return this.request<Creative>("POST", "/creatives", this.common(params), body, options);
  }

  /** `GET /creatives/{accountId}/{buyerCreativeId}` — gets the status of one creative. */
  async getCreative(
    accountId: number,
    buyerCreativeId: string,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Creative> {
    return this.request<Creative>(
      "GET",
      `/creatives/${segment(accountId)}/${segment(buyerCreativeId)}`,
      this.common(params),
      undefined,
      options
    );
  }

  private common(params: GoogleQueryParams): Record<string, QueryValue> {
    return toQuery({
      alt: params.alt,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauth_token,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      userIp: params.userIp,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
