/**
 * Zero-dependency TypeScript SDK for the VTEX Customer Credit API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A credit account as returned by the account search and retrieve endpoints. */
export interface Account {
  account: string;
  balance: number;
  creditLimit: number;
  description: string;
  email: string;
  lastUpdate: string;
  document?: string;
  documentType?: string;
}

/** Paged envelope of credit accounts. */
export interface AccountsPage {
  data: Account[];
  summary: { count: number };
}

/** An invoice issued against a credit account. */
export interface Invoice {
  id: string;
  status: string;
  value: number;
  checkingAccountId: string;
  createdAt: string;
  updatedAt: string;
  paymentLink: string | null;
  originalDueDate: string;
  dueDate: string;
  description: string;
  observation: string | null;
}

/** Paged envelope of invoices with an aggregate total. */
export interface InvoicesPage {
  data: Invoice[];
  summary: { count: number; total: number };
}

/** Account statement ledger. */
export interface Statements {
  statements: Array<{ date: string; description: string; value: number }>;
  currentBalance: number;
  intervalBalance: number;
  previousBalance: number;
}

/** Store level credit configuration. */
export interface StoreConfig {
  dailyInterestRate: number;
  invoicePostponementLimit: number;
  taxRate: number;
  tolerancePercent: number;
}

/** Store configuration accepted when creating or changing it. */
export interface StoreConfigInput {
  automaticCheckingAccountCreationEnabled: boolean;
  dailyInterestRate: string;
  defaultCreditValue: string;
  invoicePostponementLimit: string;
  maxPostponementDays: string;
  maxPreAuthorizationGrowthRate: string;
  myCreditsEnabled: boolean;
  postponementEnabled: boolean;
  taxRate: string;
  toleranceEnabled: boolean;
}

/** Result of a settlement or refund operation. */
export interface SettlementResult {
  id: string;
  value: number;
}

/** Body accepted when opening an account. */
export interface OpenAccountBody {
  creditLimit: string;
  description: string;
  document: string;
  documentType: string;
  email: string;
  tolerance: string;
}

/** Body accepted when opening or changing an account by identifier. */
export interface OpenOrChangeAccountBody {
  email: string;
  id: string;
  creditLimit?: number;
  document?: string;
}

/** Body accepted when closing an account. */
export interface CloseAccountBody {
  document: string;
  documentType: string;
  email: string;
}

/** Body accepted when updating the email and description of an account. */
export interface UpdateAccountBody {
  description: string;
  email: string;
}

/** Body accepted when changing an invoice. */
export interface ChangeInvoiceBody {
  status: string;
  observation: string;
  paymentLink: string;
}

/** Body accepted by the pre-authorization endpoints. */
export interface PreAuthorizationBody {
  value: string;
  settle: boolean;
  installments: string;
  expirationDate: string;
}

/** Values accepted as the invoice `status` filter and update payload. */
export type InvoiceStatus = "Paid" | "Cancelled" | "Open" | "Opened";

/** Query parameters of the invoice search endpoint. */
export interface InvoiceQuery {
  from?: string;
  to?: string;
  createdDateFrom?: string;
  createdDateTo?: string;
  value?: number;
  status?: string;
  friendlyId?: string;
  creditAccountId?: string;
}

/** Optional header overrides shared by every operation. */
export interface RequestHeaders {
  accept?: string;
  contentType?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** Construction options for the client. */
export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  appKey?: string;
  appToken?: string;
}

/** Error thrown for non-retryable or exhausted HTTP failures. */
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

/** Every (METHOD, path) pair declared by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/creditcontrol/accounts", operationId: "Searchallaccounts" },
  { method: "POST", path: "/api/creditcontrol/accounts", operationId: "OpenanAccount" },
  { method: "PUT", path: "/api/creditcontrol/accounts/{accountId}", operationId: "OpenorChangeAccount" },
  { method: "DELETE", path: "/api/creditcontrol/accounts/{creditAccountId}", operationId: "CloseanAccount" },
  { method: "GET", path: "/api/creditcontrol/accounts/{creditAccountId}", operationId: "RetrieveaAccountbyId" },
  {
    method: "PUT",
    path: "/api/creditcontrol/accounts/{creditAccountId}",
    operationId: "Updateemailanddescriptionofaaccount",
  },
  {
    method: "PUT",
    path: "/api/creditcontrol/accounts/{creditAccountId}/creditlimit",
    operationId: "ChangecreditlimitofanAccount",
  },
  {
    method: "POST",
    path: "/api/creditcontrol/accounts/{creditAccountId}/holders",
    operationId: "AddanaccountHolder",
  },
  {
    method: "DELETE",
    path: "/api/creditcontrol/accounts/{creditAccountId}/holders/{holderId}",
    operationId: "Deleteanaccountholder",
  },
  {
    method: "GET",
    path: "/api/creditcontrol/accounts/{creditAccountId}/invoices",
    operationId: "SearchallinvoicesofaAccount",
  },
  {
    method: "DELETE",
    path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}",
    operationId: "CancelInvoice",
  },
  {
    method: "GET",
    path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}",
    operationId: "RetrieveInvoicebyId",
  },
  {
    method: "PUT",
    path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}",
    operationId: "ChangeInvoice",
  },
  {
    method: "POST",
    path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}/payments",
    operationId: "MarkaninvoiceasPaid",
  },
  {
    method: "PUT",
    path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}/postponement",
    operationId: "Postponeaninvoice",
  },
  {
    method: "GET",
    path: "/api/creditcontrol/accounts/{creditAccountId}/statements",
    operationId: "Accountstatements",
  },
  {
    method: "PUT",
    path: "/api/creditcontrol/accounts/{creditAccountId}/statements/{statementId}",
    operationId: "Decreasebalanceofanaccount",
  },
  {
    method: "PUT",
    path: "/api/creditcontrol/accounts/{creditAccountId}/tolerance",
    operationId: "Changetoleranceofanaccount",
  },
  {
    method: "POST",
    path: "/api/creditcontrol/accounts/{creditAccountId}/transaction",
    operationId: "CreateaPreAuthorization",
  },
  {
    method: "DELETE",
    path: "/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}",
    operationId: "CancelaPreAuthorization",
  },
  {
    method: "PUT",
    path: "/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}",
    operationId: "CreateaPreAuthorization(usingid)",
  },
  {
    method: "POST",
    path: "/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/refunds",
    operationId: "PartialorTotalRefundaSettlement",
  },
  {
    method: "PUT",
    path: "/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/settlement",
    operationId: "CreateorUpdateSettlement",
  },
  { method: "GET", path: "/api/creditcontrol/invoices", operationId: "Searchallinvoices" },
  { method: "GET", path: "/api/creditcontrol/storeconfig", operationId: "Retrievestoreconfiguration" },
  { method: "PUT", path: "/api/creditcontrol/storeconfig", operationId: "Createorchangestoreconfiguration" },
];

export const DEFAULT_BASE_URL = "https://vtex.local";

type QueryValue = string | number | boolean | undefined;

interface RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  accept?: string;
  contentType?: string;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name} (${match})`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{"]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Client for the VTEX Customer Credit API.
 *
 * Authenticate either with a VTEX ID token sent in the Authorization header or
 * with the AppKey/AppToken pair (`X-VTEX-API-AppKey`, `X-VTEX-API-AppToken`).
 */
export class CustomerCreditClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.appKey !== undefined) {
      this.headers["X-VTEX-API-AppKey"] = options.appKey;
    }
    if (options.appToken !== undefined) {
      this.headers["X-VTEX-API-AppToken"] = options.appToken;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, opts.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      headers.set("Accept", sanitizeHeaderValue(opts.accept ?? "application/json"));
      let payload: string | undefined;
      if (opts.body !== undefined) {
        headers.set("Content-Type", sanitizeHeaderValue(opts.contentType ?? "application/json"));
        payload = JSON.stringify(opts.body);
      } else if (opts.contentType !== undefined) {
        headers.set("Content-Type", sanitizeHeaderValue(opts.contentType));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Search all accounts (GET /api/creditcontrol/accounts). */
  searchAllAccounts(headers: RequestHeaders = {}): Promise<AccountsPage> {
    return this.request<AccountsPage>("GET", "/api/creditcontrol/accounts", {
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Open an account (POST /api/creditcontrol/accounts). */
  openAccount(body: OpenAccountBody, headers: RequestHeaders = {}): Promise<string> {
    return this.request<string>("POST", "/api/creditcontrol/accounts", {
      body,
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Open or change an account (PUT /api/creditcontrol/accounts/{accountId}). */
  openOrChangeAccount(accountId: string, body: OpenOrChangeAccountBody, headers: RequestHeaders = {}): Promise<string> {
    return this.request<string>("PUT", fillPath("/api/creditcontrol/accounts/{accountId}", { accountId }), {
      body,
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Close an account (DELETE /api/creditcontrol/accounts/{creditAccountId}). */
  closeAccount(creditAccountId: string, body: CloseAccountBody, headers: RequestHeaders = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath("/api/creditcontrol/accounts/{creditAccountId}", { creditAccountId }), {
      body,
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Retrieve an account by id (GET /api/creditcontrol/accounts/{creditAccountId}). */
  getAccountById(creditAccountId: string, headers: RequestHeaders = {}): Promise<Account> {
    return this.request<Account>("GET", fillPath("/api/creditcontrol/accounts/{creditAccountId}", { creditAccountId }), {
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Update the email and description of an account (PUT /api/creditcontrol/accounts/{creditAccountId}). */
  updateAccount(creditAccountId: string, body: UpdateAccountBody, headers: RequestHeaders = {}): Promise<string> {
    return this.request<string>("PUT", fillPath("/api/creditcontrol/accounts/{creditAccountId}", { creditAccountId }), {
      body,
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Change the credit limit of an account (PUT .../{creditAccountId}/creditlimit). */
  changeCreditLimit(creditAccountId: string, body: { value: number }, headers: RequestHeaders = {}): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/creditlimit", { creditAccountId }),
      { body, accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Add an account holder (POST .../{creditAccountId}/holders). */
  addHolder(creditAccountId: string, body: { claims: { email: string } }, headers: RequestHeaders = {}): Promise<AccountsPage> {
    return this.request<AccountsPage>(
      "POST",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/holders", { creditAccountId }),
      { body, accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Delete an account holder (DELETE .../{creditAccountId}/holders/{holderId}). */
  deleteHolder(creditAccountId: string, holderId: string, headers: RequestHeaders = {}): Promise<AccountsPage> {
    return this.request<AccountsPage>(
      "DELETE",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/holders/{holderId}", { creditAccountId, holderId }),
      { accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Search all invoices of an account (GET .../{creditAccountId}/invoices). */
  getAccountInvoices(creditAccountId: string, headers: RequestHeaders = {}): Promise<InvoicesPage> {
    return this.request<InvoicesPage>(
      "GET",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/invoices", { creditAccountId }),
      { accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Cancel an invoice (DELETE .../{creditAccountId}/invoices/{invoiceId}). */
  cancelInvoice(creditAccountId: string, invoiceId: string, headers: RequestHeaders = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}", { creditAccountId, invoiceId }),
      { accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Retrieve an invoice by id (GET .../{creditAccountId}/invoices/{invoiceId}). */
  getInvoiceById(creditAccountId: string, invoiceId: string, headers: RequestHeaders = {}): Promise<Invoice> {
    return this.request<Invoice>(
      "GET",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}", { creditAccountId, invoiceId }),
      { accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Change an invoice (PUT .../{creditAccountId}/invoices/{invoiceId}). */
  changeInvoice(
    creditAccountId: string,
    invoiceId: string,
    body: ChangeInvoiceBody,
    params: RequestHeaders & { friendlyId?: string } = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}", { creditAccountId, invoiceId }),
      {
        query: { friendlyId: params.friendlyId },
        body,
        accept: params.accept,
        contentType: params.contentType,
      }
    );
  }

  /** Mark an invoice as paid (POST .../{creditAccountId}/invoices/{invoiceId}/payments). */
  payInvoice(
    creditAccountId: string,
    invoiceId: string,
    body: { value: string },
    headers: RequestHeaders = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}/payments", {
        creditAccountId,
        invoiceId,
      }),
      { body, accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Postpone an invoice (PUT .../{creditAccountId}/invoices/{invoiceId}/postponement). */
  postponeInvoice(
    creditAccountId: string,
    invoiceId: string,
    body: { dueDays: string },
    headers: RequestHeaders = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}/postponement", {
        creditAccountId,
        invoiceId,
      }),
      { body, accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Get the account statements (GET .../{creditAccountId}/statements). */
  getStatements(creditAccountId: string, headers: RequestHeaders = {}): Promise<Statements> {
    return this.request<Statements>(
      "GET",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/statements", { creditAccountId }),
      { accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Decrease the balance of an account (PUT .../{creditAccountId}/statements/{statementId}). */
  decreaseBalance(
    creditAccountId: string,
    statementId: string,
    body: { value: string },
    headers: RequestHeaders = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/statements/{statementId}", {
        creditAccountId,
        statementId,
      }),
      { body, accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Change the tolerance of an account (PUT .../{creditAccountId}/tolerance). */
  changeTolerance(creditAccountId: string, body: { value: number }, headers: RequestHeaders = {}): Promise<void> {
    return this.request<void>("PUT", fillPath("/api/creditcontrol/accounts/{creditAccountId}/tolerance", { creditAccountId }), {
      body,
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Create a pre-authorization (POST .../{creditAccountId}/transaction). */
  createPreAuthorization(creditAccountId: string, body: PreAuthorizationBody, headers: RequestHeaders = {}): Promise<void> {
    return this.request<void>("POST", fillPath("/api/creditcontrol/accounts/{creditAccountId}/transaction", { creditAccountId }), {
      body,
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Cancel a pre-authorization (DELETE .../{creditAccountId}/transactions/{transactionId}). */
  cancelPreAuthorization(creditAccountId: string, transactionId: string, headers: RequestHeaders = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}", {
        creditAccountId,
        transactionId,
      }),
      { accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Create a pre-authorization reusing a transaction id (PUT .../transactions/{transactionId}). */
  createPreAuthorizationWithId(
    creditAccountId: string,
    transactionId: string,
    body: PreAuthorizationBody,
    headers: RequestHeaders = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}", {
        creditAccountId,
        transactionId,
      }),
      { body, accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Partial or total refund of a settlement (POST .../transactions/{transactionId}/refunds). */
  refundSettlement(
    creditAccountId: string,
    transactionId: string,
    body: { value: string },
    headers: RequestHeaders = {}
  ): Promise<SettlementResult> {
    return this.request<SettlementResult>(
      "POST",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/refunds", {
        creditAccountId,
        transactionId,
      }),
      { body, accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Create or update a settlement (PUT .../transactions/{transactionId}/settlement). */
  createOrUpdateSettlement(
    creditAccountId: string,
    transactionId: string,
    body: { value: string },
    headers: RequestHeaders = {}
  ): Promise<SettlementResult> {
    return this.request<SettlementResult>(
      "PUT",
      fillPath("/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/settlement", {
        creditAccountId,
        transactionId,
      }),
      { body, accept: headers.accept, contentType: headers.contentType }
    );
  }

  /** Search all invoices (GET /api/creditcontrol/invoices). */
  searchAllInvoices(query: InvoiceQuery = {}, headers: RequestHeaders = {}): Promise<InvoicesPage> {
    return this.request<InvoicesPage>("GET", "/api/creditcontrol/invoices", {
      query: {
        from: query.from,
        to: query.to,
        createdDateFrom: query.createdDateFrom,
        createdDateTo: query.createdDateTo,
        value: query.value,
        status: query.status,
        friendlyId: query.friendlyId,
        creditAccountId: query.creditAccountId,
      },
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Retrieve the store configuration (GET /api/creditcontrol/storeconfig). */
  getStoreConfig(headers: RequestHeaders = {}): Promise<StoreConfig> {
    return this.request<StoreConfig>("GET", "/api/creditcontrol/storeconfig", {
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }

  /** Create or change the store configuration (PUT /api/creditcontrol/storeconfig). */
  saveStoreConfig(body: StoreConfigInput, headers: RequestHeaders = {}): Promise<StoreConfig> {
    return this.request<StoreConfig>("PUT", "/api/creditcontrol/storeconfig", {
      body,
      accept: headers.accept,
      contentType: headers.contentType,
    });
  }
}

/** Create a client with the given options. */
export function createClient(options: ClientOptions = {}): CustomerCreditClient {
  return new CustomerCreditClient(options);
}
