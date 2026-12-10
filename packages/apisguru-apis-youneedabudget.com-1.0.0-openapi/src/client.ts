/**
 * Zero-dependency TypeScript SDK for the YNAB API
 * (`apisguru-apis-youneedabudget.com-1.0.0-openapi`).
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
  { method: "GET", path: "/budgets", operationId: "getBudgets" },
  { method: "GET", path: "/budgets/{budget_id}", operationId: "getBudgetById" },
  { method: "GET", path: "/budgets/{budget_id}/accounts", operationId: "getAccounts" },
  { method: "POST", path: "/budgets/{budget_id}/accounts", operationId: "createAccount" },
  { method: "GET", path: "/budgets/{budget_id}/accounts/{account_id}", operationId: "getAccountById" },
  {
    method: "GET",
    path: "/budgets/{budget_id}/accounts/{account_id}/transactions",
    operationId: "getTransactionsByAccount",
  },
  { method: "GET", path: "/budgets/{budget_id}/categories", operationId: "getCategories" },
  { method: "GET", path: "/budgets/{budget_id}/categories/{category_id}", operationId: "getCategoryById" },
  {
    method: "GET",
    path: "/budgets/{budget_id}/categories/{category_id}/transactions",
    operationId: "getTransactionsByCategory",
  },
  { method: "GET", path: "/budgets/{budget_id}/months", operationId: "getBudgetMonths" },
  { method: "GET", path: "/budgets/{budget_id}/months/{month}", operationId: "getBudgetMonth" },
  {
    method: "GET",
    path: "/budgets/{budget_id}/months/{month}/categories/{category_id}",
    operationId: "getMonthCategoryById",
  },
  {
    method: "PATCH",
    path: "/budgets/{budget_id}/months/{month}/categories/{category_id}",
    operationId: "updateMonthCategory",
  },
  { method: "GET", path: "/budgets/{budget_id}/payee_locations", operationId: "getPayeeLocations" },
  {
    method: "GET",
    path: "/budgets/{budget_id}/payee_locations/{payee_location_id}",
    operationId: "getPayeeLocationById",
  },
  { method: "GET", path: "/budgets/{budget_id}/payees", operationId: "getPayees" },
  { method: "GET", path: "/budgets/{budget_id}/payees/{payee_id}", operationId: "getPayeeById" },
  {
    method: "GET",
    path: "/budgets/{budget_id}/payees/{payee_id}/payee_locations",
    operationId: "getPayeeLocationsByPayee",
  },
  {
    method: "GET",
    path: "/budgets/{budget_id}/payees/{payee_id}/transactions",
    operationId: "getTransactionsByPayee",
  },
  {
    method: "GET",
    path: "/budgets/{budget_id}/scheduled_transactions",
    operationId: "getScheduledTransactions",
  },
  {
    method: "GET",
    path: "/budgets/{budget_id}/scheduled_transactions/{scheduled_transaction_id}",
    operationId: "getScheduledTransactionById",
  },
  { method: "GET", path: "/budgets/{budget_id}/settings", operationId: "getBudgetSettingsById" },
  { method: "GET", path: "/budgets/{budget_id}/transactions", operationId: "getTransactions" },
  { method: "PATCH", path: "/budgets/{budget_id}/transactions", operationId: "updateTransactions" },
  { method: "POST", path: "/budgets/{budget_id}/transactions", operationId: "createTransaction" },
  { method: "POST", path: "/budgets/{budget_id}/transactions/bulk", operationId: "bulkCreateTransactions" },
  { method: "POST", path: "/budgets/{budget_id}/transactions/import", operationId: "importTransactions" },
  {
    method: "DELETE",
    path: "/budgets/{budget_id}/transactions/{transaction_id}",
    operationId: "deleteTransaction",
  },
  {
    method: "GET",
    path: "/budgets/{budget_id}/transactions/{transaction_id}",
    operationId: "getTransactionById",
  },
  {
    method: "PUT",
    path: "/budgets/{budget_id}/transactions/{transaction_id}",
    operationId: "updateTransaction",
  },
  { method: "GET", path: "/user", operationId: "getUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON object accepted as a request body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Envelope shared by every YNAB response (`{ "data": ... }`). */
export interface DataEnvelope<T> {
  readonly data: T;
}

/** Milliunits are thousandths of a currency unit; the API's money type. */
export type Milliunits = number;

/** A budget account. */
export interface Account {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly on_budget: boolean;
  readonly closed: boolean;
  readonly note?: string | null;
  readonly balance: Milliunits;
  readonly cleared_balance: Milliunits;
  readonly uncleared_balance: Milliunits;
  readonly transfer_payee_id: string | null;
  readonly deleted: boolean;
}

/** Summary of a budget. */
export interface BudgetSummary {
  readonly id: string;
  readonly name: string;
  readonly last_modified_on?: string;
  readonly first_month?: string;
  readonly last_month?: string;
  readonly date_format?: { readonly format: string };
  readonly currency_format?: Readonly<Record<string, string | number | boolean | null>>;
}

/** A budget category. */
export interface Category {
  readonly id: string;
  readonly category_group_id: string;
  readonly name: string;
  readonly hidden: boolean;
  readonly note?: string | null;
  readonly budgeted: Milliunits;
  readonly activity: Milliunits;
  readonly balance: Milliunits;
  readonly deleted: boolean;
}

/** A category group with its nested categories. */
export interface CategoryGroupWithCategories {
  readonly id: string;
  readonly name: string;
  readonly hidden: boolean;
  readonly deleted: boolean;
  readonly categories: readonly Category[];
}

/** A budget month summary. */
export interface MonthSummary {
  readonly month: string;
  readonly note?: string | null;
  readonly income: Milliunits;
  readonly budgeted: Milliunits;
  readonly activity: Milliunits;
  readonly to_be_budgeted: Milliunits;
  readonly age_of_money?: number | null;
  readonly deleted: boolean;
}

/** A payee. */
export interface Payee {
  readonly id: string;
  readonly name: string;
  readonly transfer_account_id?: string | null;
  readonly deleted: boolean;
}

/** A payee GPS location. */
export interface PayeeLocation {
  readonly id: string;
  readonly payee_id: string;
  readonly latitude: string;
  readonly longitude: string;
  readonly deleted: boolean;
}

/** A transaction summary. */
export interface TransactionSummary {
  readonly id: string;
  readonly date: string;
  readonly amount: Milliunits;
  readonly memo?: string | null;
  readonly cleared: string;
  readonly approved: boolean;
  readonly flag_color?: string | null;
  readonly account_id: string;
  readonly payee_id?: string | null;
  readonly category_id?: string | null;
  readonly transfer_account_id?: string | null;
  readonly import_id?: string | null;
  readonly deleted: boolean;
}

/** A scheduled transaction summary. */
export interface ScheduledTransactionSummary {
  readonly id: string;
  readonly date_first: string;
  readonly date_next: string;
  readonly frequency: string;
  readonly amount: Milliunits;
  readonly memo?: string | null;
  readonly account_id: string;
  readonly payee_id?: string | null;
  readonly category_id?: string | null;
  readonly deleted: boolean;
}

/** The authenticated user. */
export interface User {
  readonly id: string;
}

/** Budget display settings. */
export interface BudgetSettings {
  readonly date_format: { readonly format: string };
  readonly currency_format: Readonly<Record<string, string | number | boolean | null>>;
}

/** Subtransaction supplied when writing a split transaction. */
export interface SaveSubTransaction {
  readonly amount: Milliunits;
  readonly payee_id?: string | null;
  readonly payee_name?: string | null;
  readonly category_id?: string | null;
  readonly memo?: string | null;
}

/** Fields accepted when creating or updating a transaction. */
export interface SaveTransactionWithOptionalFields {
  readonly account_id?: string;
  readonly date?: string;
  readonly amount?: Milliunits;
  readonly payee_id?: string | null;
  readonly payee_name?: string | null;
  readonly category_id?: string | null;
  readonly memo?: string | null;
  readonly cleared?: "cleared" | "uncleared" | "reconciled";
  readonly approved?: boolean;
  readonly flag_color?: "red" | "orange" | "yellow" | "green" | "blue" | "purple" | null;
  readonly import_id?: string | null;
  readonly subtransactions?: readonly SaveSubTransaction[];
}

/** A transaction to create. */
export interface SaveTransaction extends SaveTransactionWithOptionalFields {
  readonly account_id: string;
  readonly date: string;
  readonly amount: Milliunits;
}

/** A transaction to update, addressed by `id` or `import_id`. */
export interface SaveTransactionWithId extends SaveTransactionWithOptionalFields {
  readonly id?: string | null;
  readonly import_id?: string | null;
}

/** An account to create. */
export interface SaveAccount {
  readonly name: string;
  readonly type: string;
  readonly balance: Milliunits;
}

/** Wrapper for `POST /budgets/{budget_id}/accounts`. */
export interface PostAccountWrapper {
  readonly account: SaveAccount;
}

/** Wrapper for `POST /budgets/{budget_id}/transactions`. */
export interface PostTransactionsWrapper {
  readonly transaction?: SaveTransaction;
  readonly transactions?: readonly SaveTransaction[];
}

/** Wrapper for `PATCH /budgets/{budget_id}/transactions`. */
export interface PatchTransactionsWrapper {
  readonly transactions: readonly SaveTransactionWithId[];
}

/** Wrapper for `PUT /budgets/{budget_id}/transactions/{transaction_id}`. */
export interface PutTransactionWrapper {
  readonly transaction: SaveTransaction;
}

/** Body for `POST /budgets/{budget_id}/transactions/bulk`. */
export interface BulkTransactions {
  readonly transactions: readonly SaveTransaction[];
}

/** Category amount to update for a month. */
export interface SaveMonthCategory {
  readonly budgeted: Milliunits;
}

/** Wrapper for `PATCH /budgets/{budget_id}/months/{month}/categories/{category_id}`. */
export interface PatchMonthCategoryWrapper {
  readonly category: SaveMonthCategory;
}

/** Delta-sync query parameters (`last_knowledge_of_server`). */
export interface DeltaParams {
  readonly last_knowledge_of_server?: number;
}

/** Transaction listing filters. */
export interface TransactionFilterParams extends DeltaParams {
  readonly since_date?: string;
  readonly type?: "uncategorized" | "unapproved";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Personal access token or OAuth access token sent as a bearer token. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.ynab.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(PATH_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

interface RequestConfig {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the YNAB API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.YNAB_TOKEN });
 * const { data } = await client.getBudgets();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `GET /budgets` — budgets with summary information. */
  getBudgets(
    params: { readonly include_accounts?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ budgets: BudgetSummary[]; default_budget?: BudgetSummary }>> {
    return this.request("GET", "/budgets", {
      query: { include_accounts: params.include_accounts },
      signal: options.signal,
    });
  }

  /** `GET /budgets/{budget_id}` — single budget with all related entities. */
  getBudgetById(
    params: { readonly budget_id: string } & DeltaParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ budget: BudgetSummary; server_knowledge: number }>> {
    return this.request("GET", fillPath("/budgets/{budget_id}", { budget_id: params.budget_id }), {
      query: { last_knowledge_of_server: params.last_knowledge_of_server },
      signal: options.signal,
    });
  }

  /** `GET /budgets/{budget_id}/accounts` — all accounts of a budget. */
  getAccounts(
    params: { readonly budget_id: string } & DeltaParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ accounts: Account[]; server_knowledge: number }>> {
    return this.request("GET", fillPath("/budgets/{budget_id}/accounts", { budget_id: params.budget_id }), {
      query: { last_knowledge_of_server: params.last_knowledge_of_server },
      signal: options.signal,
    });
  }

  /** `POST /budgets/{budget_id}/accounts` — create a new account. */
  createAccount(
    params: { readonly budget_id: string; readonly account: SaveAccount },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ account: Account }>> {
    return this.request("POST", fillPath("/budgets/{budget_id}/accounts", { budget_id: params.budget_id }), {
      body: { account: params.account },
      signal: options.signal,
    });
  }

  /** `GET /budgets/{budget_id}/accounts/{account_id}` — single account. */
  getAccountById(
    params: { readonly budget_id: string; readonly account_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ account: Account }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/accounts/{account_id}", {
        budget_id: params.budget_id,
        account_id: params.account_id,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/accounts/{account_id}/transactions` — account transactions. */
  getTransactionsByAccount(
    params: { readonly budget_id: string; readonly account_id: string } & TransactionFilterParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transactions: TransactionSummary[]; server_knowledge: number }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/accounts/{account_id}/transactions", {
        budget_id: params.budget_id,
        account_id: params.account_id,
      }),
      {
        query: {
          since_date: params.since_date,
          type: params.type,
          last_knowledge_of_server: params.last_knowledge_of_server,
        },
        signal: options.signal,
      }
    );
  }

  /** `GET /budgets/{budget_id}/categories` — categories grouped by category group. */
  getCategories(
    params: { readonly budget_id: string } & DeltaParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ category_groups: CategoryGroupWithCategories[]; server_knowledge: number }>> {
    return this.request("GET", fillPath("/budgets/{budget_id}/categories", { budget_id: params.budget_id }), {
      query: { last_knowledge_of_server: params.last_knowledge_of_server },
      signal: options.signal,
    });
  }

  /** `GET /budgets/{budget_id}/categories/{category_id}` — single category. */
  getCategoryById(
    params: { readonly budget_id: string; readonly category_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ category: Category }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/categories/{category_id}", {
        budget_id: params.budget_id,
        category_id: params.category_id,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/categories/{category_id}/transactions` — category transactions. */
  getTransactionsByCategory(
    params: { readonly budget_id: string; readonly category_id: string } & TransactionFilterParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transactions: TransactionSummary[]; server_knowledge: number }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/categories/{category_id}/transactions", {
        budget_id: params.budget_id,
        category_id: params.category_id,
      }),
      {
        query: {
          since_date: params.since_date,
          type: params.type,
          last_knowledge_of_server: params.last_knowledge_of_server,
        },
        signal: options.signal,
      }
    );
  }

  /** `GET /budgets/{budget_id}/months` — all budget months. */
  getBudgetMonths(
    params: { readonly budget_id: string } & DeltaParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ months: MonthSummary[]; server_knowledge: number }>> {
    return this.request("GET", fillPath("/budgets/{budget_id}/months", { budget_id: params.budget_id }), {
      query: { last_knowledge_of_server: params.last_knowledge_of_server },
      signal: options.signal,
    });
  }

  /** `GET /budgets/{budget_id}/months/{month}` — single budget month. */
  getBudgetMonth(
    params: { readonly budget_id: string; readonly month: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ month: MonthSummary }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/months/{month}", {
        budget_id: params.budget_id,
        month: params.month,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/months/{month}/categories/{category_id}` — month category. */
  getMonthCategoryById(
    params: { readonly budget_id: string; readonly month: string; readonly category_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ category: Category }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/months/{month}/categories/{category_id}", {
        budget_id: params.budget_id,
        month: params.month,
        category_id: params.category_id,
      }),
      { signal: options.signal }
    );
  }

  /** `PATCH /budgets/{budget_id}/months/{month}/categories/{category_id}` — update the budgeted amount. */
  updateMonthCategory(
    params: {
      readonly budget_id: string;
      readonly month: string;
      readonly category_id: string;
      readonly category: SaveMonthCategory;
    },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ category: Category; server_knowledge: number }>> {
    return this.request(
      "PATCH",
      fillPath("/budgets/{budget_id}/months/{month}/categories/{category_id}", {
        budget_id: params.budget_id,
        month: params.month,
        category_id: params.category_id,
      }),
      { body: { category: params.category }, signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/payee_locations` — all payee locations. */
  getPayeeLocations(
    params: { readonly budget_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ payee_locations: PayeeLocation[] }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/payee_locations", { budget_id: params.budget_id }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/payee_locations/{payee_location_id}` — single payee location. */
  getPayeeLocationById(
    params: { readonly budget_id: string; readonly payee_location_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ payee_location: PayeeLocation }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/payee_locations/{payee_location_id}", {
        budget_id: params.budget_id,
        payee_location_id: params.payee_location_id,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/payees` — all payees. */
  getPayees(
    params: { readonly budget_id: string } & DeltaParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ payees: Payee[]; server_knowledge: number }>> {
    return this.request("GET", fillPath("/budgets/{budget_id}/payees", { budget_id: params.budget_id }), {
      query: { last_knowledge_of_server: params.last_knowledge_of_server },
      signal: options.signal,
    });
  }

  /** `GET /budgets/{budget_id}/payees/{payee_id}` — single payee. */
  getPayeeById(
    params: { readonly budget_id: string; readonly payee_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ payee: Payee }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/payees/{payee_id}", {
        budget_id: params.budget_id,
        payee_id: params.payee_id,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/payees/{payee_id}/payee_locations` — locations of one payee. */
  getPayeeLocationsByPayee(
    params: { readonly budget_id: string; readonly payee_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ payee_locations: PayeeLocation[] }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/payees/{payee_id}/payee_locations", {
        budget_id: params.budget_id,
        payee_id: params.payee_id,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/payees/{payee_id}/transactions` — payee transactions. */
  getTransactionsByPayee(
    params: { readonly budget_id: string; readonly payee_id: string } & TransactionFilterParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transactions: TransactionSummary[]; server_knowledge: number }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/payees/{payee_id}/transactions", {
        budget_id: params.budget_id,
        payee_id: params.payee_id,
      }),
      {
        query: {
          since_date: params.since_date,
          type: params.type,
          last_knowledge_of_server: params.last_knowledge_of_server,
        },
        signal: options.signal,
      }
    );
  }

  /** `GET /budgets/{budget_id}/scheduled_transactions` — all scheduled transactions. */
  getScheduledTransactions(
    params: { readonly budget_id: string } & DeltaParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ scheduled_transactions: ScheduledTransactionSummary[]; server_knowledge: number }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/scheduled_transactions", { budget_id: params.budget_id }),
      {
        query: { last_knowledge_of_server: params.last_knowledge_of_server },
        signal: options.signal,
      }
    );
  }

  /** `GET /budgets/{budget_id}/scheduled_transactions/{scheduled_transaction_id}` — one scheduled transaction. */
  getScheduledTransactionById(
    params: { readonly budget_id: string; readonly scheduled_transaction_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ scheduled_transaction: ScheduledTransactionSummary }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/scheduled_transactions/{scheduled_transaction_id}", {
        budget_id: params.budget_id,
        scheduled_transaction_id: params.scheduled_transaction_id,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/settings` — budget settings. */
  getBudgetSettingsById(
    params: { readonly budget_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ settings: BudgetSettings }>> {
    return this.request("GET", fillPath("/budgets/{budget_id}/settings", { budget_id: params.budget_id }), {
      signal: options.signal,
    });
  }

  /** `GET /budgets/{budget_id}/transactions` — budget transactions. */
  getTransactions(
    params: { readonly budget_id: string } & TransactionFilterParams,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transactions: TransactionSummary[]; server_knowledge: number }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/transactions", { budget_id: params.budget_id }),
      {
        query: {
          since_date: params.since_date,
          type: params.type,
          last_knowledge_of_server: params.last_knowledge_of_server,
        },
        signal: options.signal,
      }
    );
  }

  /** `PATCH /budgets/{budget_id}/transactions` — update multiple transactions by id or import_id. */
  updateTransactions(
    params: { readonly budget_id: string; readonly transactions: readonly SaveTransactionWithId[] },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transaction_ids: string[]; server_knowledge: number }>> {
    return this.request(
      "PATCH",
      fillPath("/budgets/{budget_id}/transactions", { budget_id: params.budget_id }),
      { body: { transactions: params.transactions }, signal: options.signal }
    );
  }

  /** `POST /budgets/{budget_id}/transactions` — create one or many transactions. */
  createTransaction(
    params: { readonly budget_id: string } & PostTransactionsWrapper,
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transaction_ids: string[]; server_knowledge: number }>> {
    const body: PostTransactionsWrapper = {};
    const payload: { transaction?: SaveTransaction; transactions?: readonly SaveTransaction[] } = body;
    if (params.transaction !== undefined) {
      payload.transaction = params.transaction;
    }
    if (params.transactions !== undefined) {
      payload.transactions = params.transactions;
    }
    return this.request(
      "POST",
      fillPath("/budgets/{budget_id}/transactions", { budget_id: params.budget_id }),
      { body: payload, signal: options.signal }
    );
  }

  /** `POST /budgets/{budget_id}/transactions/bulk` — legacy bulk create. */
  bulkCreateTransactions(
    params: { readonly budget_id: string; readonly transactions: readonly SaveTransaction[] },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ bulk: { transaction_ids: string[]; duplicate_import_ids: string[] } }>> {
    return this.request(
      "POST",
      fillPath("/budgets/{budget_id}/transactions/bulk", { budget_id: params.budget_id }),
      { body: { transactions: params.transactions }, signal: options.signal }
    );
  }

  /** `POST /budgets/{budget_id}/transactions/import` — import from linked accounts. */
  importTransactions(
    params: { readonly budget_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transaction_ids: string[] }>> {
    return this.request(
      "POST",
      fillPath("/budgets/{budget_id}/transactions/import", { budget_id: params.budget_id }),
      { signal: options.signal }
    );
  }

  /** `DELETE /budgets/{budget_id}/transactions/{transaction_id}` — delete a transaction. */
  deleteTransaction(
    params: { readonly budget_id: string; readonly transaction_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transaction: TransactionSummary }>> {
    return this.request(
      "DELETE",
      fillPath("/budgets/{budget_id}/transactions/{transaction_id}", {
        budget_id: params.budget_id,
        transaction_id: params.transaction_id,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /budgets/{budget_id}/transactions/{transaction_id}` — single transaction. */
  getTransactionById(
    params: { readonly budget_id: string; readonly transaction_id: string },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transaction: TransactionSummary }>> {
    return this.request(
      "GET",
      fillPath("/budgets/{budget_id}/transactions/{transaction_id}", {
        budget_id: params.budget_id,
        transaction_id: params.transaction_id,
      }),
      { signal: options.signal }
    );
  }

  /** `PUT /budgets/{budget_id}/transactions/{transaction_id}` — update one transaction. */
  updateTransaction(
    params: {
      readonly budget_id: string;
      readonly transaction_id: string;
      readonly transaction: SaveTransaction;
    },
    options: RequestOptions = {}
  ): Promise<DataEnvelope<{ transaction: TransactionSummary }>> {
    return this.request(
      "PUT",
      fillPath("/budgets/{budget_id}/transactions/{transaction_id}", {
        budget_id: params.budget_id,
        transaction_id: params.transaction_id,
      }),
      { body: { transaction: params.transaction }, signal: options.signal }
    );
  }

  /** `GET /user` — authenticated user information. */
  getUser(options: RequestOptions = {}): Promise<DataEnvelope<{ user: User }>> {
    return this.request("GET", "/user", { signal: options.signal });
  }

  private async request<T>(method: string, path: string, config: RequestConfig = {}): Promise<T> {
    const url = this.buildUrl(path, config.query);
    const hasBody = config.body !== undefined;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(config.body) : undefined,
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        config.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
