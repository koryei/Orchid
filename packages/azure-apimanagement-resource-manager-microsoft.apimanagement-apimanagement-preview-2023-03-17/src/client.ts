/**
 * Zero-dependency TypeScript SDK for the Azure API Management (User) REST API,
 * version 2023-03-01-preview.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `Headers`, `AbortController`)
 * so the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = { readonly [key: string]: QueryValue };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorResponse[];
}

export interface UserIdentityContract {
  readonly provider?: string;
  readonly id?: string;
}

export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly registrationDate?: string;
  readonly note?: string;
  readonly identities?: readonly UserIdentityContract[];
  readonly state?: "active" | "blocked" | "pending" | "deleted";
}

export interface UserCollection {
  readonly value?: readonly UserContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

export interface UserCreateParameters {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly password?: string;
  readonly state?: "active" | "blocked" | "pending" | "deleted";
  readonly note?: string;
  readonly confirmation?: "signup" | "invite";
  readonly identities?: readonly UserIdentityContract[];
}

export interface UserUpdateParameters {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly password?: string;
  readonly state?: "active" | "blocked" | "pending" | "deleted";
  readonly note?: string;
}

export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly builtIn?: boolean;
  readonly groupType?: "custom" | "system" | "external";
  readonly externalId?: string;
}

export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly userId?: string;
  readonly productId?: string;
  readonly displayName?: string;
  readonly state?: "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";
  readonly createdDate?: string;
  readonly startDate?: string;
  readonly expirationDate?: string;
  readonly scope?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

export interface SubscriptionCollection {
  readonly value?: readonly SubscriptionContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

export interface UserIdentityCollection {
  readonly value?: readonly UserIdentityContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

export interface GenerateSsoUrlResult {
  readonly value?: string;
}

export interface UserTokenParameters {
  readonly keyType: "primary" | "secondary";
  readonly expiry?: string;
}

export interface UserTokenResult {
  readonly value?: string;
}

export interface EntityTag {
  readonly etag: string | null;
  readonly status: number;
}

export interface PagedQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

export interface UserListQuery extends PagedQuery {
  readonly expandGroups?: boolean;
}

export interface DeleteUserQuery {
  readonly deleteSubscriptions?: boolean;
  readonly notify?: boolean;
  readonly appType?: string;
}

export interface CreateOrUpdateUserQuery {
  readonly notify?: boolean;
  readonly ifMatch?: string;
}

export interface SendConfirmationQuery {
  readonly appType?: string;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USERS_PATH = `${SERVICE_PREFIX}/users`;
const USER_PATH = `${USERS_PATH}/{userId}`;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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
  pathParams?: { readonly [key: string]: string },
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
  { method: "GET", path: USERS_PATH, operationId: "User_ListByService" },
  { method: "HEAD", path: USER_PATH, operationId: "User_GetEntityTag" },
  { method: "GET", path: USER_PATH, operationId: "User_Get" },
  { method: "PUT", path: USER_PATH, operationId: "User_CreateOrUpdate" },
  { method: "PATCH", path: USER_PATH, operationId: "User_Update" },
  { method: "DELETE", path: USER_PATH, operationId: "User_Delete" },
  { method: "POST", path: `${USER_PATH}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USER_PATH}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions`, operationId: "UserSubscription_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions/{sid}`, operationId: "UserSubscription_Get" },
  { method: "GET", path: `${USER_PATH}/identities`, operationId: "UserIdentities_List" },
  { method: "POST", path: `${USER_PATH}/token`, operationId: "User_GetSharedAccessToken" },
  { method: "POST", path: `${USER_PATH}/confirmations/password/send`, operationId: "UserConfirmationPassword_Send" },
];

interface RawResult {
  readonly status: number;
  readonly etag: string | null;
  readonly payload: unknown;
}

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = config.subscriptionId ?? "";
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<RawResult> {
    const query: QueryParams = {
      ...options?.query,
      "api-version": options?.apiVersion ?? this.apiVersion,
    };
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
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
        if (response.ok) {
          return { status: response.status, etag: response.headers.get("etag"), payload: parseBody(text) };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `ApiManagement request failed with status ${response.status}`,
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

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const result = await this.send(method, pathTemplate, pathParams, options);
    return result.payload as T;
  }

  private scope(
    resourceGroupName: string,
    serviceName: string,
    options?: RequestOptions
  ): { readonly [key: string]: string } {
    const subscriptionId = options?.subscriptionId ?? this.subscriptionId;
    if (subscriptionId.length === 0) throw new Error("Missing subscriptionId");
    return { subscriptionId, resourceGroupName, serviceName };
  }

  private userScope(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    options?: RequestOptions
  ): { readonly [key: string]: string } {
    return { ...this.scope(resourceGroupName, serviceName, options), userId };
  }

  listUsers(
    resourceGroupName: string,
    serviceName: string,
    params?: UserListQuery,
    options?: RequestOptions
  ): Promise<UserCollection> {
    return this.request<UserCollection>("GET", USERS_PATH, this.scope(resourceGroupName, serviceName, options), {
      ...options,
      query: {
        $filter: params?.filter,
        $top: params?.top,
        $skip: params?.skip,
        expandGroups: params?.expandGroups,
        ...options?.query,
      },
    });
  }

  getUserEntityTag(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    options?: RequestOptions
  ): Promise<EntityTag> {
    return this.send("HEAD", USER_PATH, this.userScope(resourceGroupName, serviceName, userId, options), options).then(
      (result) => ({ etag: result.etag, status: result.status })
    );
  }

  getUser(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    options?: RequestOptions
  ): Promise<UserContract> {
    return this.request<UserContract>("GET", USER_PATH, this.userScope(resourceGroupName, serviceName, userId, options), options);
  }

  createOrUpdateUser(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    body: UserCreateParameters,
    params?: CreateOrUpdateUserQuery,
    options?: RequestOptions
  ): Promise<UserContract> {
    return this.request<UserContract>("PUT", USER_PATH, this.userScope(resourceGroupName, serviceName, userId, options), {
      ...options,
      body,
      query: { notify: params?.notify, ...options?.query },
      headers: { ...(params?.ifMatch ? { "If-Match": params.ifMatch } : {}), ...options?.headers },
    });
  }

  updateUser(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    body: UserUpdateParameters,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<UserContract> {
    return this.request<UserContract>(
      "PATCH",
      USER_PATH,
      this.userScope(resourceGroupName, serviceName, userId, options),
      { ...options, body, headers: { "If-Match": ifMatch, ...options?.headers } }
    );
  }

  deleteUser(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    ifMatch: string,
    params?: DeleteUserQuery,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("DELETE", USER_PATH, this.userScope(resourceGroupName, serviceName, userId, options), {
      ...options,
      query: {
        deleteSubscriptions: params?.deleteSubscriptions,
        notify: params?.notify,
        appType: params?.appType,
        ...options?.query,
      },
      headers: { "If-Match": ifMatch, ...options?.headers },
    });
  }

  generateSsoUrl(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    options?: RequestOptions
  ): Promise<GenerateSsoUrlResult> {
    return this.request<GenerateSsoUrlResult>(
      "POST",
      `${USER_PATH}/generateSsoUrl`,
      this.userScope(resourceGroupName, serviceName, userId, options),
      options
    );
  }

  listUserGroups(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    params?: PagedQuery,
    options?: RequestOptions
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>(
      "GET",
      `${USER_PATH}/groups`,
      this.userScope(resourceGroupName, serviceName, userId, options),
      {
        ...options,
        query: { $filter: params?.filter, $top: params?.top, $skip: params?.skip, ...options?.query },
      }
    );
  }

  listUserSubscriptions(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    params?: PagedQuery,
    options?: RequestOptions
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>(
      "GET",
      `${USER_PATH}/subscriptions`,
      this.userScope(resourceGroupName, serviceName, userId, options),
      {
        ...options,
        query: { $filter: params?.filter, $top: params?.top, $skip: params?.skip, ...options?.query },
      }
    );
  }

  getUserSubscription(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    sid: string,
    options?: RequestOptions
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>(
      "GET",
      `${USER_PATH}/subscriptions/{sid}`,
      { ...this.userScope(resourceGroupName, serviceName, userId, options), sid },
      options
    );
  }

  listUserIdentities(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    options?: RequestOptions
  ): Promise<UserIdentityCollection> {
    return this.request<UserIdentityCollection>(
      "GET",
      `${USER_PATH}/identities`,
      this.userScope(resourceGroupName, serviceName, userId, options),
      options
    );
  }

  getSharedAccessToken(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    body: UserTokenParameters,
    options?: RequestOptions
  ): Promise<UserTokenResult> {
    return this.request<UserTokenResult>(
      "POST",
      `${USER_PATH}/token`,
      this.userScope(resourceGroupName, serviceName, userId, options),
      { ...options, body }
    );
  }

  sendConfirmationPassword(
    resourceGroupName: string,
    serviceName: string,
    userId: string,
    params?: SendConfirmationQuery,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${USER_PATH}/confirmations/password/send`,
      this.userScope(resourceGroupName, serviceName, userId, options),
      { ...options, query: { appType: params?.appType, ...options?.query } }
    );
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
