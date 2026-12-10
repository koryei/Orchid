/**
 * Zero-dependency TypeScript SDK for the Azure API Management Users REST API
 * (Microsoft.ApiManagement/service/users, api-version 2017-03-01).
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

export interface ErrorBodyContract {
  code?: string;
  message?: string;
  details?: ErrorFieldContract[];
}

export interface UserIdentityContract {
  id?: string;
  provider?: string;
}

export type UserState = "active" | "blocked" | "pending" | "deleted";

export interface UserEntityBaseParameters {
  identities?: UserIdentityContract[];
  note?: string;
  state?: UserState;
}

export interface GroupContractProperties {
  builtIn?: boolean;
  description?: string;
  displayName: string;
  externalId?: string;
  type?: "custom" | "system" | "external";
}

export interface GroupContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: GroupContractProperties;
}

export interface UserContractProperties extends UserEntityBaseParameters {
  email?: string;
  firstName?: string;
  groups?: GroupContract[];
  lastName?: string;
  registrationDate?: string;
}

export interface UserContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: UserContractProperties;
}

export interface UserCollection {
  nextLink?: string;
  value?: UserContract[];
}

export interface UserIdentityCollection {
  count?: number;
  nextLink?: string;
  value?: UserIdentityContract[];
}

export interface GenerateSsoUrlResult {
  value?: string;
}

export interface UserTokenResult {
  value?: string;
}

export interface UserCreateParameterProperties extends UserEntityBaseParameters {
  confirmation?: "signup" | "invite";
  email: string;
  firstName: string;
  lastName: string;
  password?: string;
}

export interface UserCreateParameters {
  properties?: UserCreateParameterProperties;
}

export interface UserUpdateParametersProperties extends UserEntityBaseParameters {
  email?: string;
  firstName?: string;
  lastName?: string;
  password?: string;
}

export interface UserUpdateParameters {
  properties?: UserUpdateParametersProperties;
}

export interface UserTokenParameters {
  expiry: string;
  keyType: "primary" | "secondary";
}

export interface SubscriptionContractProperties {
  createdDate?: string;
  displayName?: string;
  endDate?: string;
  expirationDate?: string;
  notificationDate?: string;
  primaryKey?: string;
  productId?: string;
  secondaryKey?: string;
  startDate?: string;
  state?: "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";
  stateComment?: string;
  userId?: string;
}

export interface SubscriptionContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: SubscriptionContractProperties;
}

export interface SubscriptionCollection {
  nextLink?: string;
  value?: SubscriptionContract[];
}

export interface GroupCollection {
  nextLink?: string;
  value?: GroupContract[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface UserScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface UserScopeWithId extends UserScope {
  uid: string;
}

export interface ListOptions {
  filter?: string;
  top?: number;
  skip?: number;
}

export type ListUsersParams = UserScope & ListOptions;
export type ListUserGroupsParams = UserScopeWithId & ListOptions;
export type ListUserSubscriptionsParams = UserScopeWithId & ListOptions;

export interface CreateOrUpdateUserParams extends UserScopeWithId {
  body: UserCreateParameters;
}

export interface UpdateUserParams extends UserScopeWithId {
  ifMatch: string;
  body: UserUpdateParameters;
}

export interface DeleteUserParams extends UserScopeWithId {
  ifMatch: string;
  deleteSubscriptions?: boolean;
}

export interface GetSharedAccessTokenParams extends UserScopeWithId {
  body: UserTokenParameters;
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

const USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER_PATH = `${USERS_PATH}/{uid}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: USERS_PATH, operationId: "User_ListByService" },
  { method: "DELETE", path: USER_PATH, operationId: "User_Delete" },
  { method: "GET", path: USER_PATH, operationId: "User_Get" },
  { method: "HEAD", path: USER_PATH, operationId: "User_GetEntityTag" },
  { method: "PATCH", path: USER_PATH, operationId: "User_Update" },
  { method: "PUT", path: USER_PATH, operationId: "User_CreateOrUpdate" },
  { method: "POST", path: `${USER_PATH}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USER_PATH}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USER_PATH}/identities`, operationId: "UserIdentities_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions`, operationId: "UserSubscription_List" },
  { method: "POST", path: `${USER_PATH}/token`, operationId: "User_GetSharedAccessToken" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function headerSafe(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${name} header value`);
  }
  return value;
}

function scopeParams(scope: UserScope, uid?: string): Record<string, string> {
  const params: Record<string, string> = {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    serviceName: requireValue("serviceName", scope.serviceName),
  };
  if (uid !== undefined) {
    params.uid = requireValue("uid", uid);
  }
  return params;
}

type QueryValue = string | number | boolean | undefined;
type Query = Record<string, QueryValue>;

function listQuery(options: ListOptions): Query {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface SendOptions {
  body?: unknown;
  headers?: Record<string, string>;
}

interface RawResult<T> {
  data: T;
  etag: string | null;
}

type AttemptResult<T> =
  | { kind: "ok"; data: T; etag: string | null }
  | { kind: "retry"; wait: number; error: ApiError }
  | { kind: "fail"; error: ApiError };

export class ApiManagementUsersClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Query): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private buildHeaders(extra: Record<string, string> | undefined, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...(extra ?? {}) })) {
      headers.set(key, headerSafe(key, value));
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async attempt<T>(
    url: string,
    method: string,
    headers: Headers,
    payload: string | undefined
  ): Promise<AttemptResult<T>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (payload !== undefined) {
        init.body = payload;
      }
      const response = await this.fetchFn(url, init);
      const etag = response.headers.get("ETag");
      const text = await response.text();
      let parsed: unknown;
      if (text.length > 0) {
        try {
          parsed = JSON.parse(text);
        } catch {
          if (response.ok) {
            return {
              kind: "fail",
              error: new ApiError(`Malformed JSON response (${response.status})`, response.status, text),
            };
          }
          parsed = text;
        }
      }
      if (response.ok) {
        return { kind: "ok", data: parsed as T, etag };
      }
      const error = new ApiError(`HTTP ${response.status}`, response.status, parsed);
      const retryable =
        response.status === 429 ||
        response.status === 502 ||
        response.status === 503 ||
        response.status === 504;
      if (!retryable) {
        return { kind: "fail", error };
      }
      const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
      return { kind: "retry", wait: retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : -1, error };
    } finally {
      clearTimeout(timer);
    }
  }

  private async send<T>(
    method: string,
    path: string,
    query: Query,
    options: SendOptions = {}
  ): Promise<RawResult<T>> {
    const url = this.buildUrl(path, query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: ApiError | undefined;

    for (let attemptIndex = 0; attemptIndex <= this.maxRetries; attemptIndex++) {
      const headers = this.buildHeaders(options.headers, payload !== undefined);
      let result: AttemptResult<T>;
      try {
        result = await this.attempt<T>(url, method, headers, payload);
      } catch (error) {
        if (attemptIndex >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attemptIndex + 1));
        continue;
      }
      if (result.kind === "ok") {
        return { data: result.data, etag: result.etag };
      }
      if (result.kind === "fail") {
        throw result.error;
      }
      lastError = result.error;
      if (attemptIndex >= this.maxRetries) {
        break;
      }
      await delay(result.wait >= 0 ? result.wait : this.baseDelayMs * (attemptIndex + 1));
    }
    throw lastError ?? new ApiError("Request failed", 0, undefined);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Query,
    options: SendOptions = {}
  ): Promise<T> {
    const result = await this.send<T>(method, path, query, options);
    return result.data;
  }

  /** Lists a collection of registered users in the specified service instance. */
  async listUsers(params: ListUsersParams): Promise<UserCollection> {
    return this.request<UserCollection>("GET", buildPath(USERS_PATH, scopeParams(params)), listQuery(params));
  }

  /** Deletes the specified user. Requires the entity state version via If-Match. */
  async deleteUser(params: DeleteUserParams): Promise<void> {
    const ifMatch = requireValue("If-Match", params.ifMatch);
    const query: Query = { deleteSubscriptions: params.deleteSubscriptions };
    await this.request<undefined>("DELETE", buildPath(USER_PATH, scopeParams(params, params.uid)), query, {
      headers: { "If-Match": ifMatch },
    });
  }

  /** Gets the details of the user specified by its identifier. */
  async getUser(params: UserScopeWithId): Promise<UserContract> {
    return this.request<UserContract>("GET", buildPath(USER_PATH, scopeParams(params, params.uid)), {});
  }

  /** Gets the entity state (Etag) version of the user specified by its identifier. */
  async getUserEntityTag(params: UserScopeWithId): Promise<{ etag: string | null }> {
    const result = await this.send<undefined>(
      "HEAD",
      buildPath(USER_PATH, scopeParams(params, params.uid)),
      {}
    );
    return { etag: result.etag };
  }

  /** Updates the details of the user specified by its identifier. */
  async updateUser(params: UpdateUserParams): Promise<void> {
    const ifMatch = requireValue("If-Match", params.ifMatch);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.request<undefined>("PATCH", buildPath(USER_PATH, scopeParams(params, params.uid)), {}, {
      body: params.body,
      headers: { "If-Match": ifMatch },
    });
  }

  /** Creates or updates a user. */
  async createOrUpdateUser(params: CreateOrUpdateUserParams): Promise<UserContract> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<UserContract>("PUT", buildPath(USER_PATH, scopeParams(params, params.uid)), {}, {
      body: params.body,
    });
  }

  /** Retrieves a redirection URL containing an authentication token for signing a user into the developer portal. */
  async generateSsoUrl(params: UserScopeWithId): Promise<GenerateSsoUrlResult> {
    return this.request<GenerateSsoUrlResult>(
      "POST",
      `${buildPath(USER_PATH, scopeParams(params, params.uid))}/generateSsoUrl`,
      {}
    );
  }

  /** Lists all user groups. */
  async listUserGroups(params: ListUserGroupsParams): Promise<GroupCollection> {
    return this.request<GroupCollection>(
      "GET",
      `${buildPath(USER_PATH, scopeParams(params, params.uid))}/groups`,
      listQuery(params)
    );
  }

  /** Lists all user identities. */
  async listUserIdentities(params: UserScopeWithId): Promise<UserIdentityCollection> {
    return this.request<UserIdentityCollection>(
      "GET",
      `${buildPath(USER_PATH, scopeParams(params, params.uid))}/identities`,
      {}
    );
  }

  /** Lists the collection of subscriptions of the specified user. */
  async listUserSubscriptions(params: ListUserSubscriptionsParams): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>(
      "GET",
      `${buildPath(USER_PATH, scopeParams(params, params.uid))}/subscriptions`,
      listQuery(params)
    );
  }

  /** Gets the Shared Access Authorization Token for the user. */
  async getSharedAccessToken(params: GetSharedAccessTokenParams): Promise<UserTokenResult> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<UserTokenResult>(
      "POST",
      `${buildPath(USER_PATH, scopeParams(params, params.uid))}/token`,
      {},
      { body: params.body }
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementUsersClient {
  return new ApiManagementUsersClient(options);
}
