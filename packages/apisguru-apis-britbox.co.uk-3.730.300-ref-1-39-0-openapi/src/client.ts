/**
 * Zero-dependency TypeScript SDK for the Rocket Services API
 * (`apisguru-apis-britbox.co.uk-3.730.300-ref-1-39-0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON value decoded from a response body. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/account", operationId: "getAccount" },
  { method: "PATCH", path: "/account", operationId: "updateAccount" },
  { method: "GET", path: "/account/billing/methods", operationId: "getPaymentMethods" },
  { method: "POST", path: "/account/billing/methods", operationId: "addPaymentMethod" },
  { method: "DELETE", path: "/account/billing/methods/{id}", operationId: "removePaymentMethod" },
  { method: "GET", path: "/account/billing/methods/{id}", operationId: "getPaymentMethod" },
  { method: "GET", path: "/account/billing/purchases", operationId: "getPurchases" },
  { method: "POST", path: "/account/billing/purchases", operationId: "makePurchase" },
  { method: "DELETE", path: "/account/billing/subscriptions/{id}", operationId: "cancelSubscription" },
  { method: "PUT", path: "/account/billing/subscriptions/{id}", operationId: "updateSubscription" },
  { method: "GET", path: "/account/devices", operationId: "getDevices" },
  { method: "POST", path: "/account/devices", operationId: "registerDevice" },
  { method: "POST", path: "/account/devices/authorization", operationId: "authorizeDevice" },
  { method: "DELETE", path: "/account/devices/{id}", operationId: "deregisterDevice" },
  { method: "GET", path: "/account/devices/{id}", operationId: "getDevice" },
  { method: "PUT", path: "/account/devices/{id}/name", operationId: "renameDevice" },
  { method: "GET", path: "/account/entitlements", operationId: "getEntitlements" },
  { method: "GET", path: "/account/items/{id}/videos", operationId: "getItemMediaFiles" },
  { method: "GET", path: "/account/items/{id}/videos-guarded", operationId: "getItemMediaFilesGuarded" },
  { method: "GET", path: "/account/nonce", operationId: "generateNonce" },
  { method: "PUT", path: "/account/password", operationId: "changePassword" },
  { method: "PUT", path: "/account/pin", operationId: "changePin" },
  { method: "GET", path: "/account/profile", operationId: "getProfile" },
  { method: "GET", path: "/account/profile/bookmarks", operationId: "getBookmarks" },
  { method: "GET", path: "/account/profile/bookmarks/list", operationId: "getBookmarkList" },
  { method: "DELETE", path: "/account/profile/bookmarks/{itemId}", operationId: "deleteItemBookmark" },
  { method: "GET", path: "/account/profile/bookmarks/{itemId}", operationId: "getItemBookmark" },
  { method: "PUT", path: "/account/profile/bookmarks/{itemId}", operationId: "bookmarkItem" },
  { method: "GET", path: "/account/profile/continue-watching/list", operationId: "getContinueWatchingList" },
  { method: "GET", path: "/account/profile/items/{itemId}/next", operationId: "getNextPlaybackItem" },
  { method: "GET", path: "/account/profile/ratings", operationId: "getRatings" },
  { method: "GET", path: "/account/profile/ratings/list", operationId: "getRatingsList" },
  { method: "GET", path: "/account/profile/ratings/{itemId}", operationId: "getItemRating" },
  { method: "PUT", path: "/account/profile/ratings/{itemId}", operationId: "rateItem" },
  { method: "DELETE", path: "/account/profile/watched", operationId: "deleteWatched" },
  { method: "GET", path: "/account/profile/watched", operationId: "getWatched" },
  { method: "GET", path: "/account/profile/watched/list", operationId: "getWatchedList" },
  { method: "GET", path: "/account/profile/watched/{itemId}", operationId: "getItemWatchedStatus" },
  { method: "PUT", path: "/account/profile/watched/{itemId}", operationId: "setItemWatchedStatus" },
  { method: "POST", path: "/account/profiles", operationId: "createProfile" },
  { method: "DELETE", path: "/account/profiles/{id}", operationId: "deleteProfileWithId" },
  { method: "GET", path: "/account/profiles/{id}", operationId: "getProfileWithId" },
  { method: "PATCH", path: "/account/profiles/{id}", operationId: "updateProfileWithId" },
  { method: "POST", path: "/account/request-email-verification", operationId: "requestEmailVerification" },
  { method: "DELETE", path: "/authorization", operationId: "signOut" },
  { method: "POST", path: "/authorization", operationId: "getAccountToken" },
  { method: "POST", path: "/authorization/device", operationId: "getAccountTokenByCode" },
  { method: "POST", path: "/authorization/device/code", operationId: "generateDeviceAuthorizationCode" },
  { method: "POST", path: "/authorization/profile", operationId: "getProfileToken" },
  { method: "POST", path: "/authorization/refresh", operationId: "refreshToken" },
  { method: "POST", path: "/authorization/sso", operationId: "singleSignOn" },
  { method: "GET", path: "/bt/plan/{token}", operationId: "getPlanByToken" },
  { method: "GET", path: "/bt/plans", operationId: "getPlans" },
  { method: "POST", path: "/bt/token/assign", operationId: "assignToken" },
  { method: "GET", path: "/bt/token/validate", operationId: "checkUserToken" },
  { method: "GET", path: "/check-subscription/{id}", operationId: "getSubscriptionData" },
  { method: "GET", path: "/config", operationId: "getAppConfig" },
  { method: "GET", path: "/ee-bt/eligibility", operationId: "checkEeBtEligibility" },
  { method: "POST", path: "/ee/msisdn", operationId: "assignMsisdn" },
  { method: "POST", path: "/ee/offers", operationId: "getEligibleOffers" },
  { method: "POST", path: "/ee/pin", operationId: "validatePinRequest" },
  { method: "PUT", path: "/ee/pin", operationId: "createPinRequest" },
  { method: "GET", path: "/ee/plans", operationId: "get_ee_plans" },
  { method: "GET", path: "/ee/plans/{id}", operationId: "getPlan" },
  { method: "GET", path: "/ee/token/create", operationId: "createToken" },
  { method: "GET", path: "/items/{id}", operationId: "getItem" },
  { method: "GET", path: "/items/{id}/children", operationId: "getItemChildrenList" },
  { method: "GET", path: "/items/{id}/related", operationId: "getItemRelatedList" },
  { method: "GET", path: "/items/{id}/videos", operationId: "getPublicItemMediaFiles" },
  { method: "GET", path: "/items/{itemId}/next", operationId: "getAnonNextPlaybackItem" },
  { method: "POST", path: "/itv/billinghistory/{platform}", operationId: "getBillingHistory" },
  { method: "POST", path: "/itv/cards/{platform}", operationId: "getCardDetails" },
  { method: "PUT", path: "/itv/cards/{platform}", operationId: "changeCardDetails" },
  { method: "POST", path: "/itv/changeemail", operationId: "changeEmail" },
  { method: "POST", path: "/itv/changemarketing", operationId: "changeMarketing" },
  { method: "POST", path: "/itv/deleteaccount", operationId: "deleteAccount" },
  { method: "GET", path: "/itv/entitlements/current", operationId: "getCurrentEntitlement" },
  { method: "GET", path: "/itv/entitlements/history", operationId: "getEntitlementsHistory" },
  { method: "GET", path: "/itv/featureFlag/{feature}", operationId: "getFeatureFlag" },
  { method: "POST", path: "/itv/googlepay/subscription", operationId: "googlePaySubscription" },
  { method: "GET", path: "/itv/had/entitlements", operationId: "checkPreviousEntitlements" },
  { method: "POST", path: "/itv/items/clips", operationId: "getItemsMediaClipFiles" },
  { method: "POST", path: "/itv/items/downloadable", operationId: "getItemDownloadables" },
  { method: "GET", path: "/itv/itemsummary/{externalId}", operationId: "get_itv_itemsummary" },
  { method: "GET", path: "/itv/page", operationId: "getItvPage" },
  { method: "POST", path: "/itv/pinauthorization", operationId: "getAccountTokenWithPin" },
  { method: "POST", path: "/itv/plan/{platform}", operationId: "upgradePlan" },
  { method: "GET", path: "/itv/plans/{platform}", operationId: "get_itv_plans" },
  { method: "GET", path: "/itv/profile", operationId: "get_itv_profile" },
  { method: "PUT", path: "/itv/profile", operationId: "updateProfile" },
  { method: "GET", path: "/itv/profile/recommendation/list", operationId: "getRecommendedList" },
  { method: "POST", path: "/itv/profiletoken", operationId: "getItvProfileToken" },
  { method: "DELETE", path: "/itv/purchase/{platform}", operationId: "delete_itv_purchase" },
  { method: "GET", path: "/itv/purchase/{platform}", operationId: "getCurrentSubscription" },
  { method: "POST", path: "/itv/purchase/{platform}", operationId: "confirmPurchase" },
  { method: "POST", path: "/itv/purchase/{platform}/strong", operationId: "confirmPurchaseStrong" },
  { method: "POST", path: "/itv/purchase/{platform}/withoffer", operationId: "confirmPurchaseWithOffer" },
  { method: "POST", path: "/itv/resubscribe/{platform}", operationId: "resubscribe" },
  { method: "GET", path: "/itv/roku/plans", operationId: "get_itv_roku_plans" },
  { method: "POST", path: "/itv/roku/transaction/{transactionid}", operationId: "executeTransaction" },
  { method: "GET", path: "/itv/save-offer", operationId: "getSaveOffer" },
  { method: "POST", path: "/itv/save-offer", operationId: "activateSaveOffer" },
  { method: "GET", path: "/itv/subscription/fullpricerenewal", operationId: "getFullPriceRenewal" },
  { method: "GET", path: "/itv/subscription/status/{platform}", operationId: "getSubscriptionStatus" },
  { method: "GET", path: "/itv/subscriptionstate", operationId: "getSubscriptionState" },
  { method: "GET", path: "/itv/upcominginvoice", operationId: "getUpcomingInvoice" },
  { method: "PUT", path: "/itv/updateIntent/strong/{platform}", operationId: "updatePaymentIntentStrong" },
  { method: "PUT", path: "/itv/updatePayment/strong/{platform}", operationId: "updatePaymentMethodStrong" },
  { method: "GET", path: "/itv/voucher/{planId}/{voucherId}", operationId: "getVoucherById" },
  { method: "POST", path: "/itv/voucher/{platform}", operationId: "checkVoucher" },
  { method: "GET", path: "/lists", operationId: "getLists" },
  { method: "GET", path: "/lists/{id}", operationId: "getList" },
  { method: "GET", path: "/page", operationId: "getPage" },
  { method: "GET", path: "/plans/{id}", operationId: "get_plans" },
  { method: "POST", path: "/register", operationId: "register" },
  { method: "POST", path: "/request-password-reset", operationId: "forgotPassword" },
  { method: "POST", path: "/reset-password", operationId: "resetPassword" },
  { method: "GET", path: "/samsung-preview", operationId: "getPublicPreview" },
  { method: "GET", path: "/schedules", operationId: "getSchedules" },
  { method: "GET", path: "/search", operationId: "search" },
  { method: "POST", path: "/verify-email", operationId: "verifyEmail" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Full per-call options for the generic {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the documented `/api` server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token attached to every request. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.britbox.co.uk/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{(\w+)\}/g;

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

/**
 * Typed client for the Rocket Services API.
 *
 * @example
 * const client = new OrchidClient({ token });
 * const page = await client.getPage<Page>("/movies");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    return url;
  }

  /** Invoke any operation by its HTTP method and templated path. */
  async call<T = Json>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    return this.request<T>(method, path, options);
  }

  /** `GET /config` — global application configuration. */
  async getAppConfig<T = Json>(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/config", { query, signal: options.signal });
  }

  /** `GET /account` — account, profiles and entitlements. */
  async getAccount<T = Json>(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/account", { query, signal: options.signal });
  }

  /** `GET /items/{id}` — detail of a single item. */
  async getItem<T = Json>(
    id: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/items/{id}", { pathParams: { id }, query, signal: options.signal });
  }

  /** `GET /items/{id}/children` — pageable children of an item. */
  async getItemChildren<T = Json>(
    id: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/items/{id}/children", { pathParams: { id }, query, signal: options.signal });
  }

  /** `GET /page` — a fully resolved presentation page. */
  async getPage<T = Json>(path: string, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/page", { query: { path, ...query }, signal: options.signal });
  }

  /** `GET /lists` — resolve several item lists in one request. */
  async getLists<T = Json>(
    ids: readonly string[],
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/lists", { query: { ids, ...query }, signal: options.signal });
  }

  /** `GET /lists/{id}` — one page of items from an item list. */
  async getList<T = Json>(
    id: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/lists/{id}", { pathParams: { id }, query, signal: options.signal });
  }

  /** `GET /search` — search the catalogue of items and people. */
  async search<T = Json>(
    term: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/search", { query: { term, ...query }, signal: options.signal });
  }

  /** `GET /schedules` — channel schedules for an hour window. */
  async getSchedules<T = Json>(
    query: Record<string, QueryValue>,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", "/schedules", { query, signal: options.signal });
  }

  /** `POST /authorization` — request account level access tokens. */
  async getAccountToken<T = Json>(body: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/authorization", { body, signal: options.signal });
  }

  /** `POST /authorization/refresh` — refresh a refreshable access token. */
  async refreshToken<T = Json>(body: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/authorization/refresh", { body, signal: options.signal });
  }

  /** `POST /register` — register a new account and receive access tokens. */
  async register<T = Json>(body: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/register", { body, signal: options.signal });
  }

  private async request<T>(method: string, path: string, options: CallOptions): Promise<T> {
    const resolved = this.resolvePath(path, options.pathParams ?? {});
    const url = this.buildUrl(resolved, options.query);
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
        if (this.token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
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

  private resolvePath(path: string, params: Record<string, string | number>): string {
    return path.replace(PATH_PARAM, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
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
