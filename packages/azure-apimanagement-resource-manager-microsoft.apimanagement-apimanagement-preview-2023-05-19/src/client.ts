/**
 * Zero-dependency TypeScript SDK for the Azure API Management User API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-19`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER_PATH = `${USERS_PATH}/{userId}`;
const USER_PASSWORD_PATH = `${USER_PATH}/confirmations/password/send`;
const USER_SSO_PATH = `${USER_PATH}/generateSsoUrl`;
const USER_GROUPS_PATH = `${USER_PATH}/groups`;
const USER_SUBSCRIPTIONS_PATH = `${USER_PATH}/subscriptions`;
const USER_SUBSCRIPTION_PATH = `${USER_SUBSCRIPTIONS_PATH}/{sid}`;
const USER_IDENTITIES_PATH = `${USER_PATH}/identities`;
const USER_TOKEN_PATH = `${USER_PATH}/token`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: USERS_PATH, operationId: "User_ListByService" },
  { method: "HEAD", path: USER_PATH, operationId: "User_GetEntityTag" },
  { method: "GET", path: USER_PATH, operationId: "User_Get" },
  { method: "PUT", path: USER_PATH, operationId: "User_CreateOrUpdate" },
  { method: "PATCH", path: USER_PATH, operationId: "User_Update" },
  { method: "DELETE", path: USER_PATH, operationId: "User_Delete" },
  { method: "POST", path: USER_SSO_PATH, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: USER_GROUPS_PATH, operationId: "UserGroup_List" },
  { method: "GET", path: USER_SUBSCRIPTIONS_PATH, operationId: "UserSubscription_List" },
  { method: "GET", path: USER_SUBSCRIPTION_PATH, operationId: "UserSubscription_Get" },
  { method: "GET", path: USER_IDENTITIES_PATH, operationId: "UserIdentities_List" },
  { method: "POST", path: USER_TOKEN_PATH, operationId: "User_GetSharedAccessToken" },
  { method: "POST", path: USER_PASSWORD_PATH, operationId: "UserConfirmationPassword_Send" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or path parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number | boolean>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller cancellation signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link UserClient}. */
export interface ClientOptions {
  /** Management-plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription identifier used by every operation path. */
  subscriptionId: string;
  /** Resource group name used by every operation path. */
  resourceGroupName: string;
  /** API Management service name used by every operation path. */
  serviceName: string;
  /** Value of the mandatory `api-version` query parameter. */
  apiVersion?: string;
  /** Static bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Async token provider invoked before every attempt (OAuth refresh friendly). */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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

/** User identity details. */
export interface UserIdentity {
  id?: string;
  provider?: string;
}

/** Group contract properties. */
export interface GroupContractProperties {
  builtIn?: boolean;
  description?: string;
  displayName: string;
  externalId?: string;
  type?: "custom" | "system" | "external";
}

/** Group contract. */
export interface GroupContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: GroupContractProperties;
}

/** Account state of a user. */
export type UserState = "active" | "blocked" | "pending" | "deleted";

/** User entity base parameters. */
export interface UserEntityBaseParameters {
  identities?: UserIdentity[];
  note?: string;
  state?: UserState;
}

/** User profile properties. */
export interface UserProfileProperties extends UserEntityBaseParameters {
  email?: string;
  firstName?: string;
  groups?: GroupContract[];
  lastName?: string;
  registrationDate?: string;
}

/** User details. */
export interface UserContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: UserProfileProperties;
}

/** Paged users list representation. */
export interface UserCollection {
  nextLink?: string;
  value?: UserContract[];
}

/** Paged group list representation. */
export interface GroupCollection {
  nextLink?: string;
  value?: GroupContract[];
}

/** List of user identities. */
export interface UserIdentityCollection {
  count?: number;
  nextLink?: string;
  value?: UserIdentity[];
}

/** Subscription state. */
export type SubscriptionState = "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";

/** Subscription details. */
export interface SubscriptionProperties {
  allowTracing?: boolean;
  createdDate?: string;
  displayName?: string;
  endDate?: string;
  expirationDate?: string;
  notificationDate?: string;
  ownerId?: string;
  primaryKey?: string;
  scope: string;
  secondaryKey?: string;
  startDate?: string;
  state: SubscriptionState;
  stateComment?: string;
}

/** Subscription contract. */
export interface SubscriptionContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: SubscriptionProperties;
}

/** Paged subscriptions list representation. */
export interface SubscriptionCollection {
  nextLink?: string;
  value?: SubscriptionContract[];
}

/** Key used to generate a user token. */
export type KeyType = "primary" | "secondary";

/** Get user token parameters. */
export interface UserTokenParameters {
  properties: {
    expiry: string;
    keyType: KeyType;
  };
}

/** Get user token response details. */
export interface UserTokenResult {
  value?: string;
}

/** Generate SSO Url response details. */
export interface GenerateSsoUrlResult {
  value?: string;
}

/** User create parameters. */
export interface UserCreateParameters {
  properties: UserEntityBaseParameters & {
    appType?: "developerPortal";
    confirmation?: "signup" | "invite";
    email: string;
    firstName: string;
    lastName: string;
    password?: string;
  };
}

/** User update parameters. */
export interface UserUpdateParameters {
  properties?: UserEntityBaseParameters & {
    email?: string;
    firstName?: string;
    lastName?: string;
    password?: string;
  };
}

/** OData paging parameters shared by the collection operations. */
export interface PagedParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of the users collection operation. */
export interface ListUsersParams extends PagedParams {
  expandGroups?: boolean;
}

/** Parameters of the user deletion operation. */
export interface DeleteUserParams {
  /** ETag of the entity, `*` for an unconditional delete. */
  ifMatch: string;
  deleteSubscriptions?: boolean;
  notify?: boolean;
}

/** Error body field contract. */
export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  code?: string;
  details?: ErrorFieldContract[];
  message?: string;
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  error?: ErrorBodyContract;
}

/** Entity state returned by the HEAD operation. */
export interface EntityTagResult {
  etag: string | null;
}

/** Error raised for non-2xx responses or malformed payloads. */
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_NAMES = ["subscriptionId", "resourceGroupName", "serviceName", "userId", "sid"] as const;

type PathParamName = (typeof PATH_PARAM_NAMES)[number];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

interface RequestSpec {
  pathParams?: Partial<Record<PathParamName, string | number | boolean>>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

interface AttemptResult {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
}

/**
 * Typed client for the Azure API Management User API.
 *
 * @example
 * const client = new UserClient({ subscriptionId, resourceGroupName, serviceName, accessToken });
 * const users = await client.listUsers({ top: 10 });
 */
export class UserClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions) {
    if (!options.subscriptionId || !options.resourceGroupName || !options.serviceName) {
      throw new Error("subscriptionId, resourceGroupName and serviceName are required");
    }
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, pathParams?: RequestSpec["pathParams"], query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved: Record<PathParamName, string | number | boolean> = {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      serviceName: this.serviceName,
      userId: "",
      sid: "",
    };
    for (const name of PATH_PARAM_NAMES) {
      const override = pathParams?.[name];
      if (override !== undefined) {
        resolved[name] = override;
      }
    }
    const rendered = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = resolved[key as PathParamName];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = rendered.startsWith("/") ? rendered : `/${rendered}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const allQuery: Record<string, QueryValue> = { ...query, "api-version": this.apiVersion };
    for (const [key, value] of Object.entries(allQuery)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /users` — lists a collection of registered users in the service instance. */
  async listUsers(params: ListUsersParams = {}, options: RequestOptions = {}): Promise<UserCollection> {
    return this.request<UserCollection>("GET", USERS_PATH, {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip, expandGroups: params.expandGroups },
      signal: options.signal,
    });
  }

  /** `HEAD /users/{userId}` — gets the entity state (ETag) version of a user. */
  async getUserEntityTag(userId: string, options: RequestOptions = {}): Promise<EntityTagResult> {
    const result = await this.send("HEAD", USER_PATH, { pathParams: { userId }, signal: options.signal });
    return { etag: result.headers.get("ETag") };
  }

  /** `GET /users/{userId}` — gets the details of a user specified by its identifier. */
  async getUser(userId: string, options: RequestOptions = {}): Promise<UserContract> {
    return this.request<UserContract>("GET", USER_PATH, { pathParams: { userId }, signal: options.signal });
  }

  /** `PUT /users/{userId}` — creates or updates a user. */
  async createOrUpdateUser(
    userId: string,
    body: UserCreateParameters,
    options: RequestOptions & { ifMatch?: string; notify?: boolean } = {}
  ): Promise<UserContract> {
    const headers: Record<string, string> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    return this.request<UserContract>("PUT", USER_PATH, {
      pathParams: { userId },
      query: { notify: options.notify },
      body,
      headers,
      signal: options.signal,
    });
  }

  /** `PATCH /users/{userId}` — updates the details of a user specified by its identifier. */
  async updateUser(
    userId: string,
    body: UserUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    return this.request<UserContract>("PATCH", USER_PATH, {
      pathParams: { userId },
      body,
      headers: { "If-Match": ifMatch },
      signal: options.signal,
    });
  }

  /** `DELETE /users/{userId}` — deletes a specific user. */
  async deleteUser(userId: string, params: DeleteUserParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", USER_PATH, {
      pathParams: { userId },
      query: { deleteSubscriptions: params.deleteSubscriptions, notify: params.notify },
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `POST /users/{userId}/generateSsoUrl` — retrieves a redirection URL containing an authentication token. */
  async generateSsoUrl(userId: string, options: RequestOptions = {}): Promise<GenerateSsoUrlResult> {
    return this.request<GenerateSsoUrlResult>("POST", USER_SSO_PATH, {
      pathParams: { userId },
      signal: options.signal,
    });
  }

  /** `GET /users/{userId}/groups` — lists all user groups. */
  async listUserGroups(
    userId: string,
    params: PagedParams = {},
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>("GET", USER_GROUPS_PATH, {
      pathParams: { userId },
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      signal: options.signal,
    });
  }

  /** `GET /users/{userId}/subscriptions` — lists the collection of subscriptions of the specified user. */
  async listUserSubscriptions(
    userId: string,
    params: PagedParams = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>("GET", USER_SUBSCRIPTIONS_PATH, {
      pathParams: { userId },
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      signal: options.signal,
    });
  }

  /** `GET /users/{userId}/subscriptions/{sid}` — gets one subscription of a particular user. */
  async getUserSubscription(
    userId: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>("GET", USER_SUBSCRIPTION_PATH, {
      pathParams: { userId, sid },
      signal: options.signal,
    });
  }

  /** `GET /users/{userId}/identities` — lists all user identities. */
  async listUserIdentities(userId: string, options: RequestOptions = {}): Promise<UserIdentityCollection> {
    return this.request<UserIdentityCollection>("GET", USER_IDENTITIES_PATH, {
      pathParams: { userId },
      signal: options.signal,
    });
  }

  /** `POST /users/{userId}/token` — gets the shared access authorization token for the user. */
  async getSharedAccessToken(
    userId: string,
    body: UserTokenParameters,
    options: RequestOptions = {}
  ): Promise<UserTokenResult> {
    return this.request<UserTokenResult>("POST", USER_TOKEN_PATH, {
      pathParams: { userId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /users/{userId}/confirmations/password/send` — sends a confirmation. */
  async sendUserConfirmationPassword(userId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", USER_PASSWORD_PATH, { pathParams: { userId }, signal: options.signal });
  }

  private async request<T>(method: string, pathTemplate: string, spec: RequestSpec): Promise<T> {
    const result = await this.send(method, pathTemplate, spec);
    const parsed = parseBody(result.text, result.ok, result.status);
    if (!result.ok) {
      throw new ApiError(`HTTP ${result.status} for ${method} ${pathTemplate}`, result.status, parsed);
    }
    return parsed as T;
  }

  private async send(method: string, pathTemplate: string, spec: RequestSpec): Promise<AttemptResult> {
    const url = this.buildUrl(pathTemplate, spec.pathParams, spec.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = this.getAccessToken ? await this.getAccessToken() : this.accessToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(token.startsWith("Bearer ") ? token : `Bearer ${token}`));
        }
        let payload: string | undefined;
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = method === "HEAD" ? "" : await response.text();
        if (response.ok) {
          return { status: response.status, ok: true, headers: response.headers, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        return { status: response.status, ok: false, headers: response.headers, text };
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        spec.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new UserClient(options)`. */
export function createClient(options: ClientOptions): UserClient {
  return new UserClient(options);
}
