/**
 * Zero-dependency TypeScript SDK for the PocketSmith API v2.
 *
 * Every operation goes through one generic {@link PocketSmithClient.request}
 * function; the typed methods below are thin wrappers over it. All untrusted
 * input (base URL, path parameters, query keys, headers, JSON bodies) is
 * validated by the helpers in `core.ts` before a request is sent.
 */
import {
  ApiError,
  BASE_URL,
  RETRYABLE,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeJson,
  buildUrl,
  parseBody,
  parseRetryAfter,
  sanitizeJson,
  sleep,
} from "./core.js";
import type {
  Account,
  Attachment,
  BudgetAnalysisPackage,
  Category,
  CategoryRule,
  Currency,
  Event,
  Institution,
  SavedSearch,
  TimeZone,
  Transaction,
  TransactionAccount,
  User,
} from "./resources.js";
import type {
  AccountCreate,
  AccountOrderUpdate,
  AccountUpdate,
  AttachmentAssign,
  AttachmentCreate,
  AttachmentUpdate,
  BudgetQuery,
  BudgetSummaryQuery,
  CategoryCreate,
  CategoryRuleCreate,
  CategoryUpdate,
  ClientConfig,
  EventBehaviour,
  EventRangeQuery,
  EventUpdate,
  FetchLike,
  HttpMethod,
  InstitutionCreate,
  InstitutionUpdate,
  PathParams,
  QueryParams,
  RequestOptions,
  ScenarioEventCreate,
  TransactionAccountUpdate,
  TransactionCreate,
  TransactionQuery,
  TransactionUpdate,
  TrendAnalysisQuery,
  UserUpdate,
} from "./types.js";

export {
  ApiError,
  BASE_URL,
  RETRYABLE,
  SDK_ENDPOINTS,
  buildUrl,
  parseBody,
  parseRetryAfter,
} from "./core.js";

export class PocketSmithClient {
  readonly baseUrl: string;
  private readonly f: FetchLike;
  private readonly h: { readonly [key: string]: string };
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;

  constructor(c: ClientConfig = {}) {
    this.baseUrl = assertSafeBaseUrl(c.baseUrl ?? BASE_URL).toString().replace(/\/+$/, "");
    this.f = c.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.t = c.timeoutMs ?? 15_000;
    this.r = c.maxRetries ?? 2;
    this.d = c.baseDelayMs ?? 50;
    const h: { [key: string]: string } = { Accept: "application/json", ...c.headers };
    if (c.developerKey) h["X-Developer-Key"] = c.developerKey;
    else if (c.token) h.Authorization = `Bearer ${c.token}`;
    for (const [key, value] of Object.entries(h)) assertSafeHeader(key, value);
    this.h = h;
  }

  /** The single generic request function every SDK method goes through. */
  async request<T = unknown>(
    method: HttpMethod,
    path: string,
    params?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, params, options?.query);
    let body: string | undefined;
    if (options?.body !== undefined) {
      assertSafeJson(options.body);
      body = JSON.stringify(sanitizeJson(options.body));
    }
    for (let attempt = 0; ; attempt++) {
      const headers = new Headers(this.h);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        assertSafeHeader(key, value);
        headers.set(key, value);
      }
      if (body !== undefined) headers.set("Content-Type", "application/json");
      const aborter = new AbortController();
      const timer = setTimeout(() => aborter.abort(), this.t);
      const signal = options?.signal;
      const forward = (): void => aborter.abort();
      if (signal) {
        if (signal.aborted) aborter.abort();
        else signal.addEventListener("abort", forward, { once: true });
      }
      try {
        const response = await this.f(url.toString(), { method, headers, body, signal: aborter.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (attempt < this.r && RETRYABLE.includes(response.status)) {
          const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
          await sleep(retryAfter > 0 ? retryAfter : this.d * 2 ** attempt);
          continue;
        }
        throw new ApiError(
          `PocketSmith request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.r || aborter.signal.aborted) throw error;
        await sleep(this.d * 2 ** attempt);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }

  deleteAccount(id: number, mergeIntoAccountId?: number): Promise<void> {
    return this.request("DELETE", "/accounts/{id}", { id }, { query: { merge_into_account_id: mergeIntoAccountId } });
  }

  getAccount(id: number): Promise<Account> {
    return this.request("GET", "/accounts/{id}", { id });
  }

  updateAccount(id: number, body: AccountUpdate): Promise<Account> {
    return this.request("PUT", "/accounts/{id}", { id }, { body });
  }

  listAccountTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.request("GET", "/accounts/{id}/transactions", { id }, { query });
  }

  deleteAttachment(id: number): Promise<void> {
    return this.request("DELETE", "/attachments/{id}", { id });
  }

  getAttachment(id: number): Promise<Attachment> {
    return this.request("GET", "/attachments/{id}", { id });
  }

  updateAttachment(id: number, body: AttachmentUpdate): Promise<Attachment> {
    return this.request("PUT", "/attachments/{id}", { id }, { body });
  }

  deleteCategory(id: number): Promise<void> {
    return this.request("DELETE", "/categories/{id}", { id });
  }

  getCategory(id: number): Promise<Category> {
    return this.request("GET", "/categories/{id}", { id });
  }

  updateCategory(id: number, body: CategoryUpdate): Promise<Category> {
    return this.request("PUT", "/categories/{id}", { id }, { body });
  }

  createCategoryRule(id: number, body: CategoryRuleCreate): Promise<CategoryRule> {
    return this.request("POST", "/categories/{id}/category_rules", { id }, { body });
  }

  listCategoryTransactions(ids: string, query?: TransactionQuery): Promise<Transaction[]> {
    return this.request("GET", "/categories/{id}/transactions", { id: ids }, { query });
  }

  listCurrencies(): Promise<Currency[]> {
    return this.request("GET", "/currencies");
  }

  getCurrency(id: string): Promise<Currency> {
    return this.request("GET", "/currencies/{id}", { id });
  }

  deleteEvent(id: string, behaviour: EventBehaviour): Promise<void> {
    return this.request("DELETE", "/events/{id}", { id }, { query: { behaviour } });
  }

  getEvent(id: string): Promise<Event> {
    return this.request("GET", "/events/{id}", { id });
  }

  updateEvent(id: string, body: EventUpdate): Promise<Event> {
    return this.request("PUT", "/events/{id}", { id }, { body });
  }

  deleteInstitution(id: number, mergeIntoInstitutionId?: number): Promise<void> {
    return this.request("DELETE", "/institutions/{id}", { id }, {
      query: { merge_into_institution_id: mergeIntoInstitutionId },
    });
  }

  getInstitution(id: number): Promise<Institution> {
    return this.request("GET", "/institutions/{id}", { id });
  }

  updateInstitution(id: number, body: InstitutionUpdate): Promise<Institution> {
    return this.request("PUT", "/institutions/{id}", { id }, { body });
  }

  listInstitutionAccounts(id: number): Promise<Account[]> {
    return this.request("GET", "/institutions/{id}/accounts", { id });
  }

  getAuthorisedUser(): Promise<User> {
    return this.request("GET", "/me");
  }

  listScenarioEvents(id: number, query: EventRangeQuery): Promise<Event[]> {
    return this.request("GET", "/scenarios/{id}/events", { id }, { query });
  }

  createScenarioEvent(id: number, body: ScenarioEventCreate): Promise<Event> {
    return this.request("POST", "/scenarios/{id}/events", { id }, { body });
  }

  listTimeZones(): Promise<TimeZone[]> {
    return this.request("GET", "/time_zones");
  }

  getTransactionAccount(id: number): Promise<TransactionAccount> {
    return this.request("GET", "/transaction_accounts/{id}", { id });
  }

  updateTransactionAccount(id: number, body: TransactionAccountUpdate): Promise<TransactionAccount> {
    return this.request("PUT", "/transaction_accounts/{id}", { id }, { body });
  }

  listTransactionAccountTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.request("GET", "/transaction_accounts/{id}/transactions", { id }, { query });
  }

  createTransaction(id: number, body: TransactionCreate): Promise<Transaction> {
    return this.request("POST", "/transaction_accounts/{id}/transactions", { id }, { body });
  }

  deleteTransaction(id: number): Promise<void> {
    return this.request("DELETE", "/transactions/{id}", { id });
  }

  getTransaction(id: number): Promise<Transaction> {
    return this.request("GET", "/transactions/{id}", { id });
  }

  updateTransaction(id: number, body: TransactionUpdate): Promise<Transaction> {
    return this.request("PUT", "/transactions/{id}", { id }, { body });
  }

  listTransactionAttachments(id: number): Promise<Attachment[]> {
    return this.request("GET", "/transactions/{id}/attachments", { id });
  }

  assignAttachmentToTransaction(id: number, body: AttachmentAssign): Promise<Attachment> {
    return this.request("POST", "/transactions/{id}/attachments", { id }, { body });
  }

  unassignAttachmentFromTransaction(transactionId: number, attachmentId: number): Promise<void> {
    return this.request("DELETE", "/transactions/{transaction_id}/attachments/{attachment_id}", {
      transaction_id: transactionId,
      attachment_id: attachmentId,
    });
  }

  getUser(id: number): Promise<User> {
    return this.request("GET", "/users/{id}", { id });
  }

  updateUser(id: number, body: UserUpdate): Promise<User> {
    return this.request("PUT", "/users/{id}", { id }, { body });
  }

  listUserAccounts(id: number): Promise<Account[]> {
    return this.request("GET", "/users/{id}/accounts", { id });
  }

  createUserAccount(id: number, body: AccountCreate): Promise<Account> {
    return this.request("POST", "/users/{id}/accounts", { id }, { body });
  }

  updateUserAccountOrder(id: number, body: AccountOrderUpdate): Promise<Account[]> {
    return this.request("PUT", "/users/{id}/accounts", { id }, { body });
  }

  listUserAttachments(id: number, unassigned?: number): Promise<Attachment[]> {
    return this.request("GET", "/users/{id}/attachments", { id }, { query: { unassigned } });
  }

  createUserAttachment(id: number, body: AttachmentCreate): Promise<Attachment> {
    return this.request("POST", "/users/{id}/attachments", { id }, { body });
  }

  getUserBudget(id: number, query?: BudgetQuery): Promise<BudgetAnalysisPackage[]> {
    return this.request("GET", "/users/{id}/budget", { id }, { query });
  }

  getUserBudgetSummary(id: number, query: BudgetSummaryQuery): Promise<BudgetAnalysisPackage[]> {
    return this.request("GET", "/users/{id}/budget_summary", { id }, { query });
  }

  listUserCategories(id: number): Promise<Category[]> {
    return this.request("GET", "/users/{id}/categories", { id });
  }

  createUserCategory(id: number, body: CategoryCreate): Promise<Category> {
    return this.request("POST", "/users/{id}/categories", { id }, { body });
  }

  listUserCategoryRules(id: number): Promise<CategoryRule[]> {
    return this.request("GET", "/users/{id}/category_rules", { id });
  }

  listUserEvents(id: number, query: EventRangeQuery): Promise<Event[]> {
    return this.request("GET", "/users/{id}/events", { id }, { query });
  }

  deleteUserForecastCache(id: number): Promise<void> {
    return this.request("DELETE", "/users/{id}/forecast_cache", { id });
  }

  listUserInstitutions(id: number): Promise<Institution[]> {
    return this.request("GET", "/users/{id}/institutions", { id });
  }

  createUserInstitution(id: number, body: InstitutionCreate): Promise<Institution> {
    return this.request("POST", "/users/{id}/institutions", { id }, { body });
  }

  listUserLabels(id: number): Promise<string[]> {
    return this.request("GET", "/users/{id}/labels", { id });
  }

  listUserSavedSearches(id: number): Promise<SavedSearch[]> {
    return this.request("GET", "/users/{id}/saved_searches", { id });
  }

  listUserTransactionAccounts(id: number): Promise<TransactionAccount[]> {
    return this.request("GET", "/users/{id}/transaction_accounts", { id });
  }

  listUserTransactions(id: number, query?: TransactionQuery): Promise<Transaction[]> {
    return this.request("GET", "/users/{id}/transactions", { id }, { query });
  }

  getUserTrendAnalysis(id: number, query: TrendAnalysisQuery): Promise<BudgetAnalysisPackage[]> {
    return this.request("GET", "/users/{id}/trend_analysis", { id }, { query });
  }
}

export function createClient(config: ClientConfig = {}): PocketSmithClient {
  return new PocketSmithClient(config);
}

export type { QueryParams };

export type {
  AccountCreate,
  AccountOrderUpdate,
  AccountType,
  AccountUpdate,
  AttachmentAssign,
  AttachmentCreate,
  AttachmentUpdate,
  BudgetQuery,
  BudgetSummaryQuery,
  CategoryCreate,
  CategoryRuleCreate,
  CategoryUpdate,
  ClientConfig,
  EndpointSpec,
  EventBehaviour,
  EventRangeQuery,
  EventUpdate,
  FetchLike,
  HttpMethod,
  InstitutionCreate,
  InstitutionUpdate,
  Json,
  PathParams,
  QueryValue,
  RefundBehaviour,
  RepeatType,
  RequestOptions,
  ScenarioEventCreate,
  TransactionAccountUpdate,
  TransactionCreate,
  TransactionQuery,
  TransactionUpdate,
  TrendAnalysisQuery,
  UserUpdate,
} from "./types.js";

export type {
  Account,
  Attachment,
  BudgetAnalysis,
  BudgetAnalysisPackage,
  Category,
  CategoryRule,
  Currency,
  CurrencySeparators,
  ErrorResponse,
  Event,
  Institution,
  Period,
  SavedSearch,
  Scenario,
  TimeZone,
  Transaction,
  TransactionAccount,
  User,
} from "./resources.js";
