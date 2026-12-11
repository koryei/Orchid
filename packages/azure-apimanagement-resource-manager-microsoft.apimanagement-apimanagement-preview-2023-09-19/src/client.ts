/**
 * Zero-dependency TypeScript SDK for the Azure API Management "User" API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-19`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USERS = `${SERVICE}/users`;
const USER = `${USERS}/{userId}`;
const USER_SUBS = `${USER}/subscriptions`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: USERS, operationId: "User_ListByService" },
  { method: "DELETE", path: USER, operationId: "User_Delete" },
  { method: "GET", path: USER, operationId: "User_Get" },
  { method: "HEAD", path: USER, operationId: "User_GetEntityTag" },
  { method: "PATCH", path: USER, operationId: "User_Update" },
  { method: "PUT", path: USER, operationId: "User_CreateOrUpdate" },
  { method: "POST", path: `${USER}/confirmations/password/send`, operationId: "UserConfirmationPassword_Send" },
  { method: "POST", path: `${USER}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USER}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USER}/identities`, operationId: "UserIdentities_List" },
  { method: "GET", path: USER_SUBS, operationId: "UserSubscription_List" },
  { method: "GET", path: `${USER_SUBS}/{sid}`, operationId: "UserSubscription_Get" },
  { method: "POST", path: `${USER}/token`, operationId: "User_GetSharedAccessToken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Account state of a user. */
export type UserState = "active" | "blocked" | "pending" | "deleted";

/** Group type. */
export type GroupType = "custom" | "system" | "external";

/** Type of application sending the request. */
export type AppType = "portal" | "developerPortal";

/** Key used to generate a shared access token. */
export type KeyType = "primary" | "secondary";

/** The Resource definition shared by API Management entities. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** User identity details. */
export interface UserIdentityContract {
  readonly id?: string;
  readonly provider?: string;
}

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** Group contract details. */
export interface GroupContract extends ResourceContract {
  readonly properties?: GroupContractProperties;
}

/** User entity base parameters. */
export interface UserEntityBaseParameters {
  readonly identities?: readonly UserIdentityContract[];
  readonly note?: string;
  readonly state?: UserState;
}

/** User profile. */
export interface UserProfileContract extends UserEntityBaseParameters {
  readonly email?: string;
  readonly firstName?: string;
  readonly groups?: readonly GroupContractProperties[];
  readonly lastName?: string;
  readonly registrationDate?: string;
}

/** User details. */
export interface UserContract extends ResourceContract {
  readonly properties?: UserProfileContract;
}

/** Paged users list representation. */
export interface UserCollection {
  readonly value?: readonly UserContract[];
  readonly nextLink?: string;
}

/** Paged groups list representation. */
export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly nextLink?: string;
}

/** List of user identities. */
export interface UserIdentityCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly UserIdentityContract[];
}

/** Subscription state. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** Subscription details. */
export interface SubscriptionContractProperties {
  readonly allowTracing?: boolean;
  readonly createdDate?: string;
  readonly displayName?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly notificationDate?: string;
  readonly ownerId?: string;
  readonly primaryKey?: string;
  readonly scope: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state: SubscriptionState;
  readonly stateComment?: string;
}

/** Subscription entity. */
export interface SubscriptionContract extends ResourceContract {
  readonly properties?: SubscriptionContractProperties;
}

/** Paged subscriptions list representation. */
export interface SubscriptionCollection {
  readonly value?: readonly SubscriptionContract[];
  readonly nextLink?: string;
}

/** Parameters supplied to the create or update user operation. */
export interface UserCreateParameters {
  readonly appType?: AppType;
  readonly confirmation?: "signup" | "invite";
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly note?: string;
  readonly password?: string;
  readonly state?: UserState;
}

/** Request body of the create-or-update user operation. */
export interface UserCreateContract {
  readonly properties?: UserCreateParameters;
}

/** Parameters supplied to the update user operation. */
export interface UserUpdateParameters {
  readonly email?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly note?: string;
  readonly password?: string;
  readonly state?: UserState;
}

/** Request body of the update user operation. */
export interface UserUpdateContract {
  readonly properties?: UserUpdateParameters;
}

/** Parameters of the shared access token operation. */
export interface UserTokenParameters {
  readonly keyType: KeyType;
  readonly expiry: string;
}

/** Request body of the shared access token operation. */
export interface UserTokenContract {
  readonly properties?: UserTokenParameters;
}

/** Response carrying a single string value. */
export interface ValueResult {
  readonly value?: string;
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
  /** Default `api-version` query value (default `2023-09-01-preview`). */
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
  baselineMs?: number;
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
  readonly userId: string;
}

/** Parameters identifying one subscription of a user. */
export interface UserSubscriptionParams extends UserParams {
  readonly sid: string;
}

/** OData paging and filtering parameters shared by the list operations. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters of the `User_ListByService` operation. */
export interface ListUsersParams extends ServiceParams, ListParams {
  /** Detailed Group in response. */
  readonly expandGroups?: boolean;
}

/** Parameters of the `UserGroup_List` operation. */
export interface ListUserGroupsParams extends UserParams, ListParams {}

/** Parameters of the `UserSubscription_List` operation. */
export interface ListUserSubscriptionsParams extends UserParams, ListParams {}

/** Parameters of the `User_Delete` operation. */
export interface DeleteUserParams extends UserParams {
  /** ETag of the entity, or `*` for unconditional update. */
  readonly ifMatch: string;
  /** Whether to delete the user's subscriptions as well. */
  readonly deleteSubscriptions?: boolean;
  /** Send an Account Closed Email notification to the user. */
  readonly notify?: boolean;
  readonly appType?: AppType;
}

/** Parameters of the `User_Update` operation. */
export interface UpdateUserParams extends UserParams {
  readonly ifMatch: string;
  readonly body: UserUpdateContract;
}

/** Parameters of the `User_CreateOrUpdate` operation. */
export interface CreateOrUpdateUserParams extends UserParams {
  readonly body: UserCreateContract;
  /** ETag of the entity, required only when updating an existing user. */
  readonly ifMatch?: string;
  /** Send an Email notification to the user. */
  readonly notify?: boolean;
}

/** Parameters of the `UserConfirmationPassword_Send` operation. */
export interface SendPasswordConfirmationParams extends UserParams {
  readonly appType?: AppType;
}

/** Parameters of the `User_GetSharedAccessToken` operation. */
export interface GetSharedAccessTokenParams extends UserParams {
  readonly body: UserTokenContract;
}

/** Result of a call that carries an ETag header. */
export interface EntityTagResult {
  /** Value of the `ETag` response header, when present. */
  readonly etag: string | null;
  /** HTTP status of the response. */
  readonly status: number;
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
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

function listQuery(params: ListParams): Record<string, QueryValue> {
  return { $filter: params.filter, $top: params.top, $skip: params.skip };
}

interface RawResult {
  readonly data: unknown;
  readonly etag: string | null;
  readonly status: number;
}

/**
 * Typed client for the Azure API Management User API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listUsers({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baselineMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baselineMs = options.baselineMs ?? 50;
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Concrete path of the users collection. */
  usersPath(params: ServiceParams): string {
    return USERS.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single user. */
  userPath(params: UserParams): string {
    return `${this.usersPath(params)}/${segment(params.userId, "userId")}`;
  }

  /** `GET .../users` */
  async listUsers(params: ListUsersParams, options: RequestOptions = {}): Promise<UserCollection> {
    const result = await this.request(
      "GET",
      this.usersPath(params),
      { ...listQuery(params), expandGroups: params.expandGroups },
      options
    );
    return result.data as UserCollection;
  }

  /** `DELETE .../users/{userId}` */
  async deleteUser(params: DeleteUserParams, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "DELETE",
      this.userPath(params),
      {
        deleteSubscriptions: params.deleteSubscriptions,
        notify: params.notify,
        appType: params.appType,
      },
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../users/{userId}` */
  async getUser(params: UserParams, options: RequestOptions = {}): Promise<UserContract> {
    const result = await this.request("GET", this.userPath(params), {}, options);
    return result.data as UserContract;
  }

  /** `HEAD .../users/{userId}` */
  async getUserEntityTag(
    params: UserParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const result = await this.request("HEAD", this.userPath(params), {}, options);
    return { etag: result.etag, status: result.status };
  }

  /** `PATCH .../users/{userId}` */
  async updateUser(params: UpdateUserParams, options: RequestOptions = {}): Promise<void> {
    await this.request("PATCH", this.userPath(params), {}, options, params.body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT .../users/{userId}` */
  async createOrUpdateUser(
    params: CreateOrUpdateUserParams,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    const result = await this.request(
      "PUT",
      this.userPath(params),
      { notify: params.notify },
      options,
      params.body,
      headers
    );
    return result.data as UserContract;
  }

  /** `POST .../users/{userId}/confirmations/password/send` */
  async sendPasswordConfirmation(
    params: SendPasswordConfirmationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "POST",
      `${this.userPath(params)}/confirmations/password/send`,
      { appType: params.appType },
      options
    );
  }

  /** `POST .../users/{userId}/generateSsoUrl` */
  async generateSsoUrl(params: UserParams, options: RequestOptions = {}): Promise<ValueResult> {
    const result = await this.request("POST", `${this.userPath(params)}/generateSsoUrl`, {}, options);
    return result.data as ValueResult;
  }

  /** `GET .../users/{userId}/groups` */
  async listUserGroups(
    params: ListUserGroupsParams,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    const result = await this.request(
      "GET",
      `${this.userPath(params)}/groups`,
      listQuery(params),
      options
    );
    return result.data as GroupCollection;
  }

  /** `GET .../users/{userId}/identities` */
  async listUserIdentities(
    params: UserParams,
    options: RequestOptions = {}
  ): Promise<UserIdentityCollection> {
    const result = await this.request("GET", `${this.userPath(params)}/identities`, {}, options);
    return result.data as UserIdentityCollection;
  }

  /** `GET .../users/{userId}/subscriptions` */
  async listUserSubscriptions(
    params: ListUserSubscriptionsParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    const result = await this.request(
      "GET",
      `${this.userPath(params)}/subscriptions`,
      listQuery(params),
      options
    );
    return result.data as SubscriptionCollection;
  }

  /** `GET .../users/{userId}/subscriptions/{sid}` */
  async getUserSubscription(
    params: UserSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    const sid = segment(params.sid, "sid");
    const result = await this.request(
      "GET",
      `${this.userPath(params)}/subscriptions/${sid}`,
      {},
      options
    );
    return result.data as SubscriptionContract;
  }

  /** `POST .../users/{userId}/token` */
  async getSharedAccessToken(
    params: GetSharedAccessTokenParams,
    options: RequestOptions = {}
  ): Promise<ValueResult> {
    const result = await this.request(
      "POST",
      `${this.userPath(params)}/token`,
      {},
      options,
      params.body
    );
    return result.data as ValueResult;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResult> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
          return { data: parsed, etag: response.headers.get("ETag"), status: response.status };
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
          await sleep(this.baselineMs * (attempt + 1));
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
    return this.baselineMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
