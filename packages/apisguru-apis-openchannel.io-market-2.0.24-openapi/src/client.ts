/**
 * Zero-dependency TypeScript SDK for the OpenChannel Market API
 * (`apisguru-apis-openchannel.io-market-2.0.24-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ValidationError } from "./errors";
import { RETRYABLE_STATUS, retryDelay } from "./retry";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact method codes: one letter per HTTP verb. */
const VERBS = { G: "GET", P: "POST", D: "DELETE", A: "PATCH" } as const;

/** Every OpenAPI path once, prefixed by the verbs it supports. */
const ROUTE_TABLE = `GP /apps
G /apps/bySafeName/{safeName}
G /apps/textSearch
G /apps/versions
DG /apps/{appId}
P /apps/{appId}/live
P /apps/{appId}/publish
DGAP /apps/{appId}/versions/{version}
P /apps/{appId}/versions/{version}/status
P /custom-gateway/payment/{ownershipId}
P /custom-gateway/refund/{ownershipId}
G /developerAccounts
DGAP /developerAccounts/{developerAccountId}
G /developers
DGAP /developers/{developerId}
G /events/{eventId}
GP /files
G /files/byIdOrUrl
G /files/download
P /files/url
G /markets/this
G /ownership
P /ownership/install
P /ownership/uninstall/{ownershipId}
GAP /ownership/{ownershipId}
DGP /permission/apps/{appId}
GP /reviews
DGAP /reviews/{reviewId}
P /stats/increment/{field}
G /stats/series/{period}/{fields}
G /stats/total
GP /stripe-gateway/developer/{developerId}/accounts
D /stripe-gateway/developer/{developerId}/accounts/{stripeId}
GP /stripe-gateway/user/{userId}/cards
DP /stripe-gateway/user/{userId}/cards/{cardId}
G /transactions
DGP /transactions/{transactionId}
G /userAccounts
DGAP /userAccounts/{userAccountId}
G /users
DGAP /users/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.split("\n").flatMap((line) => {
  const [codes, path] = line.split(" ");
  return [...(codes ?? "")].map((code) => {
    const method = VERBS[code as keyof typeof VERBS];
    return { method, path: path ?? "", operationId: `${method.toLowerCase()}_${(path ?? "").slice(1).replace(/[/{}]/g, "_")}` };
  });
});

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

/** Async access-token source; concurrent callers share one in-flight refresh. */
export type TokenProvider = () => Promise<string>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** HTTP basic-auth user (the OpenChannel market key). */
  username?: string;
  /** HTTP basic-auth password. */
  password?: string;
  /** Static bearer token used when no basic-auth credentials are given. */
  token?: string;
  /** Bearer-token refresh callback (single-flight, retried once on 401). */
  getToken?: TokenProvider;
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
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

/** Remove credentials, basic-auth and bearer tokens from any message. */
export function redact(text: string): string {
  return text
    .replace(/(https?:\/\/)[^\s/@]+@/gi, "$1[REDACTED]@")
    .replace(/\b(Basic|Bearer)\s+[A-Za-z0-9+/=._~-]+/gi, "$1 [REDACTED]");
}

function sanitizeHeaderName(value: string): string {
  if (!HEADER_NAME_RE.test(value)) {
    throw new ValidationError("Invalid header name");
  }
  return value;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value) || value.includes("\u0000")) {
    throw new ValidationError("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeCredential(value: string, label: string): string {
  if (CONTROL_CHARS_RE.test(value)) {
    throw new ValidationError(`Invalid control character in ${label}`);
  }
  return value;
}

function sanitizeToken(token: string): string {
  if (token.length === 0 || CONTROL_CHARS_RE.test(token) || /\s/.test(token)) {
    throw new ValidationError("Invalid bearer token");
  }
  return token;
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

/** Reject traversal, encoded separators and control characters in a path segment. */
function assertSafeSegment(key: string, value: string): void {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (CONTROL_CHARS_RE.test(decoded)) {
    throw new ValidationError(`Control characters in path parameter: ${key}`);
  }
  if (decoded.includes("\\")) {
    throw new ValidationError(`Backslash in path parameter: ${key}`);
  }
  if (SCHEME_RE.test(decoded.trim()) || decoded.trim().startsWith("//")) {
    throw new ValidationError(`Absolute URL in path parameter (SSRF blocked): ${key}`);
  }
  if (decoded.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new ValidationError(`Path traversal in path parameter: ${key}`);
  }
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || String(value).length === 0) {
      throw new ValidationError(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    assertSafeSegment(key, raw);
    return encodeURIComponent(raw);
  });
}

function compactQuery(params: object): Record<string, string> {
  const out: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const [key, value] of Object.entries(params)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new ValidationError(`Unsafe query parameter name: ${key}`);
    }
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
  private readonly origin: string;
  private readonly apiRoot: string;
  private readonly authorization: string | undefined;
  private readonly staticToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private refresh: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsedBase = new URL(this.baseUrl);
    this.origin = parsedBase.origin;
    this.apiRoot = parsedBase.pathname.replace(/\/$/, "");
    const user = options.username;
    const secret = options.password ?? "";
    this.authorization =
      user === undefined
        ? undefined
        : `Basic ${btoa(`${sanitizeCredential(user, "username")}:${sanitizeCredential(secret, "password")}`)}`;
    this.staticToken = options.token === undefined ? undefined : sanitizeToken(options.token);
    this.tokenProvider = options.getToken;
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
    if (relative.includes("//") || relative.includes("\\")) {
      throw new ValidationError("Suspicious path (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new ValidationError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new ValidationError("Credentials in URL are not allowed");
    }
    if (url.origin !== this.origin || url.host !== new URL(this.baseUrl).host) {
      throw new ValidationError("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(this.apiRoot)) {
      throw new ValidationError("URL path escapes the API root (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new ValidationError(`Unsafe query parameter name: ${key}`);
      }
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

  /**
   * Resolve the bearer token. A forced refresh invalidates the cached token but
   * still joins the in-flight refresh promise, so N concurrent 401s trigger one
   * call to the token provider (single flight).
   */
  private async currentToken(force: boolean): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.staticToken;
    }
    if (this.refresh === undefined) {
      if (!force && this.cachedToken !== undefined) {
        return this.cachedToken;
      }
      this.cachedToken = undefined;
      this.refresh = this.tokenProvider()
        .then((token) => {
          const valid = sanitizeToken(token);
          this.cachedToken = valid;
          return valid;
        })
        .finally(() => {
          this.refresh = undefined;
        });
    }
    return this.refresh;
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
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        } else {
          const token = await this.currentToken(false);
          if (token !== undefined) {
            headers.set("Authorization", `Bearer ${token}`);
          }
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
        if (response.status === 401 && !refreshed && this.tokenProvider !== undefined) {
          refreshed = true;
          await this.currentToken(true);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs));
          continue;
        }
        const detail = typeof parsed === "string" ? parsed : JSON.stringify(parsed ?? null);
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${pathTemplate}: ${detail}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof ValidationError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? new Error(redact(error.message)) : error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
