/**
 * Zero-dependency TypeScript SDK for the PocketSmith API v2.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };
export type PathParams = { readonly [key: string]: string | number | undefined };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface CurrencySeparators {
  readonly major?: string;
  readonly minor?: string;
}

export interface Currency {
  readonly id?: string;
  readonly name?: string;
  readonly symbol?: string;
  readonly minor_unit?: number;
  readonly separators?: CurrencySeparators;
}

export interface TimeZone {
  readonly abbreviation?: string;
  readonly formatted_name?: string;
  readonly formatted_offset?: string;
  readonly identifier?: string;
  readonly name?: string;
  readonly utc_offset?: number;
}

export interface Scenario {
  readonly id?: number;
  readonly title?: string;
  readonly type?: "no-interest" | "savings" | "debt";
  readonly description?: string;
  readonly interest_rate?: number;
  readonly interest_rate_repeat_id?: number;
  readonly starting_balance?: number;
  readonly starting_balance_date?: string;
  readonly current_balance?: number;
  readonly current_balance_date?: string;
  readonly current_balance_exchange_rate?: number;
  readonly current_balance_in_base_currency?: number;
  readonly safe_balance?: number;
  readonly safe_balance_in_base_currency?: number;
  readonly closing_balance?: number;
  readonly closing_balance_date?: string;
  readonly achieve_date?: string;
  readonly "maximum-value"?: number;
  readonly "minimum-value"?: number;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Institution {
  readonly id?: number;
  readonly title?: string;
  readonly currency_code?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface TransactionAccount {
  readonly id?: number;
  readonly name?: string;
  readonly number?: string;
  readonly type?: string;
  readonly currency_code?: string;
  readonly current_balance?: number;
  readonly current_balance_date?: string;
  readonly current_balance_exchange_rate?: number;
  readonly current_balance_in_base_currency?: number;
  readonly safe_balance?: number;
  readonly safe_balance_in_base_currency?: number;
  readonly starting_balance?: number;
  readonly starting_balance_date?: string;
  readonly institution?: Institution;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Category {
  readonly id?: number;
  readonly title?: string;
  readonly colour?: string;
  readonly is_bill?: boolean;
  readonly is_transfer?: boolean;
  readonly roll_up?: boolean;
  readonly parent_id?: number | null;
  readonly refund_behaviour?: "debits_are_deductions" | "credits_are_refunds" | null;
  readonly children?: Category[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Account {
  readonly id?: number;
  readonly title?: string;
  readonly type?: string;
  readonly currency_code?: string;
  readonly current_balance?: number;
  readonly current_balance_date?: string;
  readonly current_balance_exchange_rate?: number;
  readonly current_balance_in_base_currency?: number;
  readonly safe_balance?: number;
  readonly safe_balance_in_base_currency?: number;
  readonly is_net_worth?: boolean;
  readonly primary_scenario?: Scenario;
  readonly primary_transaction_account?: TransactionAccount;
  readonly scenarios?: Scenario[];
  readonly transaction_accounts?: TransactionAccount[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Attachment {
  readonly id?: number;
  readonly title?: string;
  readonly file_name?: string;
  readonly content_type?: string;
  readonly content_type_meta?: { readonly title?: string; readonly description?: string; readonly extension?: string };
  readonly original_url?: string;
  readonly variants?: { readonly large_url?: string; readonly thumb_url?: string };
  readonly type?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface CategoryRule {
  readonly id?: number;
  readonly payee_matches?: string;
  readonly category?: Category;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Event {
  readonly id?: string;
  readonly series_id?: number;
  readonly series_start_id?: string;
  readonly amount?: number;
  readonly amount_in_base_currency?: number;
  readonly category?: Category;
  readonly scenario?: Scenario;
  readonly colour?: string;
  readonly currency_code?: string;
  readonly date?: string;
  readonly note?: string;
  readonly repeat_interval?: number;
  readonly repeat_type?: "once" | "daily" | "weekly" | "fortnightly" | "monthly" | "yearly" | "each weekday";
  readonly infinite_series?: boolean;
}

export interface Transaction {
  readonly id?: number;
  readonly amount?: number;
  readonly amount_in_base_currency?: number;
  readonly category?: Category;
  readonly cheque_number?: string;
  readonly closing_balance?: number;
  readonly created_at?: string;
  readonly date?: string;
  readonly is_transfer?: boolean;
  readonly labels?: string[];
  readonly memo?: string;
  readonly needs_review?: boolean;
  readonly note?: string;
  readonly original_payee?: string;
  readonly payee?: string;
  readonly status?: "pending" | "posted";
  readonly transaction_account?: TransactionAccount;
  readonly type?: "debit" | "credit";
  readonly updated_at?: string;
  readonly upload_source?: string;
}

export interface Period {
  readonly actual_amount?: number;
  readonly currency_code?: string;
  readonly current?: boolean;
  readonly end_date?: string;
  readonly forecast_amount?: number;
  readonly over_budget?: boolean;
  readonly over_by?: number;
  readonly percentage_used?: number;
  readonly refund_amount?: number;
  readonly start_date?: string;
  readonly under_budget?: boolean;
  readonly under_by?: number;
}

export interface BudgetAnalysis {
  readonly average_actual_amount?: number;
  readonly average_forecast_amount?: number;
  readonly currency_code?: string;
  readonly end_date?: string;
  readonly periods?: Period[];
  readonly start_date?: string;
  readonly total_actual_amount?: number;
  readonly total_forecast_amount?: number;
  readonly total_over_by?: number;
  readonly total_under_by?: number;
}

export interface BudgetAnalysisPackage {
  readonly category?: Category;
  readonly expense?: BudgetAnalysis;
  readonly income?: BudgetAnalysis;
  readonly is_transfer?: boolean;
}

export interface SavedSearch {
  readonly id?: number;
  readonly title?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface User {
  readonly id?: number;
  readonly login?: string;
  readonly name?: string;
  readonly email?: string;
  readonly avatar_url?: string;
  readonly base_currency_code?: string;
  readonly always_show_base_currency?: boolean;
  readonly beta_user?: boolean;
  readonly available_accounts?: number;
  readonly available_budgets?: number;
  readonly time_zone?: string;
  readonly week_start_day?: number;
  readonly is_reviewing_transactions?: boolean;
  readonly using_multiple_currencies?: boolean;
  readonly forecast_start_date?: string;
  readonly forecast_end_date?: string;
  readonly forecast_last_accessed_at?: string;
  readonly forecast_last_updated_at?: string;
  readonly forecast_needs_recalculate?: boolean;
  readonly forecast_defer_recalculate?: boolean;
  readonly last_activity_at?: string;
  readonly last_logged_in_at?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface ErrorResponse {
  readonly error?: string;
}

export type TransactionQuery = QueryParams & {
  readonly start_date?: string;
  readonly end_date?: string;
  readonly updated_since?: string;
  readonly uncategorised?: number;
  readonly type?: "debit" | "credit";
  readonly needs_review?: number;
  readonly search?: string;
  readonly page?: number;
};

export type EventRangeQuery = QueryParams & {
  readonly start_date: string;
  readonly end_date: string;
};

export type BudgetQuery = QueryParams & {
  readonly roll_up?: boolean;
};

export type BudgetSummaryQuery = QueryParams & {
  readonly period: "weeks" | "months" | "years" | "event";
  readonly interval: number;
  readonly start_date: string;
  readonly end_date: string;
};

export type TrendAnalysisQuery = BudgetSummaryQuery & {
  readonly categories: string;
  readonly scenarios: string;
};

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly developerKey?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

const BASE_URL = "https://api.pocketsmith.com/v2";
const RETRYABLE = [429, 502, 503, 504];
const UNSAFE = /[\r\n\0]/;

function parseBody(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    const text = String(value);
    if (!text || text.includes("..") || /[/\\]/.test(text) || UNSAFE.test(text)) {
      throw new Error(`Unsafe path parameter: ${text}`);
    }
    return encodeURIComponent(text).replace(/%2C/gi, ",");
  });
  const url = new URL(
    `${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved.startsWith("/") ? resolved : `/${resolved}`}`
  );
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/accounts/{id}", operationId: "deleteAccount" },
  { method: "GET", path: "/accounts/{id}", operationId: "getAccount" },
  { method: "PUT", path: "/accounts/{id}", operationId: "updateAccount" },
  { method: "GET", path: "/accounts/{id}/transactions", operationId: "listAccountTransactions" },
  { method: "DELETE", path: "/attachments/{id}", operationId: "deleteAttachment" },
  { method: "GET", path: "/attachments/{id}", operationId: "getAttachment" },
  { method: "PUT", path: "/attachments/{id}", operationId: "updateAttachment" },
  { method: "DELETE", path: "/categories/{id}", operationId: "deleteCategory" },
  { method: "GET", path: "/categories/{id}", operationId: "getCategory" },
  { method: "PUT", path: "/categories/{id}", operationId: "updateCategory" },
  { method: "POST", path: "/categories/{id}/category_rules", operationId: "createCategoryRule" },
  { method: "GET", path: "/categories/{id}/transactions", operationId: "listCategoryTransactions" },
  { method: "GET", path: "/currencies", operationId: "listCurrencies" },
  { method: "GET", path: "/currencies/{id}", operationId: "getCurrency" },
  { method: "DELETE", path: "/events/{id}", operationId: "deleteEvent" },
  { method: "GET", path: "/events/{id}", operationId: "getEvent" },
  { method: "PUT", path: "/events/{id}", operationId: "updateEvent" },
  { method: "DELETE", path: "/institutions/{id}", operationId: "deleteInstitution" },
  { method: "GET", path: "/institutions/{id}", operationId: "getInstitution" },
  { method: "PUT", path: "/institutions/{id}", operationId: "updateInstitution" },
  { method: "GET", path: "/institutions/{id}/accounts", operationId: "listInstitutionAccounts" },
  { method: "GET", path: "/me", operationId: "getAuthorisedUser" },
  { method: "GET", path: "/scenarios/{id}/events", operationId: "listScenarioEvents" },
  { method: "POST", path: "/scenarios/{id}/events", operationId: "createScenarioEvent" },
  { method: "GET", path: "/time_zones", operationId: "listTimeZones" },
  { method: "GET", path: "/transaction_accounts/{id}", operationId: "getTransactionAccount" },
  { method: "PUT", path: "/transaction_accounts/{id}", operationId: "updateTransactionAccount" },
  { method: "GET", path: "/transaction_accounts/{id}/transactions", operationId: "listTransactionAccountTransactions" },
  { method: "POST", path: "/transaction_accounts/{id}/transactions", operationId: "createTransaction" },
  { method: "DELETE", path: "/transactions/{id}", operationId: "deleteTransaction" },
  { method: "GET", path: "/transactions/{id}", operationId: "getTransaction" },
  { method: "PUT", path: "/transactions/{id}", operationId: "updateTransaction" },
  { method: "GET", path: "/transactions/{id}/attachments", operationId: "listTransactionAttachments" },
  { method: "POST", path: "/transactions/{id}/attachments", operationId: "assignAttachmentToTransaction" },
  {
    method: "DELETE",
    path: "/transactions/{transaction_id}/attachments/{attachment_id}",
    operationId: "unassignAttachmentFromTransaction",
  },
  { method: "GET", path: "/users/{id}", operationId: "getUser" },
  { method: "PUT", path: "/users/{id}", operationId: "updateUser" },
  { method: "GET", path: "/users/{id}/accounts", operationId: "listUserAccounts" },
  { method: "POST", path: "/users/{id}/accounts", operationId: "createUserAccount" },
  { method: "PUT", path: "/users/{id}/accounts", operationId: "updateUserAccountOrder" },
  { method: "GET", path: "/users/{id}/attachments", operationId: "listUserAttachments" },
  { method: "POST", path: "/users/{id}/attachments", operationId: "createUserAttachment" },
  { method: "GET", path: "/users/{id}/budget", operationId: "getUserBudget" },
  { method: "GET", path: "/users/{id}/budget_summary", operationId: "getUserBudgetSummary" },
  { method: "GET", path: "/users/{id}/categories", operationId: "listUserCategories" },
  { method: "POST", path: "/users/{id}/categories", operationId: "createUserCategory" },
  { method: "GET", path: "/users/{id}/category_rules", operationId: "listUserCategoryRules" },
  { method: "GET", path: "/users/{id}/events", operationId: "listUserEvents" },
  { method: "DELETE", path: "/users/{id}/forecast_cache", operationId: "deleteUserForecastCache" },
  { method: "GET", path: "/users/{id}/institutions", operationId: "listUserInstitutions" },
  { method: "POST", path: "/users/{id}/institutions", operationId: "createUserInstitution" },
  { method: "GET", path: "/users/{id}/labels", operationId: "listUserLabels" },
  { method: "GET", path: "/users/{id}/saved_searches", operationId: "listUserSavedSearches" },
  { method: "GET", path: "/users/{id}/transaction_accounts", operationId: "listUserTransactionAccounts" },
  { method: "GET", path: "/users/{id}/transactions", operationId: "listUserTransactions" },
  { method: "GET", path: "/users/{id}/trend_analysis", operationId: "getUserTrendAnalysis" },
];

export class PocketSmithClient {
  readonly baseUrl: string;
  private readonly f: FetchLike;
  private readonly h: { readonly [key: string]: string };
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;

  constructor(c: ClientConfig = {}) {
    this.baseUrl = c.baseUrl ?? BASE_URL;
    this.f = c.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.t = c.timeoutMs ?? 15_000;
    this.r = c.maxRetries ?? 2;
    this.d = c.baseDelayMs ?? 50;
    const h: { [key: string]: string } = { Accept: "application/json", ...c.headers };
    if (c.developerKey) h["X-Developer-Key"] = c.developerKey;
    else if (c.token) h.Authorization = `Bearer ${c.token}`;
    for (const [key, value] of Object.entries(h)) {
      if (UNSAFE.test(value)) throw new Error(`Unsafe characters in header ${key}`);
    }
    this.h = h;
  }

  private async send<T>(m: HttpMethod, p: string, params?: PathParams, o?: RequestOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, p, params, o?.query);
    for (let attempt = 0; ; attempt++) {
      const headers = new Headers(this.h);
      for (const [key, value] of Object.entries(o?.headers ?? {})) {
        if (UNSAFE.test(value)) throw new Error(`Unsafe characters in header ${key}`);
        headers.set(key, value);
      }
      let body: string | undefined;
      if (o?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(o.body);
      }
      const aborter = new AbortController();
      const timer = setTimeout(() => aborter.abort(), this.t);
      const signal = o?.signal;
      if (signal) {
        if (signal.aborted) aborter.abort();
        else signal.addEventListener("abort", () => aborter.abort(), { once: true });
      }
      try {
        const response = await this.f(url.toString(), { method: m, headers, body, signal: aborter.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (attempt < this.r && RETRYABLE.includes(response.status)) {
          const retryAfter = Number(response.headers.get("retry-after") ?? 0);
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.d * 2 ** attempt);
          continue;
        }
        throw new ApiError(`PocketSmith request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.r) throw error;
        await sleep(this.d * 2 ** attempt);
      } finally {
        clearTimeout(timer);
      }
    }
  }

  deleteAccount(id: number, mergeIntoAccountId?: number): Promise<void> {
    return this.send("DELETE", "/accounts/{id}", { id }, { query: { merge_into_account_id: mergeIntoAccountId } });
  }

  getAccount(id: number): Promise<Account> {
    return this.send("GET", "/accounts/{id}", { id });
  }

  updateAccount(id: number, body: AccountUpdate): Promise<Account> {
    return this.send("PUT", "/accounts/{id}", { id }, { body });
  }

  listAccountTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.send("GET", "/accounts/{id}/transactions", { id }, { query });
  }

  deleteAttachment(id: number): Promise<void> {
    return this.send("DELETE", "/attachments/{id}", { id });
  }

  getAttachment(id: number): Promise<Attachment> {
    return this.send("GET", "/attachments/{id}", { id });
  }

  updateAttachment(id: number, body: AttachmentUpdate): Promise<Attachment> {
    return this.send("PUT", "/attachments/{id}", { id }, { body });
  }

  deleteCategory(id: number): Promise<void> {
    return this.send("DELETE", "/categories/{id}", { id });
  }

  getCategory(id: number): Promise<Category> {
    return this.send("GET", "/categories/{id}", { id });
  }

  updateCategory(id: number, body: CategoryUpdate): Promise<Category> {
    return this.send("PUT", "/categories/{id}", { id }, { body });
  }

  createCategoryRule(id: number, body: CategoryRuleCreate): Promise<CategoryRule> {
    return this.send("POST", "/categories/{id}/category_rules", { id }, { body });
  }

  listCategoryTransactions(ids: string, query?: TransactionQuery): Promise<Transaction[]> {
    return this.send("GET", "/categories/{id}/transactions", { id: ids }, { query });
  }

  listCurrencies(): Promise<Currency[]> {
    return this.send("GET", "/currencies");
  }

  getCurrency(id: string): Promise<Currency> {
    return this.send("GET", "/currencies/{id}", { id });
  }

  deleteEvent(id: string, behaviour: EventBehaviour): Promise<void> {
    return this.send("DELETE", "/events/{id}", { id }, { query: { behaviour } });
  }

  getEvent(id: string): Promise<Event> {
    return this.send("GET", "/events/{id}", { id });
  }

  updateEvent(id: string, body: EventUpdate): Promise<Event> {
    return this.send("PUT", "/events/{id}", { id }, { body });
  }

  deleteInstitution(id: number, mergeIntoInstitutionId?: number): Promise<void> {
    return this.send("DELETE", "/institutions/{id}", { id }, {
      query: { merge_into_institution_id: mergeIntoInstitutionId },
    });
  }

  getInstitution(id: number): Promise<Institution> {
    return this.send("GET", "/institutions/{id}", { id });
  }

  updateInstitution(id: number, body: InstitutionUpdate): Promise<Institution> {
    return this.send("PUT", "/institutions/{id}", { id }, { body });
  }

  listInstitutionAccounts(id: number): Promise<Account[]> {
    return this.send("GET", "/institutions/{id}/accounts", { id });
  }

  getAuthorisedUser(): Promise<User> {
    return this.send("GET", "/me");
  }

  listScenarioEvents(id: number, query: EventRangeQuery): Promise<Event[]> {
    return this.send("GET", "/scenarios/{id}/events", { id }, { query });
  }

  createScenarioEvent(id: number, body: ScenarioEventCreate): Promise<Event> {
    return this.send("POST", "/scenarios/{id}/events", { id }, { body });
  }

  listTimeZones(): Promise<TimeZone[]> {
    return this.send("GET", "/time_zones");
  }

  getTransactionAccount(id: number): Promise<TransactionAccount> {
    return this.send("GET", "/transaction_accounts/{id}", { id });
  }

  updateTransactionAccount(id: number, body: TransactionAccountUpdate): Promise<TransactionAccount> {
    return this.send("PUT", "/transaction_accounts/{id}", { id }, { body });
  }

  listTransactionAccountTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.send("GET", "/transaction_accounts/{id}/transactions", { id }, { query });
  }

  createTransaction(id: number, body: TransactionCreate): Promise<Transaction> {
    return this.send("POST", "/transaction_accounts/{id}/transactions", { id }, { body });
  }

  deleteTransaction(id: number): Promise<void> {
    return this.send("DELETE", "/transactions/{id}", { id });
  }

  getTransaction(id: number): Promise<Transaction> {
    return this.send("GET", "/transactions/{id}", { id });
  }

  updateTransaction(id: number, body: TransactionUpdate): Promise<Transaction> {
    return this.send("PUT", "/transactions/{id}", { id }, { body });
  }

  listTransactionAttachments(id: number): Promise<Attachment[]> {
    return this.send("GET", "/transactions/{id}/attachments", { id });
  }

  assignAttachmentToTransaction(id: number, body: AttachmentAssign): Promise<Attachment> {
    return this.send("POST", "/transactions/{id}/attachments", { id }, { body });
  }

  unassignAttachmentFromTransaction(transactionId: number, attachmentId: number): Promise<void> {
    return this.send("DELETE", "/transactions/{transaction_id}/attachments/{attachment_id}", {
      transaction_id: transactionId,
      attachment_id: attachmentId,
    });
  }

  getUser(id: number): Promise<User> {
    return this.send("GET", "/users/{id}", { id });
  }

  updateUser(id: number, body: UserUpdate): Promise<User> {
    return this.send("PUT", "/users/{id}", { id }, { body });
  }

  listUserAccounts(id: number): Promise<Account[]> {
    return this.send("GET", "/users/{id}/accounts", { id });
  }

  createUserAccount(id: number, body: AccountCreate): Promise<Account> {
    return this.send("POST", "/users/{id}/accounts", { id }, { body });
  }

  updateUserAccountOrder(id: number, body: AccountOrderUpdate): Promise<Account[]> {
    return this.send("PUT", "/users/{id}/accounts", { id }, { body });
  }

  listUserAttachments(id: number, unassigned?: number): Promise<Attachment[]> {
    return this.send("GET", "/users/{id}/attachments", { id }, { query: { unassigned } });
  }

  createUserAttachment(id: number, body: AttachmentCreate): Promise<Attachment> {
    return this.send("POST", "/users/{id}/attachments", { id }, { body });
  }

  getUserBudget(id: number, query?: BudgetQuery): Promise<BudgetAnalysisPackage[]> {
    return this.send("GET", "/users/{id}/budget", { id }, { query });
  }

  getUserBudgetSummary(id: number, query: BudgetSummaryQuery): Promise<BudgetAnalysisPackage[]> {
    return this.send("GET", "/users/{id}/budget_summary", { id }, { query });
  }

  listUserCategories(id: number): Promise<Category[]> {
    return this.send("GET", "/users/{id}/categories", { id });
  }

  createUserCategory(id: number, body: CategoryCreate): Promise<Category> {
    return this.send("POST", "/users/{id}/categories", { id }, { body });
  }

  listUserCategoryRules(id: number): Promise<CategoryRule[]> {
    return this.send("GET", "/users/{id}/category_rules", { id });
  }

  listUserEvents(id: number, query: EventRangeQuery): Promise<Event[]> {
    return this.send("GET", "/users/{id}/events", { id }, { query });
  }

  deleteUserForecastCache(id: number): Promise<void> {
    return this.send("DELETE", "/users/{id}/forecast_cache", { id });
  }

  listUserInstitutions(id: number): Promise<Institution[]> {
    return this.send("GET", "/users/{id}/institutions", { id });
  }

  createUserInstitution(id: number, body: InstitutionCreate): Promise<Institution> {
    return this.send("POST", "/users/{id}/institutions", { id }, { body });
  }

  listUserLabels(id: number): Promise<string[]> {
    return this.send("GET", "/users/{id}/labels", { id });
  }

  listUserSavedSearches(id: number): Promise<SavedSearch[]> {
    return this.send("GET", "/users/{id}/saved_searches", { id });
  }

  listUserTransactionAccounts(id: number): Promise<TransactionAccount[]> {
    return this.send("GET", "/users/{id}/transaction_accounts", { id });
  }

  listUserTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.send("GET", "/users/{id}/transactions", { id }, { query });
  }

  getUserTrendAnalysis(id: number, query: TrendAnalysisQuery): Promise<BudgetAnalysisPackage[]> {
    return this.send("GET", "/users/{id}/trend_analysis", { id }, { query });
  }
}

export type EventBehaviour = "one" | "forward" | "all";

export type RepeatType = "once" | "daily" | "weekly" | "fortnightly" | "monthly" | "yearly" | "each weekday";

export type AccountType =
  | "bank"
  | "credits"
  | "cash"
  | "loans"
  | "mortgage"
  | "stocks"
  | "vehicle"
  | "property"
  | "insurance"
  | "other_asset"
  | "other_liability";

export type RefundBehaviour = "debits_are_deductions" | "credits_are_refunds" | null;

export interface AccountUpdate {
  readonly currency_code?: string;
  readonly is_net_worth?: boolean;
  readonly title?: string;
  readonly type?: AccountType;
}

export interface AccountCreate {
  readonly currency_code: string;
  readonly institution_id: number;
  readonly title: string;
  readonly type: AccountType;
}

export interface AccountOrderUpdate {
  readonly accounts: Account[];
}

export interface AttachmentUpdate {
  readonly title?: string;
}

export interface AttachmentCreate {
  readonly file_data?: string;
  readonly file_name?: string;
  readonly title?: string;
}

export interface AttachmentAssign {
  readonly attachment_id?: number;
}

export interface CategoryUpdate {
  readonly colour?: string;
  readonly is_bill?: boolean;
  readonly is_transfer?: boolean;
  readonly parent_id?: number;
  readonly refund_behaviour?: RefundBehaviour;
  readonly roll_up?: boolean;
  readonly title?: string;
}

export interface CategoryCreate {
  readonly title: string;
  readonly colour?: string;
  readonly is_bill?: boolean;
  readonly is_transfer?: boolean;
  readonly parent_id?: number;
  readonly refund_behaviour?: RefundBehaviour;
  readonly roll_up?: boolean;
}

export interface CategoryRuleCreate {
  readonly category_id?: number;
  readonly payee_matches: string;
  readonly apply_to_all?: boolean;
  readonly apply_to_uncategorised?: boolean;
}

export interface EventUpdate {
  readonly behaviour: EventBehaviour;
  readonly amount?: number;
  readonly note?: string;
  readonly repeat_interval?: number;
  readonly repeat_type?: RepeatType;
}

export interface ScenarioEventCreate {
  readonly amount: number;
  readonly category_id: number;
  readonly date: string;
  readonly repeat_type: RepeatType;
  readonly note?: string;
  readonly repeat_interval?: number;
}

export interface InstitutionUpdate {
  readonly currency_code?: string;
  readonly title?: string;
}

export interface InstitutionCreate {
  readonly currency_code: string;
  readonly title: string;
}

export interface TransactionAccountUpdate {
  readonly institution_id?: number;
  readonly starting_balance?: number;
  readonly starting_balance_date?: string;
}

export interface TransactionCreate {
  readonly amount: number;
  readonly date: string;
  readonly payee: string;
  readonly category_id?: number;
  readonly cheque_number?: string;
  readonly is_transfer?: boolean;
  readonly labels?: string;
  readonly memo?: string;
  readonly needs_review?: boolean;
  readonly note?: string;
}

export interface TransactionUpdate {
  readonly amount?: number;
  readonly category_id?: number;
  readonly cheque_number?: string;
  readonly date?: string;
  readonly is_transfer?: boolean;
  readonly labels?: string;
  readonly memo?: string;
  readonly needs_review?: boolean;
  readonly note?: string;
  readonly payee?: string;
}

export interface UserUpdate {
  readonly always_show_base_currency?: boolean;
  readonly base_currency_code?: string;
  readonly beta_user?: boolean;
  readonly email?: string;
  readonly name?: string;
  readonly time_zone?: string;
  readonly week_start_day?: number;
}

export function createClient(config: ClientConfig = {}): PocketSmithClient {
  return new PocketSmithClient(config);
}
