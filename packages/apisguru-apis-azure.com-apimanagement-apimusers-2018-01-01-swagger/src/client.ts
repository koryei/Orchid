/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Users" API
 * (`apisguru-apis-azure.com-apimanagement-apimusers-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const IDENTITY = `${SERVICE}/identity`;
const USERS = `${SERVICE}/users`;
const USER = `${USERS}/{uid}`;
const USER_SSO = `${USER}/generateSsoUrl`;
const USER_GROUPS = `${USER}/groups`;
const USER_IDENTITIES = `${USER}/identities`;
const USER_SUBSCRIPTIONS = `${USER}/subscriptions`;
const USER_TOKEN = `${USER}/token`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: IDENTITY, operationId: "User_GetIdentity" },
  { method: "GET", path: USERS, operationId: "User_ListByService" },
  { method: "DELETE", path: USER, operationId: "User_Delete" },
  { method: "GET", path: USER, operationId: "User_Get" },
  { method: "HEAD", path: USER, operationId: "User_GetEntityTag" },
  { method: "PATCH", path: USER, operationId: "User_Update" },
  { method: "PUT", path: USER, operationId: "User_CreateOrUpdate" },
  { method: "POST", path: USER_SSO, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: USER_GROUPS, operationId: "UserGroup_List" },
  { method: "GET", path: USER_IDENTITIES, operationId: "UserIdentities_List" },
  { method: "GET", path: USER_SUBSCRIPTIONS, operationId: "UserSubscription_List" },
  { method: "POST", path: USER_TOKEN, operationId: "User_GetSharedAccessToken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Account state of a user. */
export type UserState = "active" | "blocked" | "pending" | "deleted";

/** Confirmation e-mail type sent to a newly created user. */
export type Confirmation = "signup" | "invite";

/** Key used to generate a shared access token. */
export type KeyType = "primary" | "secondary";

/** Subscription state. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** The Resource definition shared by API Management entities. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: string;
}

/** Group contract details. */
export interface GroupContract extends ResourceContract {
  readonly properties?: GroupContractProperties;
}

/** Paged Group list representation. */
export interface GroupCollection {
  readonly nextLink?: string;
  readonly value?: readonly GroupContract[];
}

/** User identity details. */
export interface UserIdentityContract {
  readonly id?: string;
  readonly provider?: string;
}

/** List of Users Identity list representation. */
export interface UserIdentityCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly UserIdentityContract[];
}

/** User Entity Base Parameters set. */
export interface UserEntityBaseParameters {
  readonly identities?: readonly UserIdentityContract[];
  readonly note?: string;
  readonly state?: UserState;
}

/** User profile. */
export interface UserContractProperties extends UserEntityBaseParameters {
  readonly email?: string;
  readonly firstName?: string;
  readonly groups?: readonly GroupContractProperties[];
  readonly lastName?: string;
  readonly registrationDate?: string;
}

/** User details. */
export interface UserContract extends ResourceContract {
  readonly properties?: UserContractProperties;
}

/** Paged Users list representation. */
export interface UserCollection {
  readonly nextLink?: string;
  readonly value?: readonly UserContract[];
}

/** Parameters supplied to the Create User operation. */
export interface UserCreateParameterProperties extends UserEntityBaseParameters {
  readonly confirmation?: Confirmation;
  readonly email?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly password?: string;
}

/** User create details. */
export interface UserCreateParameters {
  readonly properties?: UserCreateParameterProperties;
}

/** Parameters supplied to the Update User operation. */
export interface UserUpdateParametersProperties extends UserEntityBaseParameters {
  readonly email?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly password?: string;
}

/** User update parameters. */
export interface UserUpdateParameters {
  readonly properties?: UserUpdateParametersProperties;
}

/** Parameters supplied to the Get User Token operation. */
export interface UserTokenParameters {
  readonly expiry?: string;
  readonly keyType?: KeyType;
}

/** Get User Token response details. */
export interface UserTokenResult {
  readonly value?: string;
}

/** Generate SSO Url operations response details. */
export interface GenerateSsoUrlResult {
  readonly value?: string;
}

/** API Management service user identity. */
export interface CurrentUserIdentity {
  readonly id?: string;
}

/** Subscription details. */
export interface SubscriptionContractProperties {
  readonly createdDate?: string;
  readonly displayName?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly notificationDate?: string;
  readonly primaryKey?: string;
  readonly productId?: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state?: SubscriptionState;
  readonly stateComment?: string;
  readonly userId?: string;
}

/** Subscription details entity. */
export interface SubscriptionContract extends ResourceContract {
  readonly properties?: SubscriptionContractProperties;
}

/** Paged Subscriptions list representation. */
export interface SubscriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly SubscriptionContract[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single user. */
export interface UserParams extends ServiceParams {
  /** User identifier, unique in the current API Management service instance. */
  readonly uid: string;
}

/** OData paging options shared by the list operations. */
export interface PagingParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `User_ListByService` operation. */
export type ListUsersParams = ServiceParams & PagingParams;

/** Parameters of the `UserGroup_List` operation. */
export type ListUserGroupsParams = UserParams & PagingParams;

/** Parameters of the `UserSubscription_List` operation. */
export type ListUserSubscriptionsParams = UserParams & PagingParams;

/** Parameters of the `User_Get` operation. */
export type GetUserParams = UserParams;

/** Parameters of the `User_GetEntityTag` operation. */
export type GetUserEntityTagParams = UserParams;

/** Parameters of the `User_Delete` operation. */
export interface DeleteUserParams extends UserParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
  /** Whether to delete the user's subscription or not. */
  readonly deleteSubscriptions?: boolean;
  /** Send an Account Closed Email notification to the user. */
  readonly notify?: boolean;
}

/** Parameters of the `User_Update` operation. */
export interface UpdateUserParams extends UserParams {
  /** ETag of the entity (`*` for unconditional update). */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly body: UserUpdateParameters;
}

/** Parameters of the `User_CreateOrUpdate` operation. */
export interface CreateOrUpdateUserParams extends UserParams {
  /** ETag of the entity; required only when updating. */
  readonly ifMatch?: string;
  /** Create or update parameters. */
  readonly body: UserCreateParameters;
}

/** Parameters of the `User_GenerateSsoUrl` operation. */
export type GenerateSsoUrlParams = UserParams;

/** Parameters of the `User_GetSharedAccessToken` operation. */
export interface GetSharedAccessTokenParams extends UserParams {
  /** Create Authorization Token parameters. */
  readonly body: UserTokenParameters;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const USER_ID_PATTERN = /^(?:[\w]+|[\w][\w-]+[\w])$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length < 1 || value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
}

function userIdSegment(value: string): string {
  if (value.length < 1 || value.length > 80 || !USER_ID_PATTERN.test(value)) {
    throw new Error(`Invalid uid: ${value}`);
  }
  return segment(value, "uid");
}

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
 * Typed client for the Azure API Management "Users" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private base(params: ServiceParams): string {
    return `${BASE.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId")).replace(
      "{resourceGroupName}",
      segment(params.resourceGroupName, "resourceGroupName")
    )}/providers/Microsoft.ApiManagement/service/${serviceSegment(params.serviceName)}`;
  }

  /** Concrete path of the `identity` resource. */
  identityPath(params: ServiceParams): string {
    return `${this.base(params)}/identity`;
  }

  /** Concrete collection path for the given API Management service. */
  usersPath(params: ServiceParams): string {
    return `${this.base(params)}/users`;
  }

  /** Concrete entity path for the given user. */
  userPath(params: UserParams): string {
    return `${this.usersPath(params)}/${userIdSegment(params.uid)}`;
  }

  /** Concrete path of the SSO URL generator of a user. */
  userSsoPath(params: UserParams): string {
    return `${this.userPath(params)}/generateSsoUrl`;
  }

  /** Concrete collection path of the groups of a user. */
  userGroupsPath(params: UserParams): string {
    return `${this.userPath(params)}/groups`;
  }

  /** Concrete collection path of the identities of a user. */
  userIdentitiesPath(params: UserParams): string {
    return `${this.userPath(params)}/identities`;
  }

  /** Concrete collection path of the subscriptions of a user. */
  userSubscriptionsPath(params: UserParams): string {
    return `${this.userPath(params)}/subscriptions`;
  }

  /** Concrete path of the shared access token generator of a user. */
  userTokenPath(params: UserParams): string {
    return `${this.userPath(params)}/token`;
  }

  /** `GET .../identity` */
  async getIdentity(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<CurrentUserIdentity> {
    return this.request<CurrentUserIdentity>("GET", this.identityPath(params), {}, options);
  }

  /** `GET .../users` */
  async listByService(
    params: ListUsersParams,
    options: RequestOptions = {}
  ): Promise<UserCollection> {
    return this.request<UserCollection>(
      "GET",
      this.usersPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET .../users/{uid}` */
  async get(params: GetUserParams, options: RequestOptions = {}): Promise<UserContract> {
    return this.request<UserContract>("GET", this.userPath(params), {}, options);
  }

  /** `HEAD .../users/{uid}` */
  async getEntityTag(params: GetUserEntityTagParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.userPath(params), {}, options);
  }

  /** `DELETE .../users/{uid}` */
  async delete(params: DeleteUserParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.userPath(params),
      { deleteSubscriptions: params.deleteSubscriptions, notify: params.notify },
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../users/{uid}` */
  async update(params: UpdateUserParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("PATCH", this.userPath(params), {}, options, params.body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT .../users/{uid}` */
  async createOrUpdate(
    params: CreateOrUpdateUserParams,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    return this.request<UserContract>(
      "PUT",
      this.userPath(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `POST .../users/{uid}/generateSsoUrl` */
  async generateSsoUrl(
    params: GenerateSsoUrlParams,
    options: RequestOptions = {}
  ): Promise<GenerateSsoUrlResult> {
    return this.request<GenerateSsoUrlResult>("POST", this.userSsoPath(params), {}, options);
  }

  /** `GET .../users/{uid}/groups` */
  async listGroups(
    params: ListUserGroupsParams,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>(
      "GET",
      this.userGroupsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET .../users/{uid}/identities` */
  async listIdentities(
    params: UserParams,
    options: RequestOptions = {}
  ): Promise<UserIdentityCollection> {
    return this.request<UserIdentityCollection>(
      "GET",
      this.userIdentitiesPath(params),
      {},
      options
    );
  }

  /** `GET .../users/{uid}/subscriptions` */
  async listSubscriptions(
    params: ListUserSubscriptionsParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>(
      "GET",
      this.userSubscriptionsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `POST .../users/{uid}/token` */
  async getSharedAccessToken(
    params: GetSharedAccessTokenParams,
    options: RequestOptions = {}
  ): Promise<UserTokenResult> {
    return this.request<UserTokenResult>(
      "POST",
      this.userTokenPath(params),
      {},
      options,
      params.body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    headerParams: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        for (const [key, value] of Object.entries(headerParams)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
