/**
 * Zero-dependency TypeScript SDK for the VTEX License Manager API
 * (`apisguru-apis-vtex.local-license-manager-api-1.0-openapi`).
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
  { method: "GET", path: "/api/license-manager/site/pvt/logins/list/paged", operationId: "GetListUsers" },
  { method: "GET", path: "/api/license-manager/site/pvt/roles/list/paged", operationId: "GetListRoles" },
  { method: "POST", path: "/api/license-manager/users", operationId: "CreateUser" },
  { method: "GET", path: "/api/license-manager/users/{userId}", operationId: "GetUser" },
  { method: "GET", path: "/api/license-manager/users/{userId}/roles", operationId: "GetRolesbyUser" },
  { method: "PUT", path: "/api/license-manager/users/{userId}/roles", operationId: "PutRolesinUser" },
  { method: "DELETE", path: "/api/license-manager/users/{userId}/roles/{roleId}", operationId: "RemoveRolefromUser" },
  { method: "GET", path: "/api/vlm/account", operationId: "GetAccount" },
  { method: "GET", path: "/api/vlm/account/stores", operationId: "GetByAccount" },
  { method: "GET", path: "/api/vlm/appkeys", operationId: "Getappkeysfromaccount" },
  { method: "POST", path: "/api/vlm/appkeys", operationId: "Createnewappkey" },
  { method: "PUT", path: "/api/vlm/appkeys/{id}", operationId: "Updateappkey" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token sent as `X-VTEX-API-AppToken`. */
  appToken?: string;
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

/** Paging object returned by the list endpoints. */
export interface Paging {
  readonly page: number;
  readonly pages: number;
  readonly perPage: number;
  readonly total: number;
}

/** Object representing users. */
export interface UserItems {
  readonly accountNames?: readonly string[];
  readonly email?: string;
  readonly id?: string;
  readonly isAdmin?: boolean;
  readonly isBlocked?: boolean;
  readonly isReliable?: boolean;
  readonly name?: string;
  readonly roles?: readonly string[];
}

/** Object representing a product of a role. */
export interface ProductItems {
  readonly categoryId?: string | null;
  readonly categoryName?: string | null;
  readonly consoleUrlMask?: string | null;
  readonly description?: string | null;
  readonly id?: string | null;
  readonly name?: string;
  readonly productResources?: string | null;
  readonly url?: string | null;
  readonly urlConfiguration?: string | null;
  readonly webApiUrlMask?: string | null;
}

/** Object representing roles. */
export interface RoleItems {
  readonly id?: number;
  readonly isAdmin?: boolean;
  readonly logins?: string | null;
  readonly name?: string;
  readonly products?: readonly ProductItems[];
  readonly resources?: string | null;
  readonly roleType?: number;
}

/** Response body for listing all users. */
export interface ListUsersResponse {
  readonly items?: readonly UserItems[];
  readonly paging?: Paging;
}

/** Response body for listing all roles. */
export interface ListRolesResponse {
  readonly items?: readonly RoleItems[];
  readonly paging?: Paging;
}

/** Request body for creating users. */
export interface CreateUserRequest {
  readonly email: string;
  readonly name: string;
}

/** Response body of a successful user creation. */
export interface CreateUserResponse {
  readonly email?: string;
  readonly id?: string;
  readonly name?: string;
}

/** Object representing application keys. */
export interface AppKeyItems {
  readonly appKey?: string;
  readonly appToken?: string | null;
  readonly createdIn?: string;
  readonly id?: string;
  readonly isActive?: boolean;
  readonly isBlocked?: boolean;
  readonly label?: string;
}

/** Object containing summarized information from a store. */
export interface StoreItems {
  readonly hosts?: readonly string[];
  readonly id?: number;
  readonly name?: string;
}

/** Response body for getting all application keys from the account. */
export interface Getappkeysfromaccount {
  readonly appKey?: string;
  readonly createdIn?: string;
  readonly id?: string;
  readonly isActive?: boolean;
  readonly label?: string;
}

/** Request body for creating new application key. */
export interface CreatenewappkeyRequest {
  readonly label: string;
}

/** Response body of a successful call to create an application key. */
export interface CreatenewappkeyResponse {
  readonly appKey: string;
  readonly appToken: string;
  readonly createdIn: string;
  readonly id: string;
  readonly isActive: boolean;
  readonly label: string;
}

/** Request body for activating/deactivating application keys. */
export interface UpdateappkeyRequest {
  readonly isActive: boolean;
}

/** Object representing a License Manager error. */
export interface VLMError {
  readonly Detais?: string | null;
  readonly HttpStatusCode?: number;
  readonly Message?: string;
  readonly VLMErrorCode?: number;
}

/** Object representing products of licenses. */
export interface LicenseProductItems {
  readonly domains?: readonly string[];
  readonly endpoints?: { readonly consoleUrl?: string | null; readonly webApiUrl?: string | null };
  readonly id?: number;
  readonly name?: string;
}

/** Object representing licenses. */
export interface LicenseItems {
  readonly expiration?: string | null;
  readonly id?: number;
  readonly isPurchased?: boolean;
  readonly name?: string;
  readonly products?: readonly LicenseProductItems[];
}

/** Object containing complete information from a store. */
export interface SiteItems {
  readonly LV?: string | null;
  readonly aliases?: readonly string[];
  readonly domains?: readonly string[] | null;
  readonly hosts?: readonly string[];
  readonly id?: number;
  readonly logo?: string | null;
  readonly monetaryUnitId?: number;
  readonly name?: string;
  readonly tradingName?: string;
}

/** Successful response for `GET /api/vlm/account`. */
export interface AccountResponse {
  readonly accountName?: string;
  readonly address?: string | null;
  readonly appKey?: { readonly name?: string | null; readonly token?: string | null };
  readonly appKeys?: readonly AppKeyItems[];
  readonly city?: string | null;
  readonly cnpj?: string | null;
  readonly companyName?: string;
  readonly complement?: string | null;
  readonly contact?: { readonly email?: string; readonly name?: string; readonly phone?: string };
  readonly country?: string | null;
  readonly creationDate?: string;
  readonly defaultUrl?: string | null;
  readonly district?: string | null;
  readonly hasLogo?: boolean;
  readonly haveParentAccount?: boolean;
  readonly hosts?: readonly string[];
  readonly id?: string;
  readonly inactivationDate?: string | null;
  readonly isActive?: boolean;
  readonly isOperating?: boolean;
  readonly licenses?: readonly LicenseItems[];
  readonly logo?: string | null;
  readonly lv?: string | null;
  readonly name?: string;
  readonly number?: string | null;
  readonly operationDate?: string | null;
  readonly parentAccountId?: string | null;
  readonly parentAccountName?: string | null;
  readonly postalCode?: string | null;
  readonly sites?: readonly SiteItems[];
  readonly sponsor?: { readonly email?: string; readonly name?: string; readonly phone?: string };
  readonly state?: string | null;
  readonly telephone?: string;
  readonly tradingName?: string;
}

/** Paging/sorting parameters shared by the paged list endpoints. */
export interface PagedParams {
  /** Number of items in the returned page (default 10). */
  numItems?: number;
  /** Which page from the whole list will be returned (default 1). */
  pageNumber?: number;
  /** Field the list is sorted by. */
  sort?: string;
  /** `ASC` for ascendant order, `DSC` for descendant order. */
  sortType?: string;
  /** Media type of the request body (default `application/json`). */
  contentType?: string;
}

/** Parameters accepted by {@link OrchidClient.getUser}. */
export interface UserParams {
  userId: string;
  contentType?: string;
}

/** Parameters accepted by {@link OrchidClient.removeRoleFromUser}. */
export interface RemoveRoleParams {
  userId: string;
  roleId: string;
  contentType?: string;
}

/** Parameters accepted by {@link OrchidClient.updateAppkey}. */
export interface UpdateAppkeyParams {
  id: string;
  body: UpdateappkeyRequest;
}

/** Parameters accepted by {@link OrchidClient.putRolesInUser}. */
export interface PutRolesParams {
  userId: string;
  roleIds: readonly number[];
}

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_CONTENT_TYPE = "application/json";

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

interface RequestInit2 {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  contentType?: string;
  signal?: AbortSignal;
}

/**
 * Typed client for the VTEX License Manager API.
 *
 * @example
 * const client = new OrchidClient({ appKey, appToken, baseUrl: "https://mystore.vtexcommercestable.com.br" });
 * const users = await client.getListUsers({ pageNumber: 1 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let resolved = path;
    for (const [key, value] of Object.entries(pathParams)) {
      resolved = resolved.split(`{${key}}`).join(encodeURIComponent(String(value)));
    }
    if (resolved.includes("{")) {
      throw new Error(`Missing path parameter for ${path}`);
    }
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** `GET /api/license-manager/site/pvt/logins/list/paged` — paged list of registered users. */
  async getListUsers(params: PagedParams = {}, options: RequestOptions = {}): Promise<ListUsersResponse> {
    return this.request<ListUsersResponse>("GET", "/api/license-manager/site/pvt/logins/list/paged", {
      query: { numItems: params.numItems, pageNumber: params.pageNumber, sort: params.sort, sortType: params.sortType },
      contentType: params.contentType,
      signal: options.signal,
    });
  }

  /** `GET /api/license-manager/site/pvt/roles/list/paged` — paged list of available roles. */
  async getListRoles(params: PagedParams = {}, options: RequestOptions = {}): Promise<ListRolesResponse> {
    return this.request<ListRolesResponse>("GET", "/api/license-manager/site/pvt/roles/list/paged", {
      query: { numItems: params.numItems, pageNumber: params.pageNumber, sort: params.sort, sortType: params.sortType },
      contentType: params.contentType,
      signal: options.signal,
    });
  }

  /** `POST /api/license-manager/users` — create a user from an email and optional name. */
  async createUser(body: CreateUserRequest, options: RequestOptions = {}): Promise<CreateUserResponse> {
    return this.request<CreateUserResponse>("POST", "/api/license-manager/users", {
      body,
      signal: options.signal,
    });
  }

  /** `GET /api/license-manager/users/{userId}` — fetch a single user by id. */
  async getUser(params: UserParams, options: RequestOptions = {}): Promise<CreateUserResponse> {
    return this.request<CreateUserResponse>("GET", "/api/license-manager/users/{userId}", {
      pathParams: { userId: params.userId },
      contentType: params.contentType,
      signal: options.signal,
    });
  }

  /** `GET /api/license-manager/users/{userId}/roles` — roles of a user or application key. */
  async getRolesByUser(params: UserParams, options: RequestOptions = {}): Promise<readonly { id?: number; name?: string }[]> {
    return this.request<readonly { id?: number; name?: string }[]>(
      "GET",
      "/api/license-manager/users/{userId}/roles",
      { pathParams: { userId: params.userId }, contentType: params.contentType, signal: options.signal }
    );
  }

  /** `PUT /api/license-manager/users/{userId}/roles` — add roles to a user or application key. */
  async putRolesInUser(params: PutRolesParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PUT", "/api/license-manager/users/{userId}/roles", {
      pathParams: { userId: params.userId },
      body: params.roleIds,
      signal: options.signal,
    });
  }

  /** `DELETE /api/license-manager/users/{userId}/roles/{roleId}` — remove one role from a user. */
  async removeRoleFromUser(params: RemoveRoleParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/license-manager/users/{userId}/roles/{roleId}", {
      pathParams: { userId: params.userId, roleId: params.roleId },
      contentType: params.contentType,
      signal: options.signal,
    });
  }

  /** `GET /api/vlm/account` — account details, stores, licenses and application keys. */
  async getAccount(options: RequestOptions = {}): Promise<AccountResponse> {
    return this.request<AccountResponse>("GET", "/api/vlm/account", { signal: options.signal });
  }

  /** `GET /api/vlm/account/stores` — stores and their hosts. */
  async getByAccount(options: RequestOptions = {}): Promise<readonly StoreItems[]> {
    return this.request<readonly StoreItems[]>("GET", "/api/vlm/account/stores", { signal: options.signal });
  }

  /** `GET /api/vlm/appkeys` — all application keys of the account. */
  async getAppKeysFromAccount(options: RequestOptions = {}): Promise<readonly Getappkeysfromaccount[]> {
    return this.request<readonly Getappkeysfromaccount[]>("GET", "/api/vlm/appkeys", { signal: options.signal });
  }

  /** `POST /api/vlm/appkeys` — create a new `appKey`/`appToken` pair. */
  async createNewAppKey(
    body: CreatenewappkeyRequest,
    options: RequestOptions = {}
  ): Promise<CreatenewappkeyResponse> {
    return this.request<CreatenewappkeyResponse>("POST", "/api/vlm/appkeys", {
      body,
      signal: options.signal,
    });
  }

  /** `PUT /api/vlm/appkeys/{id}` — activate or deactivate an `appKey` by id. */
  async updateAppkey(params: UpdateAppkeyParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PUT", "/api/vlm/appkeys/{id}", {
      pathParams: { id: params.id },
      body: params.body,
      signal: options.signal,
    });
  }

  private async request<T>(method: string, path: string, init: RequestInit2): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    const hasBody = init.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.appKey !== undefined) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken !== undefined) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }
        if (hasBody || init.contentType !== undefined) {
          headers.set("Content-Type", sanitizeHeaderValue(init.contentType ?? DEFAULT_CONTENT_TYPE));
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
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
