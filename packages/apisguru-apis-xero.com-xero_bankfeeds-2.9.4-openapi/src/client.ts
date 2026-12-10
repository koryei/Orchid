/**
 * Zero-dependency TypeScript SDK for the Xero Bank Feeds API
 * (`apisguru-apis-xero.com-xero_bankfeeds-2.9.4-openapi`).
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
  { method: "GET", path: "/FeedConnections", operationId: "getFeedConnections" },
  { method: "POST", path: "/FeedConnections", operationId: "createFeedConnections" },
  { method: "POST", path: "/FeedConnections/DeleteRequests", operationId: "deleteFeedConnections" },
  { method: "GET", path: "/FeedConnections/{id}", operationId: "getFeedConnection" },
  { method: "GET", path: "/Statements", operationId: "getStatements" },
  { method: "POST", path: "/Statements", operationId: "createStatements" },
  { method: "GET", path: "/Statements/{statementID}", operationId: "getStatement" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ISO-3166 alpha-2 country code, e.g. `US`, `AU`, `GB`. */
export type CountryCode = string;

/** ISO-4217 3-letter currency code, e.g. `USD`, `AUD`, `GBP`. */
export type CurrencyCode = string;

/** Perspective of the statement balances, from the customer's point of view. */
export type CreditDebitIndicator = "CREDIT" | "DEBIT";

/** High level bank account type. */
export type AccountType = "BANK" | "CREDITCARD";

/** Current status of a feed connection. */
export type FeedConnectionStatus = "PENDING" | "REJECTED";

/** Current status of a statement. */
export type StatementStatus = "PENDING" | "REJECTED" | "DELIVERED";

/** Error envelope returned by the API (`application/problem+json`). */
export interface ApiProblem {
  detail?: string;
  status?: number;
  title?: string;
  type?: string;
}

/** Start balance of a statement. */
export interface StartBalance {
  amount?: number;
  creditDebitIndicator?: CreditDebitIndicator;
}

/** End balance of a statement. */
export interface EndBalance {
  amount?: number;
  creditDebitIndicator?: CreditDebitIndicator;
}

/** A single bank feed connection. */
export interface FeedConnection {
  accountId?: string;
  accountName?: string;
  accountNumber?: string;
  accountToken?: string;
  accountType?: AccountType;
  country?: CountryCode;
  currency?: CurrencyCode;
  error?: ApiProblem;
  id?: string;
  status?: FeedConnectionStatus;
}

/** Pagination metadata returned alongside list responses. */
export interface Pagination {
  itemCount?: number;
  page?: number;
  pageCount?: number;
  pageSize?: number;
}

/** Feed connection collection envelope. */
export interface FeedConnections {
  items?: FeedConnection[];
  pagination?: Pagination;
}

/** A single statement line. */
export interface StatementLine {
  amount?: number;
  chequeNumber?: string;
  creditDebitIndicator?: CreditDebitIndicator;
  description?: string;
  payeeName?: string;
  postedDate?: string;
  reference?: string;
  transactionId?: string;
}

/** A single bank statement. */
export interface Statement {
  endBalance?: EndBalance;
  endDate?: string;
  errors?: ApiProblem[];
  feedConnectionId?: string;
  id?: string;
  startBalance?: StartBalance;
  startDate?: string;
  statementLineCount?: number;
  statementLines?: StatementLine[];
  status?: StatementStatus;
}

/** Statement collection envelope. */
export interface Statements {
  items?: Statement[];
  pagination?: Pagination;
}

/** Parameters accepted by {@link OrchidClient.getFeedConnections}. */
export interface GetFeedConnectionsParams {
  page?: number;
  pageSize?: number;
}

/** Parameters accepted by {@link OrchidClient.getStatements}. */
export interface GetStatementsParams {
  page?: number;
  pageSize?: number;
  applicationId?: string;
  userId?: string;
}

/** Parameters accepted by {@link OrchidClient.getStatement}. */
export interface GetStatementParams {
  statementID: string;
  statementId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Xero tenant identifier sent as the `Xero-Tenant-Id` header. */
  tenantId?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
  /** Abort signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
  /** Per-call override of the `Xero-Tenant-Id` header. */
  tenantId?: string;
  /** Per-call extra headers (e.g. `Xero-Application-Id`). */
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://api.xero.com/bankfeeds.xro/1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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
 * Typed client for the Xero Bank Feeds API.
 *
 * @example
 * const client = new OrchidClient({ tenantId, accessToken });
 * const connections = await client.getFeedConnections({ page: 1, pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly tenantId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.tenantId = options.tenantId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /FeedConnections` — search for available feed connections. */
  async getFeedConnections(
    params: GetFeedConnectionsParams = {},
    options: RequestOptions = {}
  ): Promise<FeedConnections> {
    return this.request<FeedConnections>(
      "GET",
      "/FeedConnections",
      { page: params.page, pageSize: params.pageSize },
      undefined,
      options
    );
  }

  /** `POST /FeedConnections` — create one or more new feed connections. */
  async createFeedConnections(body: FeedConnections, options: RequestOptions = {}): Promise<FeedConnections> {
    return this.request<FeedConnections>("POST", "/FeedConnections", {}, body, options);
  }

  /** `POST /FeedConnections/DeleteRequests` — delete feed connections. */
  async deleteFeedConnections(body: FeedConnections, options: RequestOptions = {}): Promise<FeedConnections> {
    return this.request<FeedConnections>("POST", "/FeedConnections/DeleteRequests", {}, body, options);
  }

  /** `GET /FeedConnections/{id}` — retrieve a single feed connection by id. */
  async getFeedConnection(id: string, options: RequestOptions = {}): Promise<FeedConnection> {
    return this.request<FeedConnection>("GET", "/FeedConnections/{id}", {}, undefined, options, { id });
  }

  /** `GET /Statements` — retrieve all statements. */
  async getStatements(params: GetStatementsParams = {}, options: RequestOptions = {}): Promise<Statements> {
    const headers: Record<string, string> = { ...options.headers };
    if (params.applicationId !== undefined) {
      headers["Xero-Application-Id"] = params.applicationId;
    }
    if (params.userId !== undefined) {
      headers["Xero-User-Id"] = params.userId;
    }
    return this.request<Statements>(
      "GET",
      "/Statements",
      { page: params.page, pageSize: params.pageSize },
      undefined,
      { signal: options.signal, tenantId: options.tenantId, headers }
    );
  }

  /** `POST /Statements` — create one or more new statements. */
  async createStatements(body: Statements, options: RequestOptions = {}): Promise<Statements> {
    return this.request<Statements>("POST", "/Statements", {}, body, options);
  }

  /** `GET /Statements/{statementID}` — retrieve a single statement by id. */
  async getStatement(params: GetStatementParams, options: RequestOptions = {}): Promise<Statement> {
    return this.request<Statement>(
      "GET",
      "/Statements/{statementID}",
      { statementId: params.statementId },
      undefined,
      options,
      { statementID: params.statementID }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    pathParams?: Record<string, string | number | boolean>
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
        const tenant = options.tenantId ?? this.tenantId;
        if (tenant !== undefined) {
          headers.set("Xero-Tenant-Id", sanitizeHeaderValue(tenant));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
