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

export interface TransactionQuery {
  readonly start_date?: string;
  readonly end_date?: string;
  readonly updated_since?: string;
  readonly uncategorised?: number;
  readonly type?: "debit" | "credit";
  readonly needs_review?: number;
  readonly search?: string;
  readonly page?: number;
}

export interface EventRangeQuery {
  readonly start_date: string;
  readonly end_date: string;
}

export interface BudgetQuery {
  readonly roll_up?: boolean;
}

export interface BudgetSummaryQuery {
  readonly period: "weeks" | "months" | "years" | "event";
  readonly interval: number;
  readonly start_date: string;
  readonly end_date: string;
}

export interface TrendAnalysisQuery extends BudgetSummaryQuery {
  readonly categories: string;
  readonly scenarios: string;
}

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

const DEFAULT_BASE_URL = "https://api.pocketsmith.com/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string | number): string {
  const text = String(value);
  if (text.length === 0 || text.includes("..") || text.includes("/") || text.includes("\\") || UNSAFE_CHARS.test(text)) {
    throw new Error(`Unsafe path parameter: ${text}`);
  }
  return encodeURIComponent(text).replace(/%2C/gi, ",");
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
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

function transactionQuery(query?: TransactionQuery): QueryParams {
  return {
    start_date: query?.start_date,
    end_date: query?.end_date,
    updated_since: query?.updated_since,
    uncategorised: query?.uncategorised,
    type: query?.type,
    needs_review: query?.needs_review,
    search: query?.search,
    page: query?.page,
  };
}

export class PocketSmithClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.developerKey) {
      headers["X-Developer-Key"] = assertSafeHeader("X-Developer-Key", config.developerKey);
    } else if (config.token) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `PocketSmith request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    return this.send(method, pathTemplate, pathParams, options) as Promise<T>;
  }

  deleteAccount(id: number, mergeIntoAccountId?: number): Promise<void> {
    return this.request<void>("DELETE", "/accounts/{id}", { id }, {
      query: { merge_into_account_id: mergeIntoAccountId },
    });
  }

  getAccount(id: number): Promise<Account> {
    return this.request<Account>("GET", "/accounts/{id}", { id });
  }

  updateAccount(id: number, body: AccountUpdate): Promise<Account> {
    return this.request<Account>("PUT", "/accounts/{id}", { id }, { body });
  }

  listAccountTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.request<Transaction[]>("GET", "/accounts/{id}/transactions", { id }, {
      query: transactionQuery(query),
    });
  }

  deleteAttachment(id: number): Promise<void> {
    return this.request<void>("DELETE", "/attachments/{id}", { id });
  }

  getAttachment(id: number): Promise<Attachment> {
    return this.request<Attachment>("GET", "/attachments/{id}", { id });
  }

  updateAttachment(id: number, body: AttachmentUpdate): Promise<Attachment> {
    return this.request<Attachment>("PUT", "/attachments/{id}", { id }, { body });
  }

  deleteCategory(id: number): Promise<void> {
    return this.request<void>("DELETE", "/categories/{id}", { id });
  }

  getCategory(id: number): Promise<Category> {
    return this.request<Category>("GET", "/categories/{id}", { id });
  }

  updateCategory(id: number, body: CategoryUpdate): Promise<Category> {
    return this.request<Category>("PUT", "/categories/{id}", { id }, { body });
  }

  createCategoryRule(id: number, body: CategoryRuleCreate): Promise<CategoryRule> {
    return this.request<CategoryRule>("POST", "/categories/{id}/category_rules", { id }, { body });
  }

  listCategoryTransactions(ids: string, query?: TransactionQuery): Promise<Transaction[]> {
    return this.request<Transaction[]>("GET", "/categories/{id}/transactions", { id: ids }, {
      query: transactionQuery(query),
    });
  }

  listCurrencies(): Promise<Currency[]> {
    return this.request<Currency[]>("GET", "/currencies");
  }

  getCurrency(id: string): Promise<Currency> {
    return this.request<Currency>("GET", "/currencies/{id}", { id });
  }

  deleteEvent(id: string, behaviour: EventBehaviour): Promise<void> {
    return this.request<void>("DELETE", "/events/{id}", { id }, { query: { behaviour } });
  }

  getEvent(id: string): Promise<Event> {
    return this.request<Event>("GET", "/events/{id}", { id });
  }

  updateEvent(id: string, body: EventUpdate): Promise<Event> {
    return this.request<Event>("PUT", "/events/{id}", { id }, { body });
  }

  deleteInstitution(id: number, mergeIntoInstitutionId?: number): Promise<void> {
    return this.request<void>("DELETE", "/institutions/{id}", { id }, {
      query: { merge_into_institution_id: mergeIntoInstitutionId },
    });
  }

  getInstitution(id: number): Promise<Institution> {
    return this.request<Institution>("GET", "/institutions/{id}", { id });
  }

  updateInstitution(id: number, body: InstitutionUpdate): Promise<Institution> {
    return this.request<Institution>("PUT", "/institutions/{id}", { id }, { body });
  }

  listInstitutionAccounts(id: number): Promise<Account[]> {
    return this.request<Account[]>("GET", "/institutions/{id}/accounts", { id });
  }

  getAuthorisedUser(): Promise<User> {
    return this.request<User>("GET", "/me");
  }

  listScenarioEvents(id: number, query: EventRangeQuery): Promise<Event[]> {
    return this.request<Event[]>("GET", "/scenarios/{id}/events", { id }, {
      query: { start_date: query.start_date, end_date: query.end_date },
    });
  }

  createScenarioEvent(id: number, body: ScenarioEventCreate): Promise<Event> {
    return this.request<Event>("POST", "/scenarios/{id}/events", { id }, { body });
  }

  listTimeZones(): Promise<TimeZone[]> {
    return this.request<TimeZone[]>("GET", "/time_zones");
  }

  getTransactionAccount(id: number): Promise<TransactionAccount> {
    return this.request<TransactionAccount>("GET", "/transaction_accounts/{id}", { id });
  }

  updateTransactionAccount(id: number, body: TransactionAccountUpdate): Promise<TransactionAccount> {
    return this.request<TransactionAccount>("PUT", "/transaction_accounts/{id}", { id }, { body });
  }

  listTransactionAccountTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.request<Transaction[]>("GET", "/transaction_accounts/{id}/transactions", { id }, {
      query: transactionQuery(query),
    });
  }

  createTransaction(id: number, body: TransactionCreate): Promise<Transaction> {
    return this.request<Transaction>("POST", "/transaction_accounts/{id}/transactions", { id }, { body });
  }

  deleteTransaction(id: number): Promise<void> {
    return this.request<void>("DELETE", "/transactions/{id}", { id });
  }

  getTransaction(id: number): Promise<Transaction> {
    return this.request<Transaction>("GET", "/transactions/{id}", { id });
  }

  updateTransaction(id: number, body: TransactionUpdate): Promise<Transaction> {
    return this.request<Transaction>("PUT", "/transactions/{id}", { id }, { body });
  }

  listTransactionAttachments(id: number): Promise<Attachment[]> {
    return this.request<Attachment[]>("GET", "/transactions/{id}/attachments", { id });
  }

  assignAttachmentToTransaction(id: number, body: AttachmentAssign): Promise<Attachment> {
    return this.request<Attachment>("POST", "/transactions/{id}/attachments", { id }, { body });
  }

  unassignAttachmentFromTransaction(transactionId: number, attachmentId: number): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/transactions/{transaction_id}/attachments/{attachment_id}",
      { transaction_id: transactionId, attachment_id: attachmentId }
    );
  }

  getUser(id: number): Promise<User> {
    return this.request<User>("GET", "/users/{id}", { id });
  }

  updateUser(id: number, body: UserUpdate): Promise<User> {
    return this.request<User>("PUT", "/users/{id}", { id }, { body });
  }

  listUserAccounts(id: number): Promise<Account[]> {
    return this.request<Account[]>("GET", "/users/{id}/accounts", { id });
  }

  createUserAccount(id: number, body: AccountCreate): Promise<Account> {
    return this.request<Account>("POST", "/users/{id}/accounts", { id }, { body });
  }

  updateUserAccountOrder(id: number, body: AccountOrderUpdate): Promise<Account[]> {
    return this.request<Account[]>("PUT", "/users/{id}/accounts", { id }, { body });
  }

  listUserAttachments(id: number, unassigned?: number): Promise<Attachment[]> {
    return this.request<Attachment[]>("GET", "/users/{id}/attachments", { id }, {
      query: { unassigned },
    });
  }

  createUserAttachment(id: number, body: AttachmentCreate): Promise<Attachment> {
    return this.request<Attachment>("POST", "/users/{id}/attachments", { id }, { body });
  }

  getUserBudget(id: number, query?: BudgetQuery): Promise<BudgetAnalysisPackage[]> {
    return this.request<BudgetAnalysisPackage[]>("GET", "/users/{id}/budget", { id }, {
      query: { roll_up: query?.roll_up },
    });
  }

  getUserBudgetSummary(id: number, query: BudgetSummaryQuery): Promise<BudgetAnalysisPackage[]> {
    return this.request<BudgetAnalysisPackage[]>("GET", "/users/{id}/budget_summary", { id }, {
      query: {
        period: query.period,
        interval: query.interval,
        start_date: query.start_date,
        end_date: query.end_date,
      },
    });
  }

  listUserCategories(id: number): Promise<Category[]> {
    return this.request<Category[]>("GET", "/users/{id}/categories", { id });
  }

  createUserCategory(id: number, body: CategoryCreate): Promise<Category> {
    return this.request<Category>("POST", "/users/{id}/categories", { id }, { body });
  }

  listUserCategoryRules(id: number): Promise<CategoryRule[]> {
    return this.request<CategoryRule[]>("GET", "/users/{id}/category_rules", { id });
  }

  listUserEvents(id: number, query: EventRangeQuery): Promise<Event[]> {
    return this.request<Event[]>("GET", "/users/{id}/events", { id }, {
      query: { start_date: query.start_date, end_date: query.end_date },
    });
  }

  deleteUserForecastCache(id: number): Promise<void> {
    return this.request<void>("DELETE", "/users/{id}/forecast_cache", { id });
  }

  listUserInstitutions(id: number): Promise<Institution[]> {
    return this.request<Institution[]>("GET", "/users/{id}/institutions", { id });
  }

  createUserInstitution(id: number, body: InstitutionCreate): Promise<Institution> {
    return this.request<Institution>("POST", "/users/{id}/institutions", { id }, { body });
  }

  listUserLabels(id: number): Promise<string[]> {
    return this.request<string[]>("GET", "/users/{id}/labels", { id });
  }

  listUserSavedSearches(id: number): Promise<SavedSearch[]> {
    return this.request<SavedSearch[]>("GET", "/users/{id}/saved_searches", { id });
  }

  listUserTransactionAccounts(id: number): Promise<TransactionAccount[]> {
    return this.request<TransactionAccount[]>("GET", "/users/{id}/transaction_accounts", { id });
  }

  listUserTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.request<Transaction[]>("GET", "/users/{id}/transactions", { id }, {
      query: transactionQuery(query),
    });
  }

  getUserTrendAnalysis(id: number, query: TrendAnalysisQuery): Promise<BudgetAnalysisPackage[]> {
    return this.request<BudgetAnalysisPackage[]>("GET", "/users/{id}/trend_analysis", { id }, {
      query: {
        period: query.period,
        interval: query.interval,
        start_date: query.start_date,
        end_date: query.end_date,
        categories: query.categories,
        scenarios: query.scenarios,
      },
    });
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
