/**
 * Zero-dependency TypeScript SDK for the Codat Bank Feeds API
 * (`apisguru-apis-codat.io-bank-feeds-2.1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and `btoa`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BANK_FEED_ACCOUNTS_PATH =
  "/companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts";
const BANK_FEED_ACCOUNT_PATH =
  "/companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts/{accountId}";
const BANK_TRANSACTIONS_PATH =
  "/companies/{companyId}/connections/{connectionId}/data/bankAccounts/{accountId}/bankTransactions";
const BANK_TRANSACTIONS_OPTIONS_PATH =
  "/companies/{companyId}/connections/{connectionId}/options/bankAccounts/{accountId}/bankTransactions";
const PUSH_BANK_TRANSACTIONS_PATH =
  "/companies/{companyId}/connections/{connectionId}/push/bankAccounts/{accountId}/bankTransactions";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BANK_FEED_ACCOUNTS_PATH, operationId: "get-bank-feeds" },
  { method: "PUT", path: BANK_FEED_ACCOUNTS_PATH, operationId: "create-bank-feed" },
  { method: "PATCH", path: BANK_FEED_ACCOUNT_PATH, operationId: "update-bank-feed" },
  { method: "GET", path: BANK_TRANSACTIONS_PATH, operationId: "list-bank-account-transactions" },
  { method: "GET", path: BANK_TRANSACTIONS_OPTIONS_PATH, operationId: "get-create-bank-account-model" },
  { method: "POST", path: PUSH_BANK_TRANSACTIONS_PATH, operationId: "create-bank-transactions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Codat date-time string in ISO 8601 form. */
export type DateTime = string;

/** The target bank account in a supported accounting package for ingestion into a bank feed. */
export interface BankFeedAccount {
  id: string;
  accountName?: string | null;
  accountNumber?: string | null;
  accountType?: string | null;
  balance?: number | null;
  currency?: string | null;
  feedStartDate?: DateTime | null;
  modifiedDate?: DateTime | null;
  sortCode?: string | null;
  status?: string | null;
}

/** Bank transaction type discriminator. */
export type BankTransactionType =
  | "Unknown"
  | "Credit"
  | "Debit"
  | "Int"
  | "Div"
  | "Fee"
  | "SerChg"
  | "Dep"
  | "Atm"
  | "Pos"
  | "Xfer"
  | "Check"
  | "Payment"
  | "Cash"
  | "DirectDep"
  | "DirectDebit"
  | "RepeatPmt"
  | "Other";

/** One line of a bank transaction record. */
export interface BankTransactionLine {
  id?: string;
  amount: number;
  balance: number;
  clearedOnDate?: DateTime;
  counterparty?: string | null;
  description?: string | null;
  reconciled: boolean;
  reference?: string | null;
  transactionType: BankTransactionType;
  modifiedDate?: DateTime;
  sourceModifiedDate?: DateTime;
}

/** Transactional banking data for a specific company and account. */
export interface BankTransactions {
  accountId?: string | null;
  transactions?: BankTransactionLine[] | null;
}

/** Hypertext reference link. */
export interface HRef {
  href?: string;
}

/** Paging links returned alongside list responses. */
export interface Links {
  self: HRef;
  current: HRef;
  next?: HRef;
  previous?: HRef;
}

/** Paginated bank transactions response. */
export interface BankTransactionsResponse {
  results?: BankTransactions[];
  pageNumber: number;
  pageSize: number;
  totalResults: number;
  _links: Links;
}

/** Push operation status values. */
export type PushOperationStatus = "Pending" | "Failed" | "Success" | "TimedOut";

/** A validation item attached to a push operation. */
export interface ValidationItem {
  itemId?: string | null;
  message?: string | null;
  validatorName?: string | null;
}

/** Validation decisions made while pushing data into the platform. */
export interface Validation {
  errors?: ValidationItem[] | null;
  warnings?: ValidationItem[] | null;
}

/** Result of an asynchronous push operation. */
export interface PushOperation {
  companyId: string;
  pushOperationKey: string;
  dataConnectionKey: string;
  requestedOnUtc: DateTime;
  completedOnUtc?: DateTime;
  status: PushOperationStatus;
  statusCode: number;
  dataType?: string | null;
  errorMessage?: string | null;
  timeoutInMinutes?: number | null;
  timeoutInSeconds?: number | null;
  validation?: Validation;
}

/** Response returned when bank transactions are pushed to the accounting package. */
export interface CreateBankTransactionsResponse extends PushOperation {
  data?: BankTransactions;
}

/** Push option type discriminator. */
export type PushOptionType =
  | "Array"
  | "Object"
  | "String"
  | "Number"
  | "Boolean"
  | "DateTime"
  | "File"
  | "MultiPart";

/** One allowed value for a push option field. */
export interface PushOptionChoice {
  description?: string;
  displayName?: string;
  required?: boolean;
  type?: PushOptionType;
  value?: string;
}

/** Field validation details reported for a push option. */
export interface PushFieldValidation {
  details: string;
  field?: string;
  ref?: string | null;
}

/** Validation information attached to a push option property. */
export interface PushValidationInfo {
  information?: PushFieldValidation[] | null;
  warnings?: PushFieldValidation[] | null;
}

/** A single property of the push model. */
export interface PushOptionProperty {
  description: string;
  displayName: string;
  options?: PushOptionChoice[] | null;
  properties?: Record<string, PushOptionProperty> | null;
  required: boolean;
  type: PushOptionType;
  validation?: PushValidationInfo;
}

/** The model describing how bank transactions are pushed. */
export interface PushOption {
  description?: string;
  displayName: string;
  options?: PushOptionChoice[] | null;
  properties?: Record<string, PushOptionProperty> | null;
  required: boolean;
  type: PushOptionType;
  validation?: PushValidationInfo | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Codat API key, sent as `Authorization: Basic <base64(apiKey)>`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 408/429/5xx and network failures (default 2). */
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

/** Path parameters shared by every operation in the document. */
export interface CompanyConnectionParams {
  companyId: string;
  connectionId: string;
}

/** Path parameters for operations scoped to a single bank account. */
export interface AccountParams extends CompanyConnectionParams {
  accountId: string;
}

/** Parameters for `GET .../data/bankAccounts/{accountId}/bankTransactions`. */
export interface ListTransactionsParams extends AccountParams {
  page: number;
  pageSize?: number;
  query?: string;
  orderBy?: string;
}

/** Parameters for `POST .../push/bankAccounts/{accountId}/bankTransactions`. */
export interface CreateBankTransactionsParams extends AccountParams {
  body: BankTransactions;
  allowSyncOnPushComplete?: boolean;
  timeoutInMinutes?: number;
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

function isRetryable(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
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

function encodeBasic(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function fillPath<Params extends object>(template: string, params: Params): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value: unknown = params[name as keyof Params];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Codat Bank Feeds API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CODAT_API_KEY });
 * const accounts = await client.listBankFeedAccounts({ companyId, connectionId });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET .../connectionInfo/bankFeedAccounts` - list bank feed bank accounts. */
  async listBankFeedAccounts(
    params: CompanyConnectionParams,
    options: RequestOptions = {}
  ): Promise<BankFeedAccount[]> {
    return this.request<BankFeedAccount[]>(
      "GET",
      fillPath(BANK_FEED_ACCOUNTS_PATH, params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../connectionInfo/bankFeedAccounts` - create bank feed bank accounts. */
  async createBankFeedAccounts(
    params: CompanyConnectionParams & { body: BankFeedAccount[] },
    options: RequestOptions = {}
  ): Promise<BankFeedAccount[]> {
    return this.request<BankFeedAccount[]>(
      "PUT",
      fillPath(BANK_FEED_ACCOUNTS_PATH, params),
      {},
      params.body,
      options
    );
  }

  /** `PATCH .../connectionInfo/bankFeedAccounts/{accountId}` - update one bank feed account. */
  async updateBankFeedAccount(
    params: AccountParams & { body: BankFeedAccount },
    options: RequestOptions = {}
  ): Promise<BankFeedAccount> {
    return this.request<BankFeedAccount>(
      "PATCH",
      fillPath(BANK_FEED_ACCOUNT_PATH, params),
      {},
      params.body,
      options
    );
  }

  /** `GET .../data/bankAccounts/{accountId}/bankTransactions` - list bank transactions. */
  async listBankAccountTransactions(
    params: ListTransactionsParams,
    options: RequestOptions = {}
  ): Promise<BankTransactionsResponse> {
    return this.request<BankTransactionsResponse>(
      "GET",
      fillPath(BANK_TRANSACTIONS_PATH, params),
      { page: params.page, pageSize: params.pageSize, query: params.query, orderBy: params.orderBy },
      undefined,
      options
    );
  }

  /** `GET .../options/bankAccounts/{accountId}/bankTransactions` - push options model. */
  async getCreateBankAccountModel(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<PushOption> {
    return this.request<PushOption>(
      "GET",
      fillPath(BANK_TRANSACTIONS_OPTIONS_PATH, params),
      {},
      undefined,
      options
    );
  }

  /** `POST .../push/bankAccounts/{accountId}/bankTransactions` - push bank transactions. */
  async createBankTransactions(
    params: CreateBankTransactionsParams,
    options: RequestOptions = {}
  ): Promise<CreateBankTransactionsResponse> {
    return this.request<CreateBankTransactionsResponse>(
      "POST",
      fillPath(PUSH_BANK_TRANSACTIONS_PATH, params),
      {
        allowSyncOnPushComplete: params.allowSyncOnPushComplete,
        timeoutInMinutes: params.timeoutInMinutes,
      },
      params.body,
      options
    );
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
        if (this.apiKey !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Basic ${encodeBasic(this.apiKey)}`);
        }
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
        if (isRetryable(response.status) && attempt < this.maxRetries) {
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
