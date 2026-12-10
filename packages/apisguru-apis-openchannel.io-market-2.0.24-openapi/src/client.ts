/**
 * Zero-dependency TypeScript SDK for the OpenChannel Market API
 * (`apisguru-apis-openchannel.io-market-2.0.24-openapi`).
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
  { method: "GET", path: "/apps", operationId: "get_apps" },
  { method: "POST", path: "/apps", operationId: "post_apps" },
  { method: "GET", path: "/apps/bySafeName/{safeName}", operationId: "get_apps_bySafeName_safeName" },
  { method: "GET", path: "/apps/textSearch", operationId: "get_apps_textSearch" },
  { method: "GET", path: "/apps/versions", operationId: "get_apps_versions" },
  { method: "DELETE", path: "/apps/{appId}", operationId: "delete_apps_appId" },
  { method: "GET", path: "/apps/{appId}", operationId: "get_apps_appId" },
  { method: "POST", path: "/apps/{appId}/live", operationId: "post_apps_appId_live" },
  { method: "POST", path: "/apps/{appId}/publish", operationId: "post_apps_appId_publish" },
  { method: "DELETE", path: "/apps/{appId}/versions/{version}", operationId: "delete_apps_appId_versions_version" },
  { method: "GET", path: "/apps/{appId}/versions/{version}", operationId: "get_apps_appId_versions_version" },
  { method: "PATCH", path: "/apps/{appId}/versions/{version}", operationId: "patch_apps_appId_versions_version" },
  { method: "POST", path: "/apps/{appId}/versions/{version}", operationId: "post_apps_appId_versions_version" },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{version}/status",
    operationId: "post_apps_appId_versions_version_status",
  },
  {
    method: "POST",
    path: "/custom-gateway/payment/{ownershipId}",
    operationId: "post_custom_gateway_payment_ownershipId",
  },
  {
    method: "POST",
    path: "/custom-gateway/refund/{ownershipId}",
    operationId: "post_custom_gateway_refund_ownershipId",
  },
  { method: "GET", path: "/developerAccounts", operationId: "get_developerAccounts" },
  {
    method: "DELETE",
    path: "/developerAccounts/{developerAccountId}",
    operationId: "delete_developerAccounts_developerAccountId",
  },
  {
    method: "GET",
    path: "/developerAccounts/{developerAccountId}",
    operationId: "get_developerAccounts_developerAccountId",
  },
  {
    method: "PATCH",
    path: "/developerAccounts/{developerAccountId}",
    operationId: "patch_developerAccounts_developerAccountId",
  },
  {
    method: "POST",
    path: "/developerAccounts/{developerAccountId}",
    operationId: "post_developerAccounts_developerAccountId",
  },
  { method: "GET", path: "/developers", operationId: "get_developers" },
  { method: "DELETE", path: "/developers/{developerId}", operationId: "delete_developers_developerId" },
  { method: "GET", path: "/developers/{developerId}", operationId: "get_developers_developerId" },
  { method: "PATCH", path: "/developers/{developerId}", operationId: "patch_developers_developerId" },
  { method: "POST", path: "/developers/{developerId}", operationId: "post_developers_developerId" },
  { method: "GET", path: "/events/{eventId}", operationId: "get_events_eventId" },
  { method: "GET", path: "/files", operationId: "get_files" },
  { method: "POST", path: "/files", operationId: "post_files" },
  { method: "GET", path: "/files/byIdOrUrl", operationId: "get_files_byIdOrUrl" },
  { method: "GET", path: "/files/download", operationId: "get_files_download" },
  { method: "POST", path: "/files/url", operationId: "post_files_url" },
  { method: "GET", path: "/markets/this", operationId: "get_markets_this" },
  { method: "GET", path: "/ownership", operationId: "get_ownership" },
  { method: "POST", path: "/ownership/install", operationId: "post_ownership_install" },
  {
    method: "POST",
    path: "/ownership/uninstall/{ownershipId}",
    operationId: "post_ownership_uninstall_ownershipId",
  },
  { method: "GET", path: "/ownership/{ownershipId}", operationId: "get_ownership_ownershipId" },
  { method: "PATCH", path: "/ownership/{ownershipId}", operationId: "patch_ownership_ownershipId" },
  { method: "POST", path: "/ownership/{ownershipId}", operationId: "post_ownership_ownershipId" },
  { method: "DELETE", path: "/permission/apps/{appId}", operationId: "delete_permission_apps_appId" },
  { method: "GET", path: "/permission/apps/{appId}", operationId: "get_permission_apps_appId" },
  { method: "POST", path: "/permission/apps/{appId}", operationId: "post_permission_apps_appId" },
  { method: "GET", path: "/reviews", operationId: "get_reviews" },
  { method: "POST", path: "/reviews", operationId: "post_reviews" },
  { method: "DELETE", path: "/reviews/{reviewId}", operationId: "delete_reviews_reviewId" },
  { method: "GET", path: "/reviews/{reviewId}", operationId: "get_reviews_reviewId" },
  { method: "PATCH", path: "/reviews/{reviewId}", operationId: "patch_reviews_reviewId" },
  { method: "POST", path: "/reviews/{reviewId}", operationId: "post_reviews_reviewId" },
  { method: "POST", path: "/stats/increment/{field}", operationId: "post_stats_increment_field" },
  { method: "GET", path: "/stats/series/{period}/{fields}", operationId: "get_stats_series_period_fields" },
  { method: "GET", path: "/stats/total", operationId: "get_stats_total" },
  {
    method: "GET",
    path: "/stripe-gateway/developer/{developerId}/accounts",
    operationId: "get_stripe_gateway_developer_developerId_accounts",
  },
  {
    method: "POST",
    path: "/stripe-gateway/developer/{developerId}/accounts",
    operationId: "post_stripe_gateway_developer_developerId_accounts",
  },
  {
    method: "DELETE",
    path: "/stripe-gateway/developer/{developerId}/accounts/{stripeId}",
    operationId: "delete_stripe_gateway_developer_developerId_accounts_stripeId",
  },
  {
    method: "GET",
    path: "/stripe-gateway/user/{userId}/cards",
    operationId: "get_stripe_gateway_user_userId_cards",
  },
  {
    method: "POST",
    path: "/stripe-gateway/user/{userId}/cards",
    operationId: "post_stripe_gateway_user_userId_cards",
  },
  {
    method: "DELETE",
    path: "/stripe-gateway/user/{userId}/cards/{cardId}",
    operationId: "delete_stripe_gateway_user_userId_cards_cardId",
  },
  {
    method: "POST",
    path: "/stripe-gateway/user/{userId}/cards/{cardId}",
    operationId: "post_stripe_gateway_user_userId_cards_cardId",
  },
  { method: "GET", path: "/transactions", operationId: "get_transactions" },
  { method: "DELETE", path: "/transactions/{transactionId}", operationId: "delete_transactions_transactionId" },
  { method: "GET", path: "/transactions/{transactionId}", operationId: "get_transactions_transactionId" },
  { method: "POST", path: "/transactions/{transactionId}", operationId: "post_transactions_transactionId" },
  { method: "GET", path: "/userAccounts", operationId: "get_userAccounts" },
  { method: "DELETE", path: "/userAccounts/{userAccountId}", operationId: "delete_userAccounts_userAccountId" },
  { method: "GET", path: "/userAccounts/{userAccountId}", operationId: "get_userAccounts_userAccountId" },
  { method: "PATCH", path: "/userAccounts/{userAccountId}", operationId: "patch_userAccounts_userAccountId" },
  { method: "POST", path: "/userAccounts/{userAccountId}", operationId: "post_userAccounts_userAccountId" },
  { method: "GET", path: "/users", operationId: "get_users" },
  { method: "DELETE", path: "/users/{userId}", operationId: "delete_users_userId" },
  { method: "GET", path: "/users/{userId}", operationId: "get_users_userId" },
  { method: "PATCH", path: "/users/{userId}", operationId: "patch_users_userId" },
  { method: "POST", path: "/users/{userId}", operationId: "post_users_userId" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters keyed by OpenAPI parameter name. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number>;

/** JSON object shape shared by every response payload. */
export type JsonObject = Record<string, unknown>;

/** A paginated OpenChannel result set (`{ count, list, pageNumber, pages }`). */
export interface JsonPage {
  count?: number;
  list?: JsonObject[];
  pageNumber?: number;
  pages?: number;
}

/** Nested `[timestamp, value]` pairs returned by the statistics series endpoint. */
export type StatSeries = Array<[number, number]>;

/** Signed URL returned by the private file download endpoint. */
export interface FileDownload {
  url?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** HTTP basic-auth user (the OpenChannel market key). */
  username?: string;
  /** HTTP basic-auth password. */
  password?: string;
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
  signal?: AbortSignal;
}

/** Shared pagination and filtering parameters of list operations. */
export interface ListParams {
  query?: string;
  sort?: string;
  pageNumber?: number;
  limit?: number;
}

/** Mutable fields shared by developer and user records. */
export interface DeveloperFields {
  type?: string;
  email?: string;
  username?: string;
  name?: string;
  customData?: string;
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

const DEFAULT_BASE_URL = "https://market.openchannel.io/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || String(value).length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function compactQuery(params: object): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Typed client for the OpenChannel Market API.
 *
 * @example
 * const client = new OrchidClient({ username: marketKey, password: "" });
 * const market = await client.getMarket();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const user = options.username;
    const secret = options.password ?? "";
    this.authorization = user === undefined ? undefined : `Basic ${btoa(`${user}:${secret}`)}`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryParams = {}): URL {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any OpenAPI operation by method, path template and parameters. */
  call<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams = {},
    query: object = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(method, pathTemplate, pathParams, query, options);
  }

  /** `GET /apps` — paginated list of APPROVED or SUSPENDED apps. */
  getApps(
    params: {
      query?: string;
      sort?: string;
      pageNumber?: number;
      limit?: number;
      userId?: string;
      isOwner?: boolean;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/apps", {}, params, options);
  }

  /** `POST /apps` — adds a new app for a developer. */
  createApp(
    params: {
      developerId: string;
      name: string;
      type?: string;
      model?: string;
      customData?: string;
      attributes?: string;
      restrict?: string;
      allow?: string;
      access?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/apps", {}, params, options);
  }

  /** `GET /apps/bySafeName/{safeName}` — a single app by its URL-safe alias. */
  getAppBySafeName(
    safeName: string,
    params: { userId?: string; trackViews?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/apps/bySafeName/{safeName}", { safeName }, params, options);
  }

  /** `GET /apps/textSearch` — full text search across app fields. */
  searchApps(
    params: {
      text: string;
      fields: string;
      query?: string;
      pageNumber?: number;
      limit?: number;
      userId?: string;
      isOwned?: boolean;
    },
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/apps/textSearch", {}, params, options);
  }

  /** `GET /apps/versions` — app versions owned by a developer. */
  listAppVersions(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number; developerId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/apps/versions", {}, params, options);
  }

  /** `DELETE /apps/{appId}` — removes an app and all of its versions. */
  removeApp(appId: string, developerId: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/apps/{appId}", { appId }, { developerId }, options);
  }

  /** `GET /apps/{appId}` — a single APPROVED or SUSPENDED app. */
  getApp(
    appId: string,
    params: { userId?: string; trackViews?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/apps/{appId}", { appId }, params, options);
  }

  /** `POST /apps/{appId}/live` — switches the live app to an approved version. */
  setLiveAppVersion(
    appId: string,
    params: { developerId: string; version: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", "/apps/{appId}/live", { appId }, params, options);
  }

  /** `POST /apps/{appId}/publish` — publishes the working app version. */
  publishApp(
    appId: string,
    params: { developerId: string; version: number; autoApprove?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", "/apps/{appId}/publish", { appId }, params, options);
  }

  /** `DELETE /apps/{appId}/versions/{version}` — removes one app version. */
  removeAppVersion(
    appId: string,
    version: string,
    developerId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", "/apps/{appId}/versions/{version}", { appId, version }, { developerId }, options);
  }

  /** `GET /apps/{appId}/versions/{version}` — a single app version. */
  getAppVersion(
    appId: string,
    version: number,
    params: { developerId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/apps/{appId}/versions/{version}", { appId, version }, params, options);
  }

  /** `PATCH /apps/{appId}/versions/{version}` — relative update of an app version. */
  patchAppVersion(
    appId: string,
    version: string,
    params: {
      developerId: string;
      name?: string;
      type?: string;
      model?: string;
      customData?: string;
      attributes?: string;
      restrict?: string;
      allow?: string;
      access?: string;
      approvalRequired?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", "/apps/{appId}/versions/{version}", { appId, version }, params, options);
  }

  /** `POST /apps/{appId}/versions/{version}` — absolute update of an app version. */
  replaceAppVersion(
    appId: string,
    version: string,
    params: {
      developerId: string;
      name?: string;
      type?: string;
      model?: string;
      customData?: string;
      attributes?: string;
      restrict?: string;
      allow?: string;
      access?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/apps/{appId}/versions/{version}", { appId, version }, params, options);
  }

  /** `POST /apps/{appId}/versions/{version}/status` — changes an app version status. */
  setAppVersionStatus(
    appId: string,
    version: number,
    params: {
      developerId?: string;
      status?: "inReview" | "approved" | "suspended" | "rejected";
      modifiedBy?: "developer" | "administrator";
      reason?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", "/apps/{appId}/versions/{version}/status", { appId, version }, params, options);
  }

  /** `POST /custom-gateway/payment/{ownershipId}` — records a payment. */
  addPayment(
    ownershipId: string,
    params: {
      amount: number;
      date?: number;
      feeAmount?: number;
      marketplaceAmount?: number;
      developerAmount?: number;
      customData?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/custom-gateway/payment/{ownershipId}", { ownershipId }, params, options);
  }

  /** `POST /custom-gateway/refund/{ownershipId}` — records a refund. */
  addRefund(
    ownershipId: string,
    params: {
      amount: number;
      date?: number;
      feeAmount?: number;
      marketplaceAmount?: number;
      developerAmount?: number;
      customData?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/custom-gateway/refund/{ownershipId}", { ownershipId }, params, options);
  }

  /** `GET /developerAccounts` — paginated list of developer accounts. */
  listDeveloperAccounts(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/developerAccounts", {}, params, options);
  }

  /** `DELETE /developerAccounts/{developerAccountId}` — removes a developer account. */
  removeDeveloperAccount(developerAccountId: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/developerAccounts/{developerAccountId}", { developerAccountId }, {}, options);
  }

  /** `GET /developerAccounts/{developerAccountId}` — a single developer account. */
  getDeveloperAccount(developerAccountId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/developerAccounts/{developerAccountId}", { developerAccountId }, {}, options);
  }

  /** `PATCH /developerAccounts/{developerAccountId}` — updates developer account fields. */
  patchDeveloperAccount(
    developerAccountId: string,
    params: { developerId: string; email?: string; name?: string; customData?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PATCH",
      "/developerAccounts/{developerAccountId}",
      { developerAccountId },
      params,
      options
    );
  }

  /** `POST /developerAccounts/{developerAccountId}` — upserts a developer account. */
  upsertDeveloperAccount(
    developerAccountId: string,
    params: { developerId: string; email?: string; name?: string; customData?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/developerAccounts/{developerAccountId}",
      { developerAccountId },
      params,
      options
    );
  }

  /** `GET /developers` — paginated list of developers. */
  listDevelopers(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/developers", {}, params, options);
  }

  /** `DELETE /developers/{developerId}` — removes a developer. */
  removeDeveloper(developerId: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/developers/{developerId}", { developerId }, {}, options);
  }

  /** `GET /developers/{developerId}` — a single developer. */
  getDeveloper(developerId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/developers/{developerId}", { developerId }, {}, options);
  }

  /** `PATCH /developers/{developerId}` — updates developer fields. */
  patchDeveloper(developerId: string, params: DeveloperFields = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PATCH", "/developers/{developerId}", { developerId }, params, options);
  }

  /** `POST /developers/{developerId}` — upserts a developer. */
  upsertDeveloper(developerId: string, params: DeveloperFields = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/developers/{developerId}", { developerId }, params, options);
  }

  /** `GET /events/{eventId}` — a single marketplace event. */
  getEvent(eventId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/events/{eventId}", { eventId }, {}, options);
  }

  /** `GET /files` — paginated list of files. */
  listFiles(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/files", {}, params, options);
  }

  /** `POST /files` — uploads a file as multipart form data. */
  uploadFile(
    file: Blob,
    params: { isPrivate?: boolean; hash?: string; fileName?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const form = new FormData();
    form.append("file", file, params.fileName ?? "upload.bin");
    return this.request("POST", "/files", {}, { isPrivate: params.isPrivate, hash: params.hash }, options, form);
  }

  /** `GET /files/byIdOrUrl` — details of a file by id or URL. */
  getFileByIdOrUrl(fileIdOrUrl: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/files/byIdOrUrl", {}, { fileIdOrUrl }, options);
  }

  /** `GET /files/download` — signed URL for a private file. */
  getFileDownloadUrl(
    fileId: string,
    params: { validSeconds?: number } = {},
    options: RequestOptions = {}
  ): Promise<FileDownload> {
    return this.request("GET", "/files/download", {}, { fileId, validSeconds: params.validSeconds }, options);
  }

  /** `POST /files/url` — uploads a file from a remote URL. */
  uploadFileFromUrl(params: { url: string; isPrivate?: boolean }, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/files/url", {}, params, options);
  }

  /** `GET /markets/this` — the current marketplace. */
  getMarket(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/markets/this", {}, {}, options);
  }

  /** `GET /ownership` — paginated list of app licenses. */
  listOwnership(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/ownership", {}, params, options);
  }

  /** `POST /ownership/install` — acquires an app license for a user. */
  installApp(
    params: { appId: string; userId: string; modelId?: string; model?: string; customData?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/ownership/install", {}, params, options);
  }

  /** `POST /ownership/uninstall/{ownershipId}` — uninstalls an app license. */
  uninstallApp(
    ownershipId: string,
    params: { userId: string; cancelOwnership?: boolean; customData?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/ownership/uninstall/{ownershipId}", { ownershipId }, params, options);
  }

  /** `GET /ownership/{ownershipId}` — a single ownership record. */
  getOwnership(ownershipId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/ownership/{ownershipId}", { ownershipId }, {}, options);
  }

  /** `PATCH /ownership/{ownershipId}` — updates ownership fields. */
  patchOwnership(
    ownershipId: string,
    params: { customData?: string; expires?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", "/ownership/{ownershipId}", { ownershipId }, params, options);
  }

  /** `POST /ownership/{ownershipId}` — replaces an ownership record. */
  updateOwnership(
    ownershipId: string,
    params: { customData?: string; expires?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/ownership/{ownershipId}", { ownershipId }, params, options);
  }

  /** `DELETE /permission/apps/{appId}` — removes an app data-access permission. */
  removeAppPermission(appId: string, userId: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/permission/apps/{appId}", { appId }, { userId }, options);
  }

  /** `GET /permission/apps/{appId}` — reads an app data-access permission. */
  getAppPermission(appId: string, userId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/permission/apps/{appId}", { appId }, { userId }, options);
  }

  /** `POST /permission/apps/{appId}` — grants an app data-access permission. */
  addAppPermission(
    appId: string,
    params: { userId: string; date?: number; ip?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/permission/apps/{appId}", { appId }, params, options);
  }

  /** `GET /reviews` — paginated list of reviews. */
  listReviews(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/reviews", {}, params, options);
  }

  /** `POST /reviews` — posts a review from a user. */
  createReview(
    params: {
      appId: string;
      userId: string;
      userAccountId?: string;
      headline: string;
      rating: number;
      description: string;
      type?: string;
      mustOwnApp?: boolean;
      autoApprove?: boolean;
      customData?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/reviews", {}, params, options);
  }

  /** `DELETE /reviews/{reviewId}` — removes a review. */
  removeReview(
    reviewId: string,
    params: { userId: string; userAccountId?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", "/reviews/{reviewId}", { reviewId }, params, options);
  }

  /** `GET /reviews/{reviewId}` — a single review. */
  getReview(reviewId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/reviews/{reviewId}", { reviewId }, {}, options);
  }

  /** `PATCH /reviews/{reviewId}` — relative update of a review. */
  patchReview(
    reviewId: string,
    params: {
      userId: string;
      userAccountId?: string;
      headline?: string;
      rating?: number;
      description?: string;
      customData?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", "/reviews/{reviewId}", { reviewId }, params, options);
  }

  /** `POST /reviews/{reviewId}` — absolute update of a review. */
  updateReview(
    reviewId: string,
    params: {
      userId: string;
      userAccountId: string;
      headline: string;
      rating: number;
      description: string;
      customData?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/reviews/{reviewId}", { reviewId }, params, options);
  }

  /** `POST /stats/increment/{field}` — increments a statistics field. */
  incrementStat(
    field: string,
    params: { appId: string; userId?: string; value?: number; date?: number },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", "/stats/increment/{field}", { field }, params, options);
  }

  /** `GET /stats/series/{period}/{fields}` — timeseries for one or more fields. */
  getStatsSeries(
    period: "day" | "month",
    fields: string,
    params: { start?: number; end?: number; query?: string } = {},
    options: RequestOptions = {}
  ): Promise<StatSeries> {
    return this.request("GET", "/stats/series/{period}/{fields}", { period, fields }, params, options);
  }

  /** `GET /stats/total` — totals for the requested fields. */
  getStatsTotal(
    params: { fields: string; query?: string; start?: number; end?: number },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/stats/total", {}, params, options);
  }

  /** `GET /stripe-gateway/developer/{developerId}/accounts` — connected Stripe accounts. */
  getDeveloperStripeAccounts(developerId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/stripe-gateway/developer/{developerId}/accounts", { developerId }, {}, options);
  }

  /** `POST /stripe-gateway/developer/{developerId}/accounts` — Stripe connect URL. */
  createDeveloperStripeAccountLink(
    developerId: string,
    redirectUrl: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/stripe-gateway/developer/{developerId}/accounts",
      { developerId },
      { redirectUrl },
      options
    );
  }

  /** `DELETE /stripe-gateway/developer/{developerId}/accounts/{stripeId}` — disconnects Stripe. */
  disconnectDeveloperStripeAccount(
    developerId: string,
    stripeId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "/stripe-gateway/developer/{developerId}/accounts/{stripeId}",
      { developerId, stripeId },
      {},
      options
    );
  }

  /** `GET /stripe-gateway/user/{userId}/cards` — credit cards of a user. */
  getUserCards(userId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/stripe-gateway/user/{userId}/cards", { userId }, {}, options);
  }

  /** `POST /stripe-gateway/user/{userId}/cards` — adds a credit card for a user. */
  addUserCard(
    userId: string,
    params: { token: string; isDefault?: boolean },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/stripe-gateway/user/{userId}/cards", { userId }, params, options);
  }

  /** `DELETE /stripe-gateway/user/{userId}/cards/{cardId}` — removes a credit card. */
  removeUserCard(userId: string, cardId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/stripe-gateway/user/{userId}/cards/{cardId}", { userId, cardId }, {}, options);
  }

  /** `POST /stripe-gateway/user/{userId}/cards/{cardId}` — updates a credit card. */
  updateUserCard(
    userId: string,
    cardId: string,
    params: {
      isDefault?: boolean;
      address_city?: string;
      address_country?: string;
      address_line1?: string;
      address_line2?: string;
      address_state?: string;
      address_zip?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/stripe-gateway/user/{userId}/cards/{cardId}", { userId, cardId }, params, options);
  }

  /** `GET /transactions` — paginated list of transactions. */
  listTransactions(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/transactions", {}, params, options);
  }

  /** `DELETE /transactions/{transactionId}` — removes a transaction. */
  removeTransaction(transactionId: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/transactions/{transactionId}", { transactionId }, {}, options);
  }

  /** `GET /transactions/{transactionId}` — reads a transaction. */
  getTransaction(transactionId: string, options: RequestOptions = {}): Promise<void> {
    return this.request("GET", "/transactions/{transactionId}", { transactionId }, {}, options);
  }

  /** `POST /transactions/{transactionId}` — updates a transaction. */
  updateTransaction(
    transactionId: string,
    params: { customData?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/transactions/{transactionId}", { transactionId }, params, options);
  }

  /** `GET /userAccounts` — paginated list of user accounts. */
  listUserAccounts(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/userAccounts", {}, params, options);
  }

  /** `DELETE /userAccounts/{userAccountId}` — removes a user account. */
  removeUserAccount(userAccountId: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/userAccounts/{userAccountId}", { userAccountId }, {}, options);
  }

  /** `GET /userAccounts/{userAccountId}` — a single user account. */
  getUserAccount(userAccountId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/userAccounts/{userAccountId}", { userAccountId }, {}, options);
  }

  /** `PATCH /userAccounts/{userAccountId}` — updates user account fields. */
  patchUserAccount(
    userAccountId: string,
    params: { userId: string; email?: string; name?: string; customData?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", "/userAccounts/{userAccountId}", { userAccountId }, params, options);
  }

  /** `POST /userAccounts/{userAccountId}` — upserts a user account. */
  upsertUserAccount(
    userAccountId: string,
    params: { userId: string; email?: string; name?: string; customData?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/userAccounts/{userAccountId}", { userAccountId }, params, options);
  }

  /** `GET /users` — paginated list of users. */
  listUsers(
    params: { query?: string; sort?: string; pageNumber?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonPage> {
    return this.request("GET", "/users", {}, params, options);
  }

  /** `DELETE /users/{userId}` — removes a user. */
  removeUser(userId: string, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/users/{userId}", { userId }, {}, options);
  }

  /** `GET /users/{userId}` — a single user. */
  getUser(userId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/users/{userId}", { userId }, {}, options);
  }

  /** `PATCH /users/{userId}` — updates user fields. */
  patchUser(userId: string, params: DeveloperFields = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PATCH", "/users/{userId}", { userId }, params, options);
  }

  /** `POST /users/{userId}` — upserts a user. */
  upsertUser(userId: string, params: DeveloperFields = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/users/{userId}", { userId }, params, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams,
    query: object,
    options: RequestOptions,
    body?: BodyInit
  ): Promise<T> {
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), compactQuery(query));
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        headers.set("Accept", "application/json");
        if (typeof body === "string") {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
