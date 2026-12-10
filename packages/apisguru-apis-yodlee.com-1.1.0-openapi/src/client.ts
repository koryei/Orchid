/**
 * Zero-dependency TypeScript SDK for the Yodlee Core APIs (1.1.0).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController` and `FormData`. There are no runtime npm
 * dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity with
 * `specs/valid/apisguru-apis-yodlee.com-1.1.0-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A scalar accepted as a query-string value. */
export type QueryValue = string | number | boolean | undefined;

/** Query-string parameters keyed by their OpenAPI parameter name. */
export type Query = Record<string, QueryValue>;

/** JSON-shaped response payload returned by the Yodlee APIs. */
export type Json = Record<string, unknown> | unknown[] | string | number | boolean | null;

/** A path or identifier value: Yodlee identifiers are int64 but accepted as strings too. */
export type Id = string | number;

/** Configuration for {@link YodleeClient}. */
export interface YodleeClientOptions {
  /** API root, defaults to `https://api.yodlee.com/ysl`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link YodleeClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Raw `Authorization` header value (e.g. `cobSession=..,userSession=..`). Overrides `token`. */
  authorization?: string;
  /** Value of the mandatory `Api-Version` header, defaults to `1.1`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Query;
  body?: unknown;
  headers?: Record<string, string>;
  /** Send the body as `application/x-www-form-urlencoded` instead of JSON. */
  form?: boolean;
}

/** Error thrown for any non-2xx response or transport failure. */
export class YodleeApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "YodleeApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.yodlee.com/ysl";

function assertHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Query
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(cause: unknown): boolean {
  if (cause instanceof YodleeApiError) {
    return RETRYABLE_STATUS.has(cause.status);
  }
  return cause instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Yodlee Core APIs. */
export class YodleeClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly authorization?: string;
  private readonly apiVersion: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: YodleeClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.authorization = options.authorization;
    this.apiVersion = options.apiVersion ?? "1.1";
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T = Json>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (cause) {
        if (attempt >= this.maxRetries || !isRetryable(cause)) {
          throw cause;
        }
        const hinted =
          cause instanceof YodleeApiError && cause.retryAfterMs !== undefined
            ? cause.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Api-Version", assertHeaderValue(this.apiVersion));
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertHeaderValue(value));
      }
    }
    const rawAuthorization = this.authorization;
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (rawAuthorization) {
      headers.set("Authorization", assertHeaderValue(rawAuthorization));
    } else if (bearer) {
      headers.set("Authorization", assertHeaderValue(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.form) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(opts.body as Record<string, QueryValue>)) {
          if (value !== undefined) {
            params.set(key, String(value));
          }
        }
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        payload = params.toString();
      } else if (typeof opts.body === "string" || opts.body instanceof URLSearchParams || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new YodleeApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Accounts -----------------------------------------------------------

  /** GET /accounts - Get Accounts. */
  getAllAccounts(query: Query = {}): Promise<Json> {
    return this.request("GET", "/accounts", { query });
  }

  /** POST /accounts - Add Manual Account. */
  createManualAccount(body: unknown): Promise<Json> {
    return this.request("POST", "/accounts", { body });
  }

  /** POST /accounts/evaluateAddress - Evaluate Address. */
  evaluateAddress(body: unknown): Promise<Json> {
    return this.request("POST", "/accounts/evaluateAddress", { body });
  }

  /** GET /accounts/historicalBalances - Get Historical Balances. */
  getHistoricalBalances(query: Query = {}): Promise<Json> {
    return this.request("GET", "/accounts/historicalBalances", { query });
  }

  /** DELETE /accounts/{accountId} - Delete Account. */
  async deleteAccount(accountId: Id): Promise<void> {
    await this.request<void>("DELETE", "/accounts/{accountId}", { pathParams: { accountId } });
  }

  /** GET /accounts/{accountId} - Get Account Details. */
  getAccount(accountId: Id, query: Query = {}): Promise<Json> {
    return this.request("GET", "/accounts/{accountId}", { pathParams: { accountId }, query });
  }

  /** PUT /accounts/{accountId} - Update Account. */
  async updateAccount(accountId: Id, body: unknown): Promise<void> {
    await this.request<void>("PUT", "/accounts/{accountId}", { pathParams: { accountId }, body });
  }

  // ---- Auth ---------------------------------------------------------------

  /** GET /auth/apiKey - Get API Keys. */
  getApiKeys(): Promise<Json> {
    return this.request("GET", "/auth/apiKey");
  }

  /** POST /auth/apiKey - Generate API Key. */
  generateApiKey(body: unknown): Promise<Json> {
    return this.request("POST", "/auth/apiKey", { body });
  }

  /** DELETE /auth/apiKey/{key} - Delete API Key. */
  async deleteApiKey(key: string): Promise<void> {
    await this.request<void>("DELETE", "/auth/apiKey/{key}", { pathParams: { key } });
  }

  /** DELETE /auth/token - Delete Token. */
  async deleteToken(): Promise<void> {
    await this.request<void>("DELETE", "/auth/token");
  }

  /** POST /auth/token - Generate Access Token (form encoded). */
  generateAccessToken(form: Record<string, QueryValue> = {}): Promise<Json> {
    return this.request("POST", "/auth/token", { body: form, form: true });
  }

  // ---- Cobrand ------------------------------------------------------------

  /** GET /cobrand/config/notifications/events - Get Subscribed Events. */
  getSubscribedEvents(query: Query = {}): Promise<Json> {
    return this.request("GET", "/cobrand/config/notifications/events", { query });
  }

  /** DELETE /cobrand/config/notifications/events/{eventName} - Delete Subscription. */
  async deleteSubscribedEvent(eventName: string): Promise<void> {
    await this.request<void>("DELETE", "/cobrand/config/notifications/events/{eventName}", {
      pathParams: { eventName },
    });
  }

  /** POST /cobrand/config/notifications/events/{eventName} - Subscribe Event. */
  createSubscriptionEvent(eventName: string, body: unknown): Promise<Json> {
    return this.request("POST", "/cobrand/config/notifications/events/{eventName}", {
      pathParams: { eventName },
      body,
    });
  }

  /** PUT /cobrand/config/notifications/events/{eventName} - Update Subscription. */
  async updateSubscribedEvent(eventName: string, body: unknown): Promise<void> {
    await this.request<void>("PUT", "/cobrand/config/notifications/events/{eventName}", {
      pathParams: { eventName },
      body,
    });
  }

  /** POST /cobrand/login - Cobrand Login. */
  cobrandLogin(body: unknown): Promise<Json> {
    return this.request("POST", "/cobrand/login", { body });
  }

  /** POST /cobrand/logout - Cobrand Logout. */
  async cobrandLogout(): Promise<void> {
    await this.request<void>("POST", "/cobrand/logout");
  }

  /** GET /cobrand/publicKey - Get Public Key (deprecated). */
  getPublicKey(): Promise<Json> {
    return this.request("GET", "/cobrand/publicKey");
  }

  // ---- Configs ------------------------------------------------------------

  /** GET /configs/notifications/events - Get Subscribed Notification Events. */
  getSubscribedNotificationEvents(query: Query = {}): Promise<Json> {
    return this.request("GET", "/configs/notifications/events", { query });
  }

  /** DELETE /configs/notifications/events/{eventName} - Delete Notification Subscription. */
  async deleteSubscribedNotificationEvent(eventName: string): Promise<void> {
    await this.request<void>("DELETE", "/configs/notifications/events/{eventName}", { pathParams: { eventName } });
  }

  /** POST /configs/notifications/events/{eventName} - Subscribe For Notification Event. */
  createSubscriptionNotificationEvent(eventName: string, body: unknown): Promise<Json> {
    return this.request("POST", "/configs/notifications/events/{eventName}", {
      pathParams: { eventName },
      body,
    });
  }

  /** PUT /configs/notifications/events/{eventName} - Update Notification Subscription. */
  async updateSubscribedNotificationEvent(eventName: string, body: unknown): Promise<void> {
    await this.request<void>("PUT", "/configs/notifications/events/{eventName}", {
      pathParams: { eventName },
      body,
    });
  }

  /** GET /configs/publicKey - Get Public Key. */
  getPublicEncryptionKey(): Promise<Json> {
    return this.request("GET", "/configs/publicKey");
  }

  // ---- DataExtracts -------------------------------------------------------

  /** GET /dataExtracts/events - Get Events. */
  getDataExtractsEvents(params: { eventName: string; fromDate: string; toDate: string }): Promise<Json> {
    return this.request("GET", "/dataExtracts/events", { query: params });
  }

  /** GET /dataExtracts/userData - Get userData. */
  getDataExtractsUserData(params: { fromDate: string; loginName: string; toDate: string }): Promise<Json> {
    return this.request("GET", "/dataExtracts/userData", { query: params });
  }

  // ---- Derived ------------------------------------------------------------

  /** GET /derived/holdingSummary - Get Holding Summary. */
  getHoldingSummary(query: Query = {}): Promise<Json> {
    return this.request("GET", "/derived/holdingSummary", { query });
  }

  /** GET /derived/networth - Get Networth Summary. */
  getNetworth(query: Query = {}): Promise<Json> {
    return this.request("GET", "/derived/networth", { query });
  }

  /** GET /derived/transactionSummary - Get Transaction Summary. */
  getTransactionSummary(params: { groupBy: string } & Query): Promise<Json> {
    return this.request("GET", "/derived/transactionSummary", { query: params });
  }

  // ---- Documents ----------------------------------------------------------

  /** GET /documents - Get Documents. */
  getDocuments(query: Query = {}): Promise<Json> {
    return this.request("GET", "/documents", { query });
  }

  /** DELETE /documents/{documentId} - Delete Document. */
  async deleteDocument(documentId: string): Promise<void> {
    await this.request<void>("DELETE", "/documents/{documentId}", { pathParams: { documentId } });
  }

  /** GET /documents/{documentId} - Download a Document. */
  downloadDocument(documentId: string): Promise<Json> {
    return this.request("GET", "/documents/{documentId}", { pathParams: { documentId } });
  }

  // ---- Holdings -----------------------------------------------------------

  /** GET /holdings - Get Holdings. */
  getHoldings(query: Query = {}): Promise<Json> {
    return this.request("GET", "/holdings", { query });
  }

  /** GET /holdings/assetClassificationList - Get Asset Classification List. */
  getAssetClassificationList(): Promise<Json> {
    return this.request("GET", "/holdings/assetClassificationList");
  }

  /** GET /holdings/holdingTypeList - Get Holding Type List. */
  getHoldingTypeList(): Promise<Json> {
    return this.request("GET", "/holdings/holdingTypeList");
  }

  /** GET /holdings/securities - Get Security Details. */
  getSecurities(query: Query = {}): Promise<Json> {
    return this.request("GET", "/holdings/securities", { query });
  }

  // ---- ProviderAccounts ---------------------------------------------------

  /** GET /providerAccounts - Get Provider Accounts. */
  getAllProviderAccounts(query: Query = {}): Promise<Json> {
    return this.request("GET", "/providerAccounts", { query });
  }

  /** PUT /providerAccounts - Update Account (refresh or edit credentials). */
  editCredentialsOrRefreshProviderAccount(providerAccountIds: string, body?: unknown): Promise<Json> {
    return this.request("PUT", "/providerAccounts", { query: { providerAccountIds }, body });
  }

  /** GET /providerAccounts/profile - Get User Profile Details. */
  getProviderAccountProfiles(query: Query = {}): Promise<Json> {
    return this.request("GET", "/providerAccounts/profile", { query });
  }

  /** DELETE /providerAccounts/{providerAccountId} - Delete Provider Account. */
  async deleteProviderAccount(providerAccountId: Id): Promise<void> {
    await this.request<void>("DELETE", "/providerAccounts/{providerAccountId}", {
      pathParams: { providerAccountId },
    });
  }

  /** GET /providerAccounts/{providerAccountId} - Get Provider Account Details. */
  getProviderAccount(providerAccountId: Id, query: Query = {}): Promise<Json> {
    return this.request("GET", "/providerAccounts/{providerAccountId}", {
      pathParams: { providerAccountId },
      query,
    });
  }

  /** PUT /providerAccounts/{providerAccountId}/preferences - Update Preferences. */
  async updatePreferences(providerAccountId: Id, body: unknown): Promise<void> {
    await this.request<void>("PUT", "/providerAccounts/{providerAccountId}/preferences", {
      pathParams: { providerAccountId },
      body,
    });
  }

  // ---- Providers ----------------------------------------------------------

  /** GET /providers - Get Providers. */
  getAllProviders(query: Query = {}): Promise<Json> {
    return this.request("GET", "/providers", { query });
  }

  /** GET /providers/count - Get Providers Count. */
  getProvidersCount(query: Query = {}): Promise<Json> {
    return this.request("GET", "/providers/count", { query });
  }

  /** GET /providers/{providerId} - Get Provider Details. */
  getProvider(providerId: Id): Promise<Json> {
    return this.request("GET", "/providers/{providerId}", { pathParams: { providerId } });
  }

  // ---- Statements ---------------------------------------------------------

  /** GET /statements - Get Statements. */
  getStatements(query: Query = {}): Promise<Json> {
    return this.request("GET", "/statements", { query });
  }

  // ---- Transactions -------------------------------------------------------

  /** GET /transactions - Get Transactions. */
  getTransactions(query: Query = {}): Promise<Json> {
    return this.request("GET", "/transactions", { query });
  }

  /** GET /transactions/categories - Get Transaction Category List. */
  getTransactionCategories(): Promise<Json> {
    return this.request("GET", "/transactions/categories");
  }

  /** POST /transactions/categories - Create Category. */
  createTransactionCategory(body: unknown): Promise<Json> {
    return this.request("POST", "/transactions/categories", { body });
  }

  /** PUT /transactions/categories - Update Category. */
  async updateTransactionCategory(body: unknown): Promise<void> {
    await this.request<void>("PUT", "/transactions/categories", { body });
  }

  /** GET /transactions/categories/rules - Get Transaction Categorization Rules (deprecated). */
  getTransactionCategorizationRulesDeprecated(): Promise<Json> {
    return this.request("GET", "/transactions/categories/rules");
  }

  /** POST /transactions/categories/rules - Create or Run Transaction Categorization Rule. */
  createOrRunTransactionCategorizationRules(query: Query = {}): Promise<Json> {
    return this.request("POST", "/transactions/categories/rules", { query });
  }

  /** DELETE /transactions/categories/rules/{ruleId} - Delete Transaction Categorization Rule. */
  async deleteTransactionCategorizationRule(ruleId: Id): Promise<void> {
    await this.request<void>("DELETE", "/transactions/categories/rules/{ruleId}", { pathParams: { ruleId } });
  }

  /** POST /transactions/categories/rules/{ruleId} - Run Transaction Categorization Rule. */
  async runTransactionCategorizationRule(ruleId: Id, action = "run"): Promise<void> {
    await this.request<void>("POST", "/transactions/categories/rules/{ruleId}", {
      pathParams: { ruleId },
      query: { action },
    });
  }

  /** PUT /transactions/categories/rules/{ruleId} - Update Transaction Categorization Rule. */
  async updateTransactionCategorizationRule(ruleId: Id, body: unknown): Promise<void> {
    await this.request<void>("PUT", "/transactions/categories/rules/{ruleId}", {
      pathParams: { ruleId },
      body,
    });
  }

  /** GET /transactions/categories/txnRules - Get Transaction Categorization Rules. */
  getTransactionCategorizationRules(): Promise<Json> {
    return this.request("GET", "/transactions/categories/txnRules");
  }

  /** DELETE /transactions/categories/{categoryId} - Delete Category. */
  async deleteTransactionCategory(categoryId: Id): Promise<void> {
    await this.request<void>("DELETE", "/transactions/categories/{categoryId}", { pathParams: { categoryId } });
  }

  /** GET /transactions/count - Get Transactions Count. */
  getTransactionsCount(query: Query = {}): Promise<Json> {
    return this.request("GET", "/transactions/count", { query });
  }

  /** PUT /transactions/{transactionId} - Update Transaction. */
  async updateTransaction(transactionId: Id, body: unknown): Promise<void> {
    await this.request<void>("PUT", "/transactions/{transactionId}", { pathParams: { transactionId }, body });
  }

  // ---- User ---------------------------------------------------------------

  /** GET /user - Get User Details. */
  getUser(): Promise<Json> {
    return this.request("GET", "/user");
  }

  /** PUT /user - Update User Details. */
  async updateUser(body: unknown): Promise<void> {
    await this.request<void>("PUT", "/user", { body });
  }

  /** GET /user/accessTokens - Get Access Tokens. */
  getAccessTokens(appIds: string): Promise<Json> {
    return this.request("GET", "/user/accessTokens", { query: { appIds } });
  }

  /** POST /user/logout - User Logout. */
  async userLogout(): Promise<void> {
    await this.request<void>("POST", "/user/logout");
  }

  /** POST /user/register - Register User. */
  registerUser(body: unknown): Promise<Json> {
    return this.request("POST", "/user/register", { body });
  }

  /** POST /user/samlLogin - Saml Login (form encoded). */
  samlLogin(params: { issuer: string; samlResponse: string; source?: string }): Promise<Json> {
    return this.request("POST", "/user/samlLogin", { body: params, form: true });
  }

  /** DELETE /user/unregister - Delete User. */
  async unregister(): Promise<void> {
    await this.request<void>("DELETE", "/user/unregister");
  }

  // ---- Verification -------------------------------------------------------

  /** GET /verification - Get Verification Status. */
  getVerificationStatus(query: Query = {}): Promise<Json> {
    return this.request("GET", "/verification", { query });
  }

  /** POST /verification - Initiate Matching Service and Challenge Deposit. */
  initiateMatchingOrChallengeDepositeVerification(body: unknown): Promise<Json> {
    return this.request("POST", "/verification", { body });
  }

  /** PUT /verification - Verify Challenge Deposit. */
  verifyChallengeDeposit(body: unknown): Promise<Json> {
    return this.request("PUT", "/verification", { body });
  }

  // ---- Verify Account -----------------------------------------------------

  /** POST /verifyAccount/{providerAccountId} - Verify Accounts Using Transactions. */
  initiateAccountVerification(providerAccountId: string, body: unknown): Promise<Json> {
    return this.request("POST", "/verifyAccount/{providerAccountId}", {
      pathParams: { providerAccountId },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/accounts", operationId: "getAllAccounts" },
  { method: "POST", path: "/accounts", operationId: "createManualAccount" },
  { method: "POST", path: "/accounts/evaluateAddress", operationId: "evaluateAddress" },
  { method: "GET", path: "/accounts/historicalBalances", operationId: "getHistoricalBalances" },
  { method: "DELETE", path: "/accounts/{accountId}", operationId: "deleteAccount" },
  { method: "GET", path: "/accounts/{accountId}", operationId: "getAccount" },
  { method: "PUT", path: "/accounts/{accountId}", operationId: "updateAccount" },
  { method: "GET", path: "/auth/apiKey", operationId: "getApiKeys" },
  { method: "POST", path: "/auth/apiKey", operationId: "generateApiKey" },
  { method: "DELETE", path: "/auth/apiKey/{key}", operationId: "deleteApiKey" },
  { method: "DELETE", path: "/auth/token", operationId: "deleteToken" },
  { method: "POST", path: "/auth/token", operationId: "generateAccessToken" },
  { method: "GET", path: "/cobrand/config/notifications/events", operationId: "getSubscribedEvents" },
  { method: "DELETE", path: "/cobrand/config/notifications/events/{eventName}", operationId: "deleteSubscribedEvent" },
  { method: "POST", path: "/cobrand/config/notifications/events/{eventName}", operationId: "createSubscriptionEvent" },
  { method: "PUT", path: "/cobrand/config/notifications/events/{eventName}", operationId: "updateSubscribedEvent" },
  { method: "POST", path: "/cobrand/login", operationId: "cobrandLogin" },
  { method: "POST", path: "/cobrand/logout", operationId: "cobrandLogout" },
  { method: "GET", path: "/cobrand/publicKey", operationId: "getPublicKey" },
  { method: "GET", path: "/configs/notifications/events", operationId: "getSubscribedNotificationEvents" },
  {
    method: "DELETE",
    path: "/configs/notifications/events/{eventName}",
    operationId: "deleteSubscribedNotificationEvent",
  },
  {
    method: "POST",
    path: "/configs/notifications/events/{eventName}",
    operationId: "createSubscriptionNotificationEvent",
  },
  {
    method: "PUT",
    path: "/configs/notifications/events/{eventName}",
    operationId: "updateSubscribedNotificationEvent",
  },
  { method: "GET", path: "/configs/publicKey", operationId: "getPublicEncryptionKey" },
  { method: "GET", path: "/dataExtracts/events", operationId: "getDataExtractsEvents" },
  { method: "GET", path: "/dataExtracts/userData", operationId: "getDataExtractsUserData" },
  { method: "GET", path: "/derived/holdingSummary", operationId: "getHoldingSummary" },
  { method: "GET", path: "/derived/networth", operationId: "getNetworth" },
  { method: "GET", path: "/derived/transactionSummary", operationId: "getTransactionSummary" },
  { method: "GET", path: "/documents", operationId: "getDocuments" },
  { method: "DELETE", path: "/documents/{documentId}", operationId: "deleteDocument" },
  { method: "GET", path: "/documents/{documentId}", operationId: "downloadDocument" },
  { method: "GET", path: "/holdings", operationId: "getHoldings" },
  { method: "GET", path: "/holdings/assetClassificationList", operationId: "getAssetClassificationList" },
  { method: "GET", path: "/holdings/holdingTypeList", operationId: "getHoldingTypeList" },
  { method: "GET", path: "/holdings/securities", operationId: "getSecurities" },
  { method: "GET", path: "/providerAccounts", operationId: "getAllProviderAccounts" },
  { method: "PUT", path: "/providerAccounts", operationId: "editCredentialsOrRefreshProviderAccount" },
  { method: "GET", path: "/providerAccounts/profile", operationId: "getProviderAccountProfiles" },
  { method: "DELETE", path: "/providerAccounts/{providerAccountId}", operationId: "deleteProviderAccount" },
  { method: "GET", path: "/providerAccounts/{providerAccountId}", operationId: "getProviderAccount" },
  { method: "PUT", path: "/providerAccounts/{providerAccountId}/preferences", operationId: "updatePreferences" },
  { method: "GET", path: "/providers", operationId: "getAllProviders" },
  { method: "GET", path: "/providers/count", operationId: "getProvidersCount" },
  { method: "GET", path: "/providers/{providerId}", operationId: "getProvider" },
  { method: "GET", path: "/statements", operationId: "getStatements" },
  { method: "GET", path: "/transactions", operationId: "getTransactions" },
  { method: "GET", path: "/transactions/categories", operationId: "getTransactionCategories" },
  { method: "POST", path: "/transactions/categories", operationId: "createTransactionCategory" },
  { method: "PUT", path: "/transactions/categories", operationId: "updateTransactionCategory" },
  { method: "GET", path: "/transactions/categories/rules", operationId: "getTransactionCategorizationRulesDeprecated" },
  { method: "POST", path: "/transactions/categories/rules", operationId: "createOrRunTransactionCategorizationRules" },
  {
    method: "DELETE",
    path: "/transactions/categories/rules/{ruleId}",
    operationId: "deleteTransactionCategorizationRule",
  },
  { method: "POST", path: "/transactions/categories/rules/{ruleId}", operationId: "runTransactionCategorizationRule" },
  {
    method: "PUT",
    path: "/transactions/categories/rules/{ruleId}",
    operationId: "updateTransactionCategorizationRule",
  },
  { method: "GET", path: "/transactions/categories/txnRules", operationId: "getTransactionCategorizationRules" },
  { method: "DELETE", path: "/transactions/categories/{categoryId}", operationId: "deleteTransactionCategory" },
  { method: "GET", path: "/transactions/count", operationId: "getTransactionsCount" },
  { method: "PUT", path: "/transactions/{transactionId}", operationId: "updateTransaction" },
  { method: "GET", path: "/user", operationId: "getUser" },
  { method: "PUT", path: "/user", operationId: "updateUser" },
  { method: "GET", path: "/user/accessTokens", operationId: "getAccessTokens" },
  { method: "POST", path: "/user/logout", operationId: "userLogout" },
  { method: "POST", path: "/user/register", operationId: "registerUser" },
  { method: "POST", path: "/user/samlLogin", operationId: "samlLogin" },
  { method: "DELETE", path: "/user/unregister", operationId: "unregister" },
  { method: "GET", path: "/verification", operationId: "getVerificationStatus" },
  { method: "POST", path: "/verification", operationId: "initiateMatchingOrChallengeDepositeVerification" },
  { method: "PUT", path: "/verification", operationId: "verifyChallengeDeposit" },
  { method: "POST", path: "/verifyAccount/{providerAccountId}", operationId: "initiateAccountVerification" },
];
