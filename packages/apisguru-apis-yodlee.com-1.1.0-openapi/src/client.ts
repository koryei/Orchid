/**
 * Zero-dependency TypeScript SDK for the Yodlee Core APIs (1.1.0).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController` and `FormData`. Every operation of the OpenAPI
 * document is described by one row of {@link ROWS}; the typed methods and
 * {@link SDK_ENDPOINTS} are derived from that table, which keeps the bundle tiny.
 */
import { DANGEROUS_KEYS, assertHeaderName, assertHeaderValue, redactSecrets, sanitizeJson, sanitizeScalar } from "./security";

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
  baseUrl?: string;
  token?: string;
  getToken?: () => Promise<string | undefined> | string | undefined;
  authorization?: string;
  apiVersion?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  maxRetries?: number;
  baseDelayMs?: number;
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
    super(redactSecrets(message));
    this.name = "YodleeApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.yodlee.com/ysl";

/** Decodes a path value up to two times so encoded traversal cannot slip through. */
function decodeFully(raw: string): string {
  let current = raw;
  for (let round = 0; round < 2; round++) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  const decoded = decodeFully(raw);
  for (const candidate of [raw, decoded]) {
    if (/[\r\n\u0000]/.test(candidate)) {
      throw new Error("Path parameter must not contain CR or LF");
    }
    if (candidate.includes("..") || candidate.includes("/") || candidate.includes("\\") || candidate.includes("%")) {
      throw new Error("Unsafe path parameter");
    }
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
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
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
      if (value !== undefined && !DANGEROUS_KEYS.has(key)) {
        url.searchParams.set(sanitizeScalar(key), sanitizeScalar(String(value)));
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

/**
 * One row per OpenAPI operation: `METHOD /path operationId [shape]`.
 *
 * Path parameters are always the leading arguments. Shape segments are joined
 * with `+` and consumed in order afterwards: `q` query object, `s:name` single
 * query value, `b` JSON body, `f` form body, `a` action query (defaults to `run`).
 */
export const ROWS: readonly string[] = [
  "GET /accounts getAllAccounts q",
  "POST /accounts createManualAccount b",
  "POST /accounts/evaluateAddress evaluateAddress b",
  "GET /accounts/historicalBalances getHistoricalBalances q",
  "DELETE /accounts/{accountId} deleteAccount",
  "GET /accounts/{accountId} getAccount q",
  "PUT /accounts/{accountId} updateAccount b",
  "GET /auth/apiKey getApiKeys",
  "POST /auth/apiKey generateApiKey b",
  "DELETE /auth/apiKey/{key} deleteApiKey",
  "DELETE /auth/token deleteToken",
  "POST /auth/token generateAccessToken f",
  "GET /cobrand/config/notifications/events getSubscribedEvents q",
  "DELETE /cobrand/config/notifications/events/{eventName} deleteSubscribedEvent",
  "POST /cobrand/config/notifications/events/{eventName} createSubscriptionEvent b",
  "PUT /cobrand/config/notifications/events/{eventName} updateSubscribedEvent b",
  "POST /cobrand/login cobrandLogin b",
  "POST /cobrand/logout cobrandLogout",
  "GET /cobrand/publicKey getPublicKey",
  "GET /configs/notifications/events getSubscribedNotificationEvents q",
  "DELETE /configs/notifications/events/{eventName} deleteSubscribedNotificationEvent",
  "POST /configs/notifications/events/{eventName} createSubscriptionNotificationEvent b",
  "PUT /configs/notifications/events/{eventName} updateSubscribedNotificationEvent b",
  "GET /configs/publicKey getPublicEncryptionKey",
  "GET /dataExtracts/events getDataExtractsEvents q",
  "GET /dataExtracts/userData getDataExtractsUserData q",
  "GET /derived/holdingSummary getHoldingSummary q",
  "GET /derived/networth getNetworth q",
  "GET /derived/transactionSummary getTransactionSummary q",
  "GET /documents getDocuments q",
  "DELETE /documents/{documentId} deleteDocument",
  "GET /documents/{documentId} downloadDocument",
  "GET /holdings getHoldings q",
  "GET /holdings/assetClassificationList getAssetClassificationList",
  "GET /holdings/holdingTypeList getHoldingTypeList",
  "GET /holdings/securities getSecurities q",
  "GET /providerAccounts getAllProviderAccounts q",
  "PUT /providerAccounts editCredentialsOrRefreshProviderAccount s:providerAccountIds+b",
  "GET /providerAccounts/profile getProviderAccountProfiles q",
  "DELETE /providerAccounts/{providerAccountId} deleteProviderAccount",
  "GET /providerAccounts/{providerAccountId} getProviderAccount q",
  "PUT /providerAccounts/{providerAccountId}/preferences updatePreferences b",
  "GET /providers getAllProviders q",
  "GET /providers/count getProvidersCount q",
  "GET /providers/{providerId} getProvider",
  "GET /statements getStatements q",
  "GET /transactions getTransactions q",
  "GET /transactions/categories getTransactionCategories",
  "POST /transactions/categories createTransactionCategory b",
  "PUT /transactions/categories updateTransactionCategory b",
  "GET /transactions/categories/rules getTransactionCategorizationRulesDeprecated",
  "POST /transactions/categories/rules createOrRunTransactionCategorizationRules q",
  "DELETE /transactions/categories/rules/{ruleId} deleteTransactionCategorizationRule",
  "POST /transactions/categories/rules/{ruleId} runTransactionCategorizationRule a",
  "PUT /transactions/categories/rules/{ruleId} updateTransactionCategorizationRule b",
  "GET /transactions/categories/txnRules getTransactionCategorizationRules",
  "DELETE /transactions/categories/{categoryId} deleteTransactionCategory",
  "GET /transactions/count getTransactionsCount q",
  "PUT /transactions/{transactionId} updateTransaction b",
  "GET /user getUser",
  "PUT /user updateUser b",
  "GET /user/accessTokens getAccessTokens s:appIds",
  "POST /user/logout userLogout",
  "POST /user/register registerUser b",
  "POST /user/samlLogin samlLogin f",
  "DELETE /user/unregister unregister",
  "GET /verification getVerificationStatus q",
  "POST /verification initiateMatchingOrChallengeDepositeVerification b",
  "PUT /verification verifyChallengeDeposit b",
  "POST /verifyAccount/{providerAccountId} initiateAccountVerification b",
];

type Row = [string, string, string, string?];

const rows = ROWS.map((row) => row.split(" ") as Row);

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = rows.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

type Op = (this: YodleeClient, ...args: unknown[]) => Promise<Json>;

/** Builds the generic method for one row. */
function op(method: string, path: string, shape?: string): Op {
  const keys = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
  const parts = (shape ?? "").split("+").filter(Boolean);
  return function (this: YodleeClient, ...args: unknown[]): Promise<Json> {
    const pathParams: Record<string, string | number> = {};
    keys.forEach((key, index) => {
      pathParams[key] = args[index] as string | number;
    });
    const rest = args.slice(keys.length);
    const opts: RequestOptions = { pathParams };
    let index = 0;
    for (const part of parts) {
      const [kind, name] = part.split(":");
      if (kind === "q") {
        opts.query = rest[index++] as Query;
      } else if (kind === "s") {
        opts.query = { ...opts.query, [name as string]: rest[index++] as QueryValue };
      } else if (kind === "b") {
        opts.body = rest[index++];
      } else if (kind === "f") {
        opts.body = rest[index++];
        opts.form = true;
      } else if (kind === "a") {
        opts.query = { action: (rest[index++] as string | undefined) ?? "run" };
      }
    }
    return this.request(method, path, opts);
  };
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
  private pendingToken?: Promise<string | undefined>;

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

  /**
   * Resolves the bearer token. Concurrent callers share one in-flight refresh
   * so a burst of requests cannot stampede the OAuth endpoint.
   */
  private async currentToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.getToken) {
      return undefined;
    }
    if (this.pendingToken) {
      return this.pendingToken;
    }
    const pending = Promise.resolve().then(() => this.getToken?.());
    this.pendingToken = pending;
    try {
      return await pending;
    } finally {
      if (this.pendingToken === pending) {
        this.pendingToken = undefined;
      }
    }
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
      headers.set(assertHeaderName(key), assertHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(assertHeaderName(key), assertHeaderValue(value));
      }
    }
    const bearer = await this.currentToken();
    if (this.authorization) {
      headers.set("Authorization", assertHeaderValue(this.authorization));
    } else if (bearer) {
      headers.set("Authorization", assertHeaderValue(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.form) {
        const params = new URLSearchParams();
        const form = sanitizeJson(opts.body) as Record<string, unknown>;
        for (const [key, value] of Object.entries(form)) {
          if (value !== undefined && value !== null && typeof value !== "object") {
            params.set(sanitizeScalar(key), sanitizeScalar(String(value)));
          }
        }
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        payload = params.toString();
      } else if (typeof opts.body === "string" || opts.body instanceof URLSearchParams || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(sanitizeJson(opts.body));
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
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
}

/** Typed surface of every operation, derived from {@link ROWS}. */
export interface YodleeClient extends Api {}

/** Method signatures for each row shape. */
export interface Api {
  getAllAccounts(query?: Query): Promise<Json>;
  createManualAccount(body?: unknown): Promise<Json>;
  evaluateAddress(body?: unknown): Promise<Json>;
  getHistoricalBalances(query?: Query): Promise<Json>;
  deleteAccount(accountId: Id): Promise<void>;
  getAccount(accountId: Id, query?: Query): Promise<Json>;
  updateAccount(accountId: Id, body?: unknown): Promise<void>;
  getApiKeys(): Promise<Json>;
  generateApiKey(body?: unknown): Promise<Json>;
  deleteApiKey(key: Id): Promise<void>;
  deleteToken(): Promise<void>;
  generateAccessToken(form?: Record<string, QueryValue>): Promise<Json>;
  getSubscribedEvents(query?: Query): Promise<Json>;
  deleteSubscribedEvent(eventName: string): Promise<void>;
  createSubscriptionEvent(eventName: string, body?: unknown): Promise<Json>;
  updateSubscribedEvent(eventName: string, body?: unknown): Promise<void>;
  cobrandLogin(body?: unknown): Promise<Json>;
  cobrandLogout(): Promise<void>;
  getPublicKey(): Promise<Json>;
  getSubscribedNotificationEvents(query?: Query): Promise<Json>;
  deleteSubscribedNotificationEvent(eventName: string): Promise<void>;
  createSubscriptionNotificationEvent(eventName: string, body?: unknown): Promise<Json>;
  updateSubscribedNotificationEvent(eventName: string, body?: unknown): Promise<void>;
  getPublicEncryptionKey(): Promise<Json>;
  getDataExtractsEvents(query?: Query): Promise<Json>;
  getDataExtractsUserData(query?: Query): Promise<Json>;
  getHoldingSummary(query?: Query): Promise<Json>;
  getNetworth(query?: Query): Promise<Json>;
  getTransactionSummary(query?: Query): Promise<Json>;
  getDocuments(query?: Query): Promise<Json>;
  deleteDocument(documentId: Id): Promise<void>;
  downloadDocument(documentId: Id): Promise<Json>;
  getHoldings(query?: Query): Promise<Json>;
  getAssetClassificationList(): Promise<Json>;
  getHoldingTypeList(): Promise<Json>;
  getSecurities(query?: Query): Promise<Json>;
  getAllProviderAccounts(query?: Query): Promise<Json>;
  editCredentialsOrRefreshProviderAccount(providerAccountIds: string, body?: unknown): Promise<Json>;
  getProviderAccountProfiles(query?: Query): Promise<Json>;
  deleteProviderAccount(providerAccountId: Id): Promise<void>;
  getProviderAccount(providerAccountId: Id, query?: Query): Promise<Json>;
  updatePreferences(providerAccountId: Id, body?: unknown): Promise<void>;
  getAllProviders(query?: Query): Promise<Json>;
  getProvidersCount(query?: Query): Promise<Json>;
  getProvider(providerId: Id): Promise<Json>;
  getStatements(query?: Query): Promise<Json>;
  getTransactions(query?: Query): Promise<Json>;
  getTransactionCategories(): Promise<Json>;
  createTransactionCategory(body?: unknown): Promise<Json>;
  updateTransactionCategory(body?: unknown): Promise<void>;
  getTransactionCategorizationRulesDeprecated(): Promise<Json>;
  createOrRunTransactionCategorizationRules(query?: Query): Promise<Json>;
  deleteTransactionCategorizationRule(ruleId: Id): Promise<void>;
  runTransactionCategorizationRule(ruleId: Id, action?: string): Promise<void>;
  updateTransactionCategorizationRule(ruleId: Id, body?: unknown): Promise<void>;
  getTransactionCategorizationRules(): Promise<Json>;
  deleteTransactionCategory(categoryId: Id): Promise<void>;
  getTransactionsCount(query?: Query): Promise<Json>;
  updateTransaction(transactionId: Id, body?: unknown): Promise<void>;
  getUser(): Promise<Json>;
  updateUser(body?: unknown): Promise<void>;
  getAccessTokens(appIds: string): Promise<Json>;
  userLogout(): Promise<void>;
  registerUser(body?: unknown): Promise<Json>;
  samlLogin(form?: Record<string, QueryValue>): Promise<Json>;
  unregister(): Promise<void>;
  getVerificationStatus(query?: Query): Promise<Json>;
  initiateMatchingOrChallengeDepositeVerification(body?: unknown): Promise<Json>;
  verifyChallengeDeposit(body?: unknown): Promise<Json>;
  initiateAccountVerification(providerAccountId: Id, body?: unknown): Promise<Json>;
}

for (const [method, path, operationId, shape] of rows) {
  Object.defineProperty(YodleeClient.prototype, operationId, { value: op(method, path, shape) });
}
