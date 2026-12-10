/**
 * Zero-dependency TypeScript SDK for the Azure API Management User API
 * (`2018-06-01-preview`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** 100% of the operations defined in the OpenAPI document. */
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
  { method: "GET", path: `${USER_PATH}/identities`, operationId: "UserIdentities_List" },
  { method: "POST", path: `${USER_PATH}/token`, operationId: "User_GetSharedAccessToken" },
  { method: "POST", path: `${USER_PATH}/confirmations/password/send`, operationId: "UserConfirmationPassword_Send" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by the Azure management plane. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A user resource. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** Paged collection of users. */
export interface UserCollection {
  readonly value?: readonly UserContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** A group resource. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** Paged collection of groups. */
export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** A subscription resource. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** Paged collection of subscriptions. */
export interface SubscriptionCollection {
  readonly value?: readonly SubscriptionContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** One developer-portal identity of a user. */
export interface UserIdentityContract {
  readonly provider?: string;
  readonly id?: string;
}

/** Paged collection of user identities. */
export interface UserIdentityCollection {
  readonly value?: readonly UserIdentityContract[];
  readonly nextLink?: string;
}

/** Result of `POST .../generateSsoUrl`. */
export interface GenerateSsoUrlResult {
  readonly value?: string;
}

/** Body of `POST .../token`. */
export interface UserTokenParameters {
  readonly properties?: {
    readonly keyType?: string;
    readonly expiry?: string;
  };
}

/** Result of `POST .../token`. */
export interface UserTokenResult {
  readonly value?: string;
}

/** Body of `PUT .../users/{userId}`. */
export interface UserCreateParameters {
  readonly properties?: JsonObject;
}

/** Body of `PATCH .../users/{userId}`. */
export interface UserUpdateParameters {
  readonly properties?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management-plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Azure API version, defaults to `2018-06-01-preview`. */
  apiVersion?: string;
  /** Static headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Bearer token provider (sync or async) for Azure AD authentication. */
  getAccessToken?: () => string | undefined | Promise<string | undefined>;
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

/** Parameters shared by every service-scoped operation. */
export interface ServiceScopeParams {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters shared by every user-scoped operation. */
export interface UserScopeParams extends ServiceScopeParams {
  userId: string;
}

/** Query parameters of `User_ListByService`. */
export interface ListUsersParams extends ServiceScopeParams, RequestOptions {
  filter?: string;
  top?: number;
  skip?: number;
  expandGroups?: boolean;
}

/** Parameters of `User_GetEntityTag`, `User_Get`, `User_GenerateSsoUrl` and identity/confirmation calls. */
export type UserParams = UserScopeParams & RequestOptions;

/** Parameters of `User_CreateOrUpdate`. */
export interface CreateOrUpdateUserParams extends UserScopeParams, RequestOptions {
  ifMatch?: string;
  body: UserCreateParameters;
}

/** Parameters of `User_Update`. */
export interface UpdateUserParams extends UserScopeParams, RequestOptions {
  ifMatch: string;
  body: UserUpdateParameters;
}

/** Parameters of `User_Delete`. */
export interface DeleteUserParams extends UserScopeParams, RequestOptions {
  deleteSubscriptions?: boolean;
  notify?: boolean;
  ifMatch: string;
}

/** Query parameters of `UserGroup_List` and `UserSubscription_List`. */
export interface ListUserChildrenParams extends UserScopeParams, RequestOptions {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of `User_GetSharedAccessToken`. */
export interface GetSharedAccessTokenParams extends UserScopeParams, RequestOptions {
  body: UserTokenParameters;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[/\\]/.test(raw) || raw.includes("..") || /[\u0000-\u001f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function resolvePath(template: string, params: Record<string, string | number | boolean | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_m: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

interface RawResult<T> {
  readonly status: number;
  readonly headers: Headers;
  readonly body: T;
}

/**
 * Typed client for the Azure API Management User API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "...", getAccessToken: () => token });
 * const users = await client.listUsers({ resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchImpl: FetchLike | undefined;
  private readonly getAccessToken: (() => string | undefined | Promise<string | undefined>) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchImpl = options.fetch;
    this.getAccessToken = options.getAccessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    template: string,
    pathParams: Record<string, string | number | boolean | undefined>,
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const resolved = resolvePath(template, pathParams);
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../users` - lists registered users of the service instance. */
  async listUsers(params: ListUsersParams): Promise<UserCollection> {
    return this.call<UserCollection>(
      "GET",
      USERS_PATH,
      this.scope(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip, expandGroups: params.expandGroups },
      undefined,
      {},
      params.signal
    );
  }

  /** `HEAD .../users/{userId}` - returns the current ETag of the user. */
  async getUserEntityTag(params: UserParams): Promise<string | null> {
    const result = await this.raw<undefined>(
      "HEAD",
      USER_PATH,
      this.userScope(params),
      {},
      undefined,
      {},
      params.signal
    );
    return result.headers.get("ETag");
  }

  /** `GET .../users/{userId}` - details of one user. */
  async getUser(params: UserParams): Promise<UserContract> {
    return this.call<UserContract>("GET", USER_PATH, this.userScope(params), {}, undefined, {}, params.signal);
  }

  /** `PUT .../users/{userId}` - creates or updates a user. */
  async createOrUpdateUser(params: CreateOrUpdateUserParams): Promise<UserContract> {
    return this.call<UserContract>(
      "PUT",
      USER_PATH,
      this.userScope(params),
      {},
      params.body,
      params.ifMatch ? { "If-Match": params.ifMatch } : {},
      params.signal
    );
  }

  /** `PATCH .../users/{userId}` - updates a user (requires `If-Match`). */
  async updateUser(params: UpdateUserParams): Promise<void> {
    await this.call<undefined>(
      "PATCH",
      USER_PATH,
      this.userScope(params),
      {},
      params.body,
      { "If-Match": params.ifMatch },
      params.signal
    );
  }

  /** `DELETE .../users/{userId}` - deletes a user (requires `If-Match`). */
  async deleteUser(params: DeleteUserParams): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      USER_PATH,
      this.userScope(params),
      { deleteSubscriptions: params.deleteSubscriptions, notify: params.notify },
      undefined,
      { "If-Match": params.ifMatch },
      params.signal
    );
  }

  /** `POST .../users/{userId}/generateSsoUrl` - developer portal sign-in URL. */
  async generateSsoUrl(params: UserParams): Promise<GenerateSsoUrlResult> {
    return this.call<GenerateSsoUrlResult>(
      "POST",
      `${USER_PATH}/generateSsoUrl`,
      this.userScope(params),
      {},
      undefined,
      {},
      params.signal
    );
  }

  /** `GET .../users/{userId}/groups` - groups the user belongs to. */
  async listUserGroups(params: ListUserChildrenParams): Promise<GroupCollection> {
    return this.call<GroupCollection>(
      "GET",
      `${USER_PATH}/groups`,
      this.userScope(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      {},
      params.signal
    );
  }

  /** `GET .../users/{userId}/subscriptions` - subscriptions of the user. */
  async listUserSubscriptions(params: ListUserChildrenParams): Promise<SubscriptionCollection> {
    return this.call<SubscriptionCollection>(
      "GET",
      `${USER_PATH}/subscriptions`,
      this.userScope(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      {},
      params.signal
    );
  }

  /** `GET .../users/{userId}/identities` - identities linked to the user. */
  async listUserIdentities(params: UserParams): Promise<UserIdentityCollection> {
    return this.call<UserIdentityCollection>(
      "GET",
      `${USER_PATH}/identities`,
      this.userScope(params),
      {},
      undefined,
      {},
      params.signal
    );
  }

  /** `POST .../users/{userId}/token` - shared access authorization token. */
  async getSharedAccessToken(params: GetSharedAccessTokenParams): Promise<UserTokenResult> {
    return this.call<UserTokenResult>(
      "POST",
      `${USER_PATH}/token`,
      this.userScope(params),
      {},
      params.body,
      {},
      params.signal
    );
  }

  /** `POST .../users/{userId}/confirmations/password/send` - sends the password confirmation. */
  async sendPasswordConfirmation(params: UserParams): Promise<void> {
    await this.call<undefined>(
      "POST",
      `${USER_PATH}/confirmations/password/send`,
      this.userScope(params),
      {},
      undefined,
      {},
      params.signal
    );
  }

  private scope(params: ServiceScopeParams): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private userScope(params: UserScopeParams): Record<string, string | undefined> {
    return { ...this.scope(params), userId: params.userId };
  }

  private async call<T>(
    method: string,
    template: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    signal: AbortSignal | undefined
  ): Promise<T> {
    return (await this.raw<T>(method, template, pathParams, query, body, extraHeaders, signal)).body;
  }

  private async raw<T>(
    method: string,
    template: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    signal: AbortSignal | undefined
  ): Promise<RawResult<T>> {
    const url = this.buildUrl(template, pathParams, query);
    const fetchFn = this.fetchImpl ?? globalThis.fetch;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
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
