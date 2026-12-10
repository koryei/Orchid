/**
 * Zero-dependency TypeScript SDK for the Codat Banking API
 * (`apisguru-apis-codat.io-banking-2.1.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/companies/{companyId}/connections/{connectionId}/data/banking-accountBalances",
    operationId: "list-account-balances",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/connections/{connectionId}/data/banking-accounts",
    operationId: "list-accounts",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/connections/{connectionId}/data/banking-accounts/{accountId}",
    operationId: "get-account",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/connections/{connectionId}/data/banking-transactionCategories",
    operationId: "list-transaction-categories",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/connections/{connectionId}/data/banking-transactionCategories/{transactionCategoryId}",
    operationId: "get-transaction-category",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/connections/{connectionId}/data/banking-transactions",
    operationId: "list-transactions",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/connections/{connectionId}/data/banking-transactions/{transactionId}",
    operationId: "get-transaction",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/data/banking-transactions",
    operationId: "list-bank-transactions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Hypertext reference returned inside paging links. */
export interface HRef {
  readonly href?: string;
}

/** Paging links of a Codat list response. */
export interface PagingLinks {
  readonly self: HRef;
  readonly current: HRef;
  readonly next?: HRef;
  readonly previous?: HRef;
}

/** Paging metadata of a Codat list response. */
export interface PagingInfo {
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalResults: number;
  readonly _links: PagingLinks;
}

/** A paged Codat collection. */
export type Paged<T> = PagingInfo & { readonly results: readonly T[] };

/** Bank balance amounts for one account. */
export interface AccountBalanceAmounts {
  readonly available?: number | null;
  readonly current?: number;
  readonly limit?: number | null;
}

/** Account identification data. */
export interface AccountIdentifiers {
  readonly bankCode?: string | null;
  readonly bic?: string | null;
  readonly iban?: string | null;
  readonly maskedAccountNumber?: string | null;
  readonly number?: string | null;
  readonly subtype?: string | null;
  readonly type?: string;
}

/** The institution holding an account. */
export interface AccountInstitution {
  readonly id?: string;
  readonly name?: string;
}

/** A bank account of the SMB. */
export interface BankAccount {
  readonly id: string;
  readonly name: string;
  readonly type?: string;
  readonly balance?: AccountBalanceAmounts;
  readonly currency?: string;
  readonly holder?: string | null;
  readonly informalName?: string | null;
  readonly identifiers?: AccountIdentifiers;
  readonly institution?: AccountInstitution;
  readonly modifiedDate?: string;
  readonly sourceModifiedDate?: string;
}

/** A dated balance snapshot for one bank account. */
export interface AccountBalance {
  readonly accountId: string;
  readonly balance: AccountBalanceAmounts;
  readonly date: string;
  readonly modifiedDate?: string;
  readonly sourceModifiedDate?: string;
}

/** Reference to a transaction category. */
export interface TransactionCategoryRef {
  readonly id: string;
  readonly name?: string | null;
}

/** A bank transaction. */
export interface BankTransaction {
  readonly id: string;
  readonly accountId: string;
  readonly currency: string;
  readonly amount?: number;
  readonly authorizedDate?: string;
  readonly postedDate?: string;
  readonly code?: string;
  readonly description?: string | null;
  readonly merchantName?: string | null;
  readonly transactionCategoryRef?: TransactionCategoryRef;
  readonly modifiedDate?: string;
  readonly sourceModifiedDate?: string;
}

/** A hierarchical transaction category. */
export interface TransactionCategory {
  readonly id: string;
  readonly name: string;
  readonly hasChildren?: boolean;
  readonly parentId?: string | null;
  readonly status?: string;
  readonly modifiedDate?: string;
  readonly sourceModifiedDate?: string;
}

/** Response of `GET .../banking-accountBalances`. */
export type AccountBalancesResponse = Paged<AccountBalance>;
/** Response of `GET .../banking-accounts`. */
export type AccountsResponse = Paged<BankAccount>;
/** Response of `GET .../banking-transactionCategories`. */
export type TransactionCategoriesResponse = Paged<TransactionCategory>;
/** Response of `GET .../banking-transactions`. */
export type TransactionsResponse = Paged<BankTransaction>;

/** Codat paging/query parameters shared by every list operation. */
export interface PagingParams {
  /** Page number (required by the API, 1-based). */
  page: number;
  /** Records per page, 1..5000 (API default 100). */
  pageSize?: number;
  /** Codat query string filter. */
  query?: string;
  /** Field to order results by, e.g. `-modifiedDate`. */
  orderBy?: string;
}

/** Parameters of the connection-scoped list operations. */
export interface ConnectionListParams extends PagingParams {
  companyId: string;
  connectionId: string;
}

/** Parameters of `GET .../banking-accounts/{accountId}`. */
export interface GetAccountParams {
  companyId: string;
  connectionId: string;
  accountId: string;
}

/** Parameters of `GET .../banking-transactionCategories/{transactionCategoryId}`. */
export interface GetTransactionCategoryParams {
  companyId: string;
  connectionId: string;
  transactionCategoryId: string;
}

/** Parameters of `GET .../banking-transactions/{transactionId}`. */
export interface GetTransactionParams {
  companyId: string;
  connectionId: string;
  transactionId: string;
}

/** Parameters of `GET /companies/{companyId}/data/banking-transactions`. */
export interface CompanyListParams extends PagingParams {
  companyId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.codat.io`. */
  baseUrl?: string;
  /** Base64-encoded API key, sent as `Authorization: Basic <apiKey>`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5XX and network failures (default 2). */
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

const DEFAULT_BASE_URL = "https://api.codat.io";
const RETRYABLE_STATUS = new Set<number>([408, 429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathParam(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value === "." || value === ".." || /[/\\]/.test(value) || /[\u0000-\u001f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function connectionPath(companyId: string, connectionId: string): string {
  return `/companies/${pathParam("companyId", companyId)}/connections/${pathParam(
    "connectionId",
    connectionId
  )}`;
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

function pagingQuery(params: PagingParams): Record<string, QueryValue> {
  return {
    page: params.page,
    pageSize: params.pageSize,
    query: params.query,
    orderBy: params.orderBy,
  };
}

/**
 * Typed client for the Codat Banking API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CODAT_KEY });
 * const accounts = await client.listAccounts({ companyId, connectionId, page: 1 });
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../banking-accountBalances` — list balances for a bank account. */
  async listAccountBalances(
    params: ConnectionListParams,
    options: RequestOptions = {}
  ): Promise<AccountBalancesResponse> {
    return this.request<AccountBalancesResponse>(
      "GET",
      `${connectionPath(params.companyId, params.connectionId)}/data/banking-accountBalances`,
      pagingQuery(params),
      options
    );
  }

  /** `GET .../banking-accounts` — list all bank accounts of the SMB. */
  async listAccounts(params: ConnectionListParams, options: RequestOptions = {}): Promise<AccountsResponse> {
    return this.request<AccountsResponse>(
      "GET",
      `${connectionPath(params.companyId, params.connectionId)}/data/banking-accounts`,
      pagingQuery(params),
      options
    );
  }

  /** `GET .../banking-accounts/{accountId}` — get one bank account. */
  async getAccount(params: GetAccountParams, options: RequestOptions = {}): Promise<BankAccount> {
    return this.request<BankAccount>(
      "GET",
      `${connectionPath(params.companyId, params.connectionId)}/data/banking-accounts/${pathParam(
        "accountId",
        params.accountId
      )}`,
      {},
      options
    );
  }

  /** `GET .../banking-transactionCategories` — list transaction categories. */
  async listTransactionCategories(
    params: ConnectionListParams,
    options: RequestOptions = {}
  ): Promise<TransactionCategoriesResponse> {
    return this.request<TransactionCategoriesResponse>(
      "GET",
      `${connectionPath(params.companyId, params.connectionId)}/data/banking-transactionCategories`,
      pagingQuery(params),
      options
    );
  }

  /** `GET .../banking-transactionCategories/{transactionCategoryId}` — get one category. */
  async getTransactionCategory(
    params: GetTransactionCategoryParams,
    options: RequestOptions = {}
  ): Promise<TransactionCategory> {
    return this.request<TransactionCategory>(
      "GET",
      `${connectionPath(params.companyId, params.connectionId)}/data/banking-transactionCategories/${pathParam(
        "transactionCategoryId",
        params.transactionCategoryId
      )}`,
      {},
      options
    );
  }

  /** `GET .../banking-transactions` — list transactions of a connection. */
  async listTransactions(
    params: ConnectionListParams,
    options: RequestOptions = {}
  ): Promise<TransactionsResponse> {
    return this.request<TransactionsResponse>(
      "GET",
      `${connectionPath(params.companyId, params.connectionId)}/data/banking-transactions`,
      pagingQuery(params),
      options
    );
  }

  /** `GET .../banking-transactions/{transactionId}` — get one transaction. */
  async getTransaction(params: GetTransactionParams, options: RequestOptions = {}): Promise<BankTransaction> {
    return this.request<BankTransaction>(
      "GET",
      `${connectionPath(params.companyId, params.connectionId)}/data/banking-transactions/${pathParam(
        "transactionId",
        params.transactionId
      )}`,
      {},
      options
    );
  }

  /** `GET /companies/{companyId}/data/banking-transactions` — list across all connections. */
  async listBankTransactions(
    params: CompanyListParams,
    options: RequestOptions = {}
  ): Promise<TransactionsResponse> {
    return this.request<TransactionsResponse>(
      "GET",
      `/companies/${pathParam("companyId", params.companyId)}/data/banking-transactions`,
      pagingQuery(params),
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
        if (this.apiKey !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", sanitizeHeaderValue(`Basic ${this.apiKey}`));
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
